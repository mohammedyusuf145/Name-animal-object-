(() => {
    const $ = s => document.querySelector(s);
  const { LIST, avatarTile } = Avatars;
  const STAGE = { 'v-conn': '#F7D6E0', 'v-join': '#F5C518', 'v-wait': '#F5C518', 'v-roll': '#FF6B1F', 'v-answer': '#FFF8E6', 'v-sent': '#F7D6E0', 'v-result': '#2F8F3A', 'v-final': '#F5C518' };
  const buzz = p => navigator.vibrate && navigator.vibrate(p);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const pid = localStorage.getItem('pid') || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
  localStorage.setItem('pid', pid);
  let profile = JSON.parse(localStorage.getItem('profile') || 'null');
  let code = (location.hash.slice(1) || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  let socket = null;
  let S = null, joined = false, editing = false, picked = profile?.avatar || null;
  let formRound = null, answers = {}, submitted = false, prevPhase = null;

  function show(id) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === id));
    document.body.style.setProperty('--stage', STAGE[id]);
    document.querySelector('meta[name=theme-color]').content = id === 'v-answer' ? '#1E2D9C' : STAGE[id];
  }

  // ---------- join ----------
  function renderAvatars() {
    const taken = new Set((S?.players || []).filter(p => p.id !== pid).map(p => p.avatar));
    if (!picked || taken.has(picked)) picked = (LIST.find(a => !taken.has(a.id)) || LIST[0]).id;
    $('#avGrid').innerHTML = LIST.map(a => `
      <button type="button" class="av-pick ${a.id === picked ? 'sel' : ''}" data-av="${a.id}" ${taken.has(a.id) ? 'disabled' : ''} aria-label="${a.name}">
        ${avatarTile(a.id)}</button>`).join('');
    document.querySelectorAll('.av-pick').forEach(b => b.onclick = () => { picked = b.dataset.av; Sound.play('tap'); buzz(10); renderAvatars(); });
  }
  if (profile) $('#nameIn').value = profile.name;
  $('#joinBtn').onclick = () => {
    const name = $('#nameIn').value.trim();
    if (!name) { $('#joinErr').textContent = 'اكتب اسمك أول'; $('#nameIn').focus(); return; }
    profile = { name, avatar: picked };
    Sound.unlock();
    if (!socket) {
      const c = $('#codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length !== 4) { $('#joinErr').textContent = 'اكتب كود الغرفة (4 حروف) من الشاشة'; $('#codeIn').focus(); return; }
      code = c; history.replaceState(null, '', '#' + code);
      localStorage.setItem('profile', JSON.stringify(profile));
      $('#codeBox').classList.add('hidden'); show('v-conn'); wire();
      return;
    }
    socket.emit('player:join', { id: pid, ...profile });
  };
  $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinBtn').click(); });
  $('#editBtn').onclick = () => { editing = true; route(); };

  function wire() {
    socket = PlayerNet(code);
    socket.on('nohost', () => { $('#connMsg').textContent = 'ما لقينا الغرفة ' + code + '، تأكد إن الشاشة مفتوحة'; });
    socket.on('disconnect', () => { $('#connMsg').textContent = 'انقطع الاتصال، نرجع نحاول…'; if (S) { S = null; show('v-conn'); } });
    socket.on('connect', () => { if (profile) socket.emit('player:join', { id: pid, ...profile }); });
    socket.on('join:error', m => { $('#joinErr').textContent = m; joined = false; editing = true; route(); });
    socket.on('me', me => {
    joined = true; editing = false; $('#joinErr').textContent = '';
    profile = { name: me.name, avatar: me.avatar };
    localStorage.setItem('profile', JSON.stringify(profile));
    if (me.answers && Object.keys(me.answers).length) answers = { ...answers, ...me.answers };
    submitted = me.submitted;
    Sound.play('join'); buzz(30);
    route();
  });
    socket.on('kicked', () => { joined = false; profile = null; localStorage.removeItem('profile'); route(); });
    socket.on('state', st => {
    S = st;
    if (joined && !S.players.some(p => p.id === pid) && profile) { joined = false; socket.emit('player:join', { id: pid, ...profile }); }
    route();
  });
    socket.on('tick', t => { if (S) { S.timeLeft = t; updateTime(); if (t <= 5 && t > 0 && !submitted) buzz(40); } });
    socket.on('timeup', () => { if (!submitted) { Sound.play('timeup'); buzz([200, 80, 200]); } document.activeElement?.blur(); });

  }
  $('#changeCode').onclick = () => { try { localStorage.removeItem('profile'); } catch (e) {} location.hash = ''; location.reload(); };
  if (code.length === 4) { $('#codeBox').classList.add('hidden'); show('v-conn'); wire(); }
  else { show('v-join'); renderAvatars(); }

  // ---------- routing ----------
  function route() {
    if (!S) return;
    const phase = S.phase, entered = phase !== prevPhase;
    prevPhase = phase;
    if (!joined || editing) { renderAvatars(); return show('v-join'); }
    const me = S.players.find(p => p.id === pid);
    if (phase === 'lobby') {
      $('#meAv').innerHTML = avatarTile(profile.avatar, 'me-av');
      $('#meName').textContent = profile.name;
      $('#waitMsg').textContent = 'انتظر المضيف يبدأ';
      return show('v-wait');
    }
    if (phase === 'rolling') {
      if (entered) { submitted = false; answers = {}; formRound = null; spin(); buzz(60); }
      $('#rollRound').textContent = `الجولة ${S.round} من ${S.settings.rounds}`;
      return show('v-roll');
    }
    if (phase === 'answering') {
      if (me?.submitted) submitted = true;
      if (submitted) { $('#sentMsg').textContent = 'ننتظر الباقين'; return show('v-sent'); }
      if (formRound !== S.round) { buildForm(); if (entered) { Sound.play('go'); buzz([60, 40, 60]); } }
      updateTime();
      return show('v-answer');
    }
    if (phase === 'review') { $('#sentMsg').textContent = 'المضيف يراجع الأجوبة'; return show('v-sent'); }
    if (phase === 'scores') { renderResult(entered); return show('v-result'); }
    if (phase === 'final') { renderFinal(entered); return show('v-final'); }
  }

  function spin() {
    const el = $('#rollLetter');
    let n = 0;
    const iv = setInterval(() => {
      el.textContent = Arabic.LETTERS[Math.random() * 28 | 0];
      if (++n > 26) { clearInterval(iv); el.textContent = S.letter; Sound.play('reveal'); buzz(80); }
    }, 105);
  }

  // ---------- answering ----------
  let sendT = {};
  function buildForm() {
    formRound = S.round;
    $('#aLetter').textContent = S.letter;
    $('#ansForm').innerHTML = S.categories.map((c, i) => `
      <div class="q"><label for="q-${c.key}">${c.label}<span class="chk hidden" id="chk-${c.key}"></span></label>
      <input class="text-in" id="q-${c.key}" data-cat="${c.key}" maxlength="40" enterkeyhint="${i === S.categories.length - 1 ? 'done' : 'next'}" value="${esc(answers[c.key] || '')}"></div>`).join('');
    document.querySelectorAll('#ansForm input').forEach((inp, i, all) => {
      check(inp);
      inp.addEventListener('input', () => {
        answers[inp.dataset.cat] = inp.value;
        check(inp);
        clearTimeout(sendT[inp.dataset.cat]);
        sendT[inp.dataset.cat] = setTimeout(() => socket.emit('player:answer', { cat: inp.dataset.cat, text: inp.value }), 200);
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); all[i + 1] ? all[i + 1].focus() : inp.blur(); }
      });
    });
  }
  function check(inp) {
    const chk = $(`#chk-${inp.dataset.cat}`), v = inp.value.trim();
    if (!v) { chk.classList.add('hidden'); inp.classList.remove('no'); return; }
    const ok = Arabic.startsWithLetter(v, S.letter);
    chk.classList.remove('hidden');
    chk.className = `chk ${ok ? 'ok' : 'no'}`;
    chk.textContent = ok ? 'تمام' : `لازم يبدأ بـ ${S.letter}`;
    inp.classList.toggle('no', !ok);
  }
  $('#ansForm').addEventListener('submit', e => {
    e.preventDefault();
    const filled = S.categories.filter(c => (answers[c.key] || '').trim()).length;
    if (filled < S.categories.length && !confirm(`باقي ${S.categories.length - filled} خانات فاضية. ترسل؟`)) return;
    submitted = true;
    socket.emit('player:submit', answers);
    Sound.play('submit'); buzz(50);
    route();
  });
  function updateTime() {
    const t = Math.max(0, S.timeLeft), el = $('#aTime');
    el.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    el.className = `tm ${t <= 5 ? 'danger' : t <= 15 ? 'warn' : ''}`;
  }

  // ---------- results ----------
  function rankOf() {
    const sorted = S.players.slice().sort((a, b) => b.score - a.score);
    const me = sorted.find(p => p.id === pid);
    return { me, rank: me ? sorted.filter(p => p.score > me.score).length + 1 : '-', total: sorted.length };
  }
  function renderResult(entered) {
    const { me, rank, total } = rankOf();
    const r = S.results?.[pid];
    $('#resRound').textContent = `الجولة ${S.round} من ${S.settings.rounds}`;
    $('#resPts').textContent = `+${r ? r.total : 0}`;
    $('#resMsg').textContent = `مجموعك ${me?.score ?? 0} نقطة، وترتيبك ${rank} من ${total}`;
    $('#resCats').innerHTML = r ? S.categories.map(c => {
      const a = r.cats[c.key];
      return `<div class="row ${a.text && !a.valid ? 'bad' : ''}"><b>${c.label}</b><span>${a.text ? esc(a.text) : '—'}</span><b>${a.points}</b></div>`;
    }).join('') : '';
    if (entered && r?.total) { Sound.play('coin'); buzz(40); }
  }
  function renderFinal(entered) {
    const { me, rank } = rankOf();
    $('#finAv').innerHTML = avatarTile(profile.avatar, 'me-av');
    $('#finRank').textContent = `#${rank}`;
    $('#finMsg').textContent = rank === 1 ? 'أنت البطل!' : rank <= 3 ? 'على المنصة، كفو!' : 'لعبة حلوة!';
    $('#finPts').textContent = `${me?.score ?? 0} نقطة`;
    if (entered && rank === 1) { Sound.play('fanfare'); buzz([100, 50, 100, 50, 300]); }
  }
})();
