// Game engine — runs inside the big-screen browser (the host is the server).
window.createEngine = function ({ broadcast, sendTo, toHost }) {
  const { LETTERS, HARD, CATEGORIES, normalize, dupKey, startsWithLetter } = Arabic;
  const state = {
    phase: 'lobby', settings: { rounds: 5, time: 60, hard: false },
    round: 0, letter: null, used: [], timeLeft: 0,
    players: new Map(), answers: {}, submitted: new Set(), overrides: {}, results: null, lastGain: {},
    joinUrl: '',
  };
  const conns = new Map(); // connection id -> player id
  let timer = null;

  const playerList = () => [...state.players.values()].map(p => ({
    id: p.id, name: p.name, avatar: p.avatar, score: p.score, connected: p.sockets.size > 0,
    submitted: state.submitted.has(p.id), gain: state.lastGain[p.id] || 0,
  }));

  function computeResults() {
    const res = {};
    const ids = [...state.players.keys()].filter(id => state.answers[id]);
    for (const id of ids) res[id] = { cats: {}, total: 0 };
    for (const { key } of CATEGORIES) {
      const groups = {};
      for (const id of ids) {
        const text = (state.answers[id][key] || '').trim();
        const auto = !!text && startsWithLetter(text, state.letter);
        const ov = state.overrides[`${id}|${key}`];
        const valid = ov === undefined ? auto : ov;
        res[id].cats[key] = { text, auto, valid, points: 0, dup: false };
        if (valid) (groups[dupKey(text)] ||= []).push(id);
      }
      for (const m of Object.values(groups)) {
        const pts = m.length > 1 ? 5 : 10;
        for (const id of m) Object.assign(res[id].cats[key], { points: pts, dup: m.length > 1 }), res[id].total += pts;
      }
    }
    state.results = res;
  }

  const publicState = () => ({
    phase: state.phase, settings: state.settings, round: state.round, letter: state.letter,
    timeLeft: state.timeLeft, players: playerList(),
    results: ['review', 'scores', 'final'].includes(state.phase) ? state.results : null,
    joinUrl: state.joinUrl, categories: CATEGORIES,
  });
  const push = () => broadcast('state', publicState());

  function pickLetter() {
    const pool = LETTERS.filter(l => state.settings.hard || !HARD.includes(l));
    let fresh = pool.filter(l => !state.used.includes(l));
    if (!fresh.length) { state.used = []; fresh = pool; }
    const l = fresh[Math.random() * fresh.length | 0];
    state.used.push(l);
    return l;
  }
  const clearTimer = () => { clearInterval(timer); clearTimeout(timer); timer = null; };

  function startRound() {
    clearTimer();
    state.round += 1; state.letter = pickLetter();
    state.answers = {}; state.submitted = new Set(); state.overrides = {}; state.results = null; state.lastGain = {};
    for (const id of state.players.keys()) state.answers[id] = {};
    state.phase = 'rolling'; state.timeLeft = state.settings.time;
    push();
    timer = setTimeout(startAnswering, 4200);
  }
  function startAnswering() {
    clearTimer();
    state.phase = 'answering'; state.timeLeft = state.settings.time;
    push();
    timer = setInterval(() => {
      state.timeLeft -= 1;
      broadcast('tick', state.timeLeft);
      if (state.timeLeft <= 0) endAnswering();
    }, 1000);
  }
  function endAnswering() {
    if (state.phase !== 'answering') return;
    clearTimer();
    state.timeLeft = 0;
    for (const id of state.players.keys()) state.answers[id] ||= {};
    computeResults();
    state.phase = 'review';
    broadcast('timeup');
    push();
  }
  function maybeAllSubmitted() {
    const active = [...state.players.values()].filter(p => p.sockets.size > 0);
    if (state.phase === 'answering' && active.length && active.every(p => state.submitted.has(p.id))) {
      clearTimer();
      timer = setTimeout(endAnswering, 1200);
    }
  }

  // ---- player messages (cid = connection id) ----
  const playerHandlers = {
    'player:join'(cid, { id, name, avatar } = {}) {
      name = String(name || '').trim().slice(0, 16);
      if (!id || !name) return sendTo(cid, 'join:error', 'اكتب اسمك أول');
      if ([...state.players.values()].some(o => o.id !== id && normalize(o.name) === normalize(name)))
        return sendTo(cid, 'join:error', 'هالاسم مأخوذ، جرّب اسم ثاني');
      const taken = new Set([...state.players.values()].filter(o => o.id !== id).map(o => o.avatar));
      avatar = String(avatar || 'frog');
      if (taken.has(avatar)) avatar = (Avatars.LIST.find(a => !taken.has(a.id)) || { id: avatar }).id;
      let p = state.players.get(id);
      if (!p) {
        p = { id, name, avatar, score: 0, sockets: new Set() };
        state.players.set(id, p);
        if (['rolling', 'answering'].includes(state.phase)) state.answers[id] = {};
        toHost('sfx', 'join');
      }
      p.name = name; p.avatar = avatar;
      p.sockets.add(cid); conns.set(cid, id);
      sendTo(cid, 'me', { id, name, avatar: p.avatar, answers: state.answers[id] || {}, submitted: state.submitted.has(id) });
      push();
    },
    'player:answer'(cid, { cat, text } = {}) {
      const me = conns.get(cid);
      if (!me || state.phase !== 'answering' || state.submitted.has(me)) return;
      if (!CATEGORIES.some(c => c.key === cat)) return;
      (state.answers[me] ||= {})[cat] = String(text || '').slice(0, 40);
    },
    'player:submit'(cid, answers = {}) {
      const me = conns.get(cid);
      if (!me || state.phase !== 'answering') return;
      const a = (state.answers[me] ||= {});
      for (const { key } of CATEGORIES) if (typeof answers[key] === 'string') a[key] = answers[key].slice(0, 40);
      state.submitted.add(me);
      toHost('sfx', 'submit');
      push(); maybeAllSubmitted();
    },
  };

  // ---- host controls ----
  const hostHandlers = {
    'host:hello'() { push(); },
    'host:settings'(s = {}) {
      if (state.phase !== 'lobby') return;
      state.settings = {
        rounds: Math.min(15, Math.max(1, Number(s.rounds) || 5)),
        time: [20, 30, 45, 60, 90, 120].includes(Number(s.time)) ? Number(s.time) : 60,
        hard: !!s.hard,
      };
      push();
    },
    'host:start'() {
      if (state.phase !== 'lobby' || !state.players.size) return;
      state.round = 0; state.used = [];
      for (const p of state.players.values()) p.score = 0;
      startRound();
    },
    'host:stop'() { endAnswering(); },
    'host:toggle'({ pid, cat } = {}) {
      if (state.phase !== 'review' || !state.results?.[pid]) return;
      const cur = state.results[pid].cats[cat];
      if (!cur || !cur.text) return;
      const k = `${pid}|${cat}`, next = !cur.valid;
      if (next === cur.auto) delete state.overrides[k]; else state.overrides[k] = next;
      computeResults(); push();
    },
    'host:confirm'() {
      if (state.phase !== 'review') return;
      state.lastGain = {};
      for (const [id, r] of Object.entries(state.results || {})) {
        const p = state.players.get(id);
        if (p) { p.score += r.total; state.lastGain[id] = r.total; }
      }
      state.phase = 'scores'; push();
    },
    'host:next'() {
      if (state.phase !== 'scores') return;
      if (state.round >= state.settings.rounds) { state.phase = 'final'; push(); } else startRound();
    },
    'host:lobby'() {
      clearTimer();
      Object.assign(state, { phase: 'lobby', round: 0, letter: null, results: null, lastGain: {} });
      for (const p of state.players.values()) p.score = 0;
      push();
    },
    'host:kick'(pid) {
      const p = state.players.get(pid);
      if (!p) return;
      for (const cid of p.sockets) { sendTo(cid, 'kicked'); conns.delete(cid); }
      state.players.delete(pid);
      push(); maybeAllSubmitted();
    },
  };

  return {
    setJoinUrl(u) { state.joinUrl = u; push(); },
    fromPlayer(cid, ev, data) { playerHandlers[ev]?.(cid, data); },
    fromHost(ev, data) { hostHandlers[ev]?.(data); },
    connected(cid) { sendTo(cid, 'state', publicState()); },
    disconnected(cid) {
      const me = conns.get(cid);
      conns.delete(cid);
      const p = me && state.players.get(me);
      if (p) { p.sockets.delete(cid); push(); maybeAllSubmitted(); }
    },
  };
};
