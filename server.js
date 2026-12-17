const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { LETTERS, HARD, CATEGORIES, normalize, dupKey, startsWithLetter } = require('./public/js/arabic.js');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');

function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === 'IPv4' && !i.internal) return i.address;
    }
  }
  return 'localhost';
}
const JOIN_URL = (process.env.PUBLIC_URL || `http://${lanIp()}:${PORT}`).replace(/\/$/, '') + '/play';

// ---------- static server ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = url.pathname;
  if (p === '/qr.svg') {
    const svg = await QRCode.toString(JOIN_URL, { type: 'svg', margin: 0, color: { dark: '#14163A', light: '#00000000' } });
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    return res.end(svg);
  }
  if (p === '/' || p === '/host') p = '/host.html';
  if (p === '/play' || p === '/play/') p = '/play.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const io = new Server(server);

// ---------- game state ----------
const state = {
  phase: 'lobby', // lobby | rolling | answering | review | scores | final
  settings: { rounds: 5, time: 60, hard: false },
  round: 0,
  letter: null,
  used: [],
  timeLeft: 0,
  players: new Map(), // id -> {id,name,avatar,score,connected,sockets:Set}
  answers: {}, // pid -> {cat: text}
  submitted: new Set(),
  overrides: {}, // `${pid}|${cat}` -> bool (forced validity)
  results: null, // computed round results
  lastGain: {},
};
let timer = null;

function playerList() {
  return [...state.players.values()].map(p => ({
    id: p.id, name: p.name, avatar: p.avatar, score: p.score,
    connected: p.sockets.size > 0, submitted: state.submitted.has(p.id),
    gain: state.lastGain[p.id] || 0,
  }));
}

function computeResults() {
  const res = {}; // pid -> {cats:{cat:{text,valid,auto,points,dup}}, total}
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
    for (const members of Object.values(groups)) {
      const pts = members.length > 1 ? 5 : 10;
      for (const id of members) {
        res[id].cats[key].points = pts;
        res[id].cats[key].dup = members.length > 1;
        res[id].total += pts;
      }
    }
  }
  state.results = res;
}

function publicState() {
  return {
    phase: state.phase,
    settings: state.settings,
    round: state.round,
    letter: state.letter,
    timeLeft: state.timeLeft,
    players: playerList(),
    results: ['review', 'scores', 'final'].includes(state.phase) ? state.results : null,
    joinUrl: JOIN_URL,
    categories: CATEGORIES,
  };
}

function broadcast() { io.emit('state', publicState()); }

function pickLetter() {
  let pool = LETTERS.filter(l => state.settings.hard || !HARD.includes(l));
  let fresh = pool.filter(l => !state.used.includes(l));
  if (!fresh.length) { state.used = []; fresh = pool; }
  const l = fresh[Math.floor(Math.random() * fresh.length)];
  state.used.push(l);
  return l;
}

function clearTimer() { if (timer) { clearInterval(timer); clearTimeout(timer); timer = null; } }

function startRound() {
  clearTimer();
  state.round += 1;
  state.letter = pickLetter();
  state.answers = {};
  state.submitted = new Set();
  state.overrides = {};
  state.results = null;
  state.lastGain = {};
  for (const id of state.players.keys()) state.answers[id] = {};
  state.phase = 'rolling';
  state.timeLeft = state.settings.time;
  broadcast();
  timer = setTimeout(startAnswering, 4200);
}

function startAnswering() {
  clearTimer();
  state.phase = 'answering';
  state.timeLeft = state.settings.time;
  broadcast();
  timer = setInterval(() => {
    state.timeLeft -= 1;
    io.emit('tick', state.timeLeft);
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
  io.emit('timeup');
  broadcast();
}

function maybeAllSubmitted() {
  const active = [...state.players.values()].filter(p => p.sockets.size > 0);
  if (state.phase === 'answering' && active.length && active.every(p => state.submitted.has(p.id))) {
    clearTimer();
    timer = setTimeout(endAnswering, 1200);
  }
}

// ---------- sockets ----------
io.on('connection', socket => {
  let me = null; // player id if this is a phone
  let isHost = false;

  socket.emit('state', publicState());

  socket.on('host:hello', () => { isHost = true; socket.join('hosts'); socket.emit('state', publicState()); });

  socket.on('player:join', ({ id, name, avatar } = {}) => {
    name = String(name || '').trim().slice(0, 16);
    if (!id || !name) return socket.emit('join:error', 'اكتب اسمك أول');
    let p = state.players.get(id);
    const nameTaken = [...state.players.values()].some(o => o.id !== id && normalize(o.name) === normalize(name));
    if (nameTaken) return socket.emit('join:error', 'هالاسم مأخوذ، جرّب اسم ثاني');
    if (!p) {
      p = { id, name, avatar, score: 0, sockets: new Set() };
      state.players.set(id, p);
      if (['rolling', 'answering'].includes(state.phase)) state.answers[id] = {};
      io.to('hosts').emit('sfx', 'join');
    }
    p.name = name; p.avatar = avatar;
    p.sockets.add(socket.id);
    me = id;
    socket.emit('me', { id, name, avatar, answers: state.answers[id] || {}, submitted: state.submitted.has(id) });
    broadcast();
  });

  socket.on('player:answer', ({ cat, text } = {}) => {
    if (!me || state.phase !== 'answering' || state.submitted.has(me)) return;
    if (!CATEGORIES.some(c => c.key === cat)) return;
    (state.answers[me] ||= {})[cat] = String(text || '').slice(0, 40);
  });

  socket.on('player:submit', (answers = {}) => {
    if (!me || state.phase !== 'answering') return;
    const a = (state.answers[me] ||= {});
    for (const { key } of CATEGORIES) if (typeof answers[key] === 'string') a[key] = answers[key].slice(0, 40);
    state.submitted.add(me);
    io.to('hosts').emit('sfx', 'submit');
    broadcast();
    maybeAllSubmitted();
  });

  socket.on('player:leave', () => {
    if (!me) return;
    state.players.delete(me);
    me = null;
    broadcast();
  });

  // ----- host controls -----
  socket.on('host:settings', s => {
    if (!isHost || state.phase !== 'lobby') return;
    const rounds = Math.min(15, Math.max(1, Number(s.rounds) || 5));
    const time = [20, 30, 45, 60, 90, 120].includes(Number(s.time)) ? Number(s.time) : 60;
    state.settings = { rounds, time, hard: !!s.hard };
    broadcast();
  });

  socket.on('host:start', () => {
    if (!isHost || state.phase !== 'lobby' || !state.players.size) return;
    state.round = 0; state.used = [];
    for (const p of state.players.values()) p.score = 0;
    startRound();
  });

  socket.on('host:stop', () => { if (isHost) endAnswering(); });

  socket.on('host:toggle', ({ pid, cat } = {}) => {
    if (!isHost || state.phase !== 'review' || !state.results?.[pid]) return;
    const cur = state.results[pid].cats[cat];
    if (!cur || !cur.text) return;
    const k = `${pid}|${cat}`;
    const next = !cur.valid;
    if (next === cur.auto) delete state.overrides[k]; else state.overrides[k] = next;
    computeResults();
    broadcast();
  });

  socket.on('host:confirm', () => {
    if (!isHost || state.phase !== 'review') return;
    state.lastGain = {};
    for (const [id, r] of Object.entries(state.results || {})) {
      const p = state.players.get(id);
      if (p) { p.score += r.total; state.lastGain[id] = r.total; }
    }
    state.phase = 'scores';
    broadcast();
  });

  socket.on('host:next', () => {
    if (!isHost || state.phase !== 'scores') return;
    if (state.round >= state.settings.rounds) { state.phase = 'final'; broadcast(); }
    else startRound();
  });

  socket.on('host:lobby', () => {
    if (!isHost) return;
    clearTimer();
    state.phase = 'lobby'; state.round = 0; state.letter = null; state.results = null; state.lastGain = {};
    for (const p of state.players.values()) p.score = 0;
    broadcast();
  });

  socket.on('host:kick', pid => {
    if (!isHost) return;
    const p = state.players.get(pid);
    if (!p) return;
    for (const sid of p.sockets) io.to(sid).emit('kicked');
    state.players.delete(pid);
    broadcast();
    maybeAllSubmitted();
  });

  socket.on('disconnect', () => {
    if (!me) return;
    const p = state.players.get(me);
    if (p) { p.sockets.delete(socket.id); broadcast(); maybeAllSubmitted(); }
  });
});

server.listen(PORT, () => {
  console.log(`\n  🎲  اسم حيوان جماد جاهزة!`);
  console.log(`  الشاشة الكبيرة:  http://localhost:${PORT}`);
  console.log(`  رابط اللاعبين:   ${JOIN_URL}\n`);
});
