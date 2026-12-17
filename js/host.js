(() => {
  const socket = HostNet();
  const $ = s => document.querySelector(s);
  const { avatarTile } = Avatars;
  const STAGE = { lobby: '#F5C518', rolling: '#FF6B1F', answering: '#1E2D9C', review: '#F7D6E0', scores: '#2F8F3A', final: '#F5C518' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let S = null, prevPhase = null, seen = new Set(), rollTimer = null;

  socket.on('net', n => {
    if (!n.ok) { $('#joinUrl').textContent = 'في مشكلة بالاتصال، تأكد من الإنترنت'; return; }
    $('#roomCode').textContent = n.code;
    $('#joinUrl').textContent = n.url.replace(/^https?:\/\//, '');
    const qr = qrcode(0, 'M'); qr.addData(n.url); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ margin: 0, scalable: true }).replace(/fill="#000000"|fill="black"/g, 'fill="#14163A"');
  });
  socket.on('state', st => { S = st; render(); });
  socket.on('sfx', n => Sound.play(n));
  socket.on('tick', t => { if (!S) return; S.timeLeft = t; updateTimer(true); });
  socket.on('timeup', () => Sound.play('timeup'));
  setTimeout(() => socket.emit('host:hello'));

  // ---- decorative sparkles (4-point stars from the poster language) ----
  const SPK = '<svg class="sparkle" viewBox="0 0 20 20"><path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0Z"/></svg>';
  $('#sparkles').innerHTML = [[8, 12, 4, '#FFF8E6'], [92, 18, 3, '#FFF8E6'], [46, 6, 2.4, '#14163A'], [70, 88, 3.4, '#FFF8E6'], [4, 70, 2.6, '#14163A'], [58, 52, 1.8, '#FFF8E6']]
    .map(([x, y, s, c], i) => SPK.replace('class="sparkle"', `class="sparkle" style="left:${x}vw;top:${y}vh;font-size:${s}vh;color:${c};position:fixed;animation:twinkle ${2.4 + i * .5}s ease-in-out infinite;z-index:1"`)).join('');

  // ---- controls ----
  $('#muteBtn').onclick = () => { $('#muteBtn').textContent = Sound.toggleMute() ? '🔇' : '🔊'; };
  $('#muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
  $('#fsBtn').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  $('#homeBtn').onclick = () => { if (confirm('ترجع للبداية؟ النقاط بتنمسح.')) socket.emit('host:lobby'); };
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    Sound.play('tap'); sendSettings({ rounds: S.settings.rounds + Number(b.dataset.step) });
  });
  document.querySelectorAll('#timeSeg button').forEach(b => b.onclick = () => { Sound.play('tap'); sendSettings({ time: Number(b.dataset.t) }); });
  $('#hardSw').onclick = () => { Sound.play('tap'); sendSettings({ hard: !S.settings.hard }); };
  $('#startBtn').onclick = () => { Sound.unlock(); socket.emit('host:start'); };
  $('#stopBtn').onclick = () => socket.emit('host:stop');
  $('#confirmBtn').onclick = () => socket.emit('host:confirm');
  $('#nextBtn').onclick = () => socket.emit('host:next');
  $('#againBtn').onclick = () => { Confetti.stop($('#confetti')); socket.emit('host:lobby'); };
  function sendSettings(p) { socket.emit('host:settings', { ...S.settings, ...p }); }

  // ---- render ----
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    document.body.style.setProperty('--stage', STAGE[id]);
    $('#homeBtn').classList.toggle('hidden', id === 'lobby');
  }

  function render() {
    const phase = S.phase, entered = phase !== prevPhase;
    show(phase);
    if (phase === 'lobby') renderLobby();
    if (phase === 'rolling' && entered) runRoll();
    if (phase === 'answering') renderAnswering(entered);
    if (phase === 'review') renderReview(entered);
    if (phase === 'scores' && entered) renderScores();
    if (phase === 'final' && entered) renderFinal();
    prevPhase = phase;
  }

  function renderLobby() {
    $('#pCount').textContent = S.players.length;
    $('#roster').innerHTML = S.players.length ? S.players.map(p => `
      <div class="p ${p.connected ? '' : 'off'}" style="${seen.has(p.id) ? 'animation:none' : ''}">
        <button class="kick" data-kick="${p.id}" title="طلّعه">✕</button>
        ${avatarTile(p.avatar)}<div class="nm">${esc(p.name)}</div></div>`).join('')
      : '<div class="roster-empty">ما في أحد للحين. امسحوا الكود وادخلوا!</div>';
    S.players.forEach(p => seen.add(p.id));
    document.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => socket.emit('host:kick', b.dataset.kick));
    $('#roundsOut').textContent = S.settings.rounds;
    document.querySelectorAll('#timeSeg button').forEach(b => b.classList.toggle('on', Number(b.dataset.t) === S.settings.time));
    $('#hardSw').classList.toggle('on', S.settings.hard);
    $('#hardSw').setAttribute('aria-checked', S.settings.hard);
    $('#startBtn').disabled = !S.players.length;
  }

  function roundLabel() { return `الجولة ${S.round} من ${S.settings.rounds}`; }

  function runRoll() {
    $('#rollRound').textContent = roundLabel();
    $('#rollCap').textContent = 'الحرف ينختار…';
    const el = $('#rollLetter');
    const pool = Arabic.LETTERS;
    clearTimeout(rollTimer);
    Sound.play('whoosh');
    let delay = 45, elapsed = 0;
    (function spin() {
      el.classList.remove('land');
      el.textContent = pool[Math.random() * pool.length | 0];
      Sound.play('blip');
      elapsed += delay; delay *= 1.085;
      if (elapsed < 2700) rollTimer = setTimeout(spin, delay);
      else rollTimer = setTimeout(() => {
        el.textContent = S.letter; void el.offsetWidth; el.classList.add('land');
        Sound.play('reveal');
        $('#rollCap').textContent = 'جهّزوا أصابعكم!';
      }, delay);
    })();
  }

  const CIRC = 2 * Math.PI * 46;
  function updateTimer(fromTick) {
    const t = Math.max(0, S.timeLeft), total = S.settings.time;
    const num = $('#timerNum');
    num.textContent = t;
    const prog = $('#timerProg');
    prog.style.strokeDasharray = CIRC;
    prog.style.strokeDashoffset = CIRC * (1 - t / total);
    const timer = $('#timer');
    timer.classList.toggle('warn', t <= 15 && t > 5);
    timer.classList.toggle('danger', t <= 5);
    if (fromTick && S.phase === 'answering' && t > 0) {
      Sound.play(t <= 10 ? 'tickUrgent' : 'tick');
      num.classList.remove('tickpop'); void num.offsetWidth; num.classList.add('tickpop');
    }
  }

  function renderAnswering(entered) {
    if (entered) {
      clearTimeout(rollTimer);
      Sound.play('go');
      $('#ansLetter').textContent = S.letter;
      $('#ansRound').textContent = roundLabel();
      $('#catsStrip').innerHTML = S.categories.map(c => `<span>${c.label}</span>`).join('');
    }
    updateTimer(false);
    const done = S.players.filter(p => p.submitted).length;
    $('#subCount').textContent = `${done} من ${S.players.length} خلّصوا`;
    $('#statusRow').innerHTML = S.players.map(p => `
      <div class="p ${p.submitted ? 'done' : ''}">${avatarTile(p.avatar)}<span class="ok">✓</span><div class="nm">${esc(p.name)}</div></div>`).join('');
  }

  function renderReview(entered) {
    if (entered) Sound.play('whoosh');
    $('#revLetter').textContent = S.letter;
    $('#revRound').textContent = roundLabel();
    const R = S.results || {};
    const rows = S.players.filter(p => R[p.id]);
    $('#revTable').innerHTML = `
      <tr><th>اللاعب</th>${S.categories.map(c => `<th>${c.label}</th>`).join('')}<th>المجموع</th></tr>
      ${rows.map((p, ri) => `<tr>
        <td><div class="who">${avatarTile(p.avatar)}${esc(p.name)}</div></td>
        ${S.categories.map((c, ci) => {
          const a = R[p.id].cats[c.key];
          const anim = entered ? `animation-delay:${(ri * 5 + ci) * 40}ms` : 'animation:none';
          if (!a.text) return `<td><div class="cell empty" style="${anim}">—</div></td>`;
          const cls = !a.valid ? 'bad' : a.dup ? 'dup' : '';
          const tag = !a.valid ? (a.auto ? 'ملغي' : 'ما يبدأ بالحرف') : a.dup ? 'مكرر' : '';
          return `<td><button class="cell ${cls}" style="${anim}" data-pid="${p.id}" data-cat="${c.key}">
            <span class="pts">${a.points}</span><span class="txt">${esc(a.text)}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</button></td>`;
        }).join('')}
        <td class="total-cell">${R[p.id].total}</td></tr>`).join('')}`;
    document.querySelectorAll('#revTable button.cell').forEach(b => b.onclick = () => {
      Sound.play('toggle'); socket.emit('host:toggle', { pid: b.dataset.pid, cat: b.dataset.cat });
    });
  }

  function renderScores() {
    const last = S.round >= S.settings.rounds;
    $('#scTitle').textContent = last ? 'الترتيب النهائي' : 'الترتيب';
    $('#scSub').textContent = roundLabel();
    $('#nextBtn').textContent = last ? 'اعرض الفايز' : 'الجولة الجاية';
    const players = S.players.slice();
    const before = players.slice().sort((a, b) => (b.score - b.gain) - (a.score - a.gain));
    const after = players.slice().sort((a, b) => b.score - a.score);
    const max = Math.max(1, ...players.map(p => p.score));
    const rowH = Math.min(11, 62 / Math.max(1, players.length));
    const board = $('#board');
    board.classList.remove('go');
    board.innerHTML = players.map(p => `
      <div class="bar" data-id="${p.id}" style="height:${rowH * .85}vh">
        <div class="rank"></div>${avatarTile(p.avatar)}
        <div class="track"><div class="fill"><span class="nm">${esc(p.name)}</span><span class="sc">${p.score - p.gain}</span></div></div>
        <div class="gain">+${p.gain}</div></div>`).join('');
    const place = (order, withRank) => order.forEach((p, i) => {
      const el = board.querySelector(`[data-id="${p.id}"]`);
      el.style.transform = `translateY(${i * rowH}vh)`;
      if (withRank) { el.querySelector('.rank').textContent = i + 1; el.classList.toggle('first', i === 0); }
    });
    place(before, false);
    players.forEach(p => board.querySelector(`[data-id="${p.id}"] .fill`).style.width = `${Math.max(0, (p.score - p.gain) / max * 100)}%`);
    setTimeout(() => {
      board.classList.add('go');
      players.forEach((p, i) => {
        const el = board.querySelector(`[data-id="${p.id}"]`);
        el.querySelector('.fill').style.width = `${p.score / max * 100}%`;
        countUp(el.querySelector('.sc'), p.score - p.gain, p.score);
        if (p.gain) setTimeout(() => Sound.play('coin'), 200 + i * 140);
      });
      setTimeout(() => { place(after, true); Sound.play('whoosh'); }, 1300);
    }, 600);
  }

  function countUp(el, from, to) {
    const t0 = performance.now(), d = 1100;
    (function f(t) { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  }

  function renderFinal() {
    const top = S.players.slice().sort((a, b) => b.score - a.score).slice(0, 3);
    const tie = top[1] && top[1].score === top[0].score;
    $('#winTitle').textContent = tie ? 'تعادل على المركز الأول!' : `${top[0]?.name || ''} فاز!`;
    $('#podium').innerHTML = top.map((p, i) => `
      <div class="pod p${i + 1}">${i === 0 ? '<div class="crown">👑</div>' : ''}${avatarTile(p.avatar)}
        <div class="nm">${esc(p.name)}</div><div class="pts">${p.score} نقطة</div><div class="block">${i + 1}</div></div>`).join('');
    setTimeout(() => { Sound.play('fanfare'); Confetti.burst($('#confetti'), 6000); }, 900);
  }
})();
