// Peer-to-peer transport (PeerJS / WebRTC). The big screen is the "server";
// phones connect straight to it. Both sides get a tiny socket-like API: on(ev, fn) / emit(ev, data).
(function () {
  const PREFIX = 'ism-hayawan-jamad-';
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const PEER_OPTS = {
    debug: 0,
    config: {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
      ],
    },
  };
  const newCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join('');
  function emitter() {
    const L = {};
    return { on(ev, fn) { (L[ev] ||= []).push(fn); }, fire(ev, d) { (L[ev] || []).forEach(f => f(d)); } };
  }

  // ---------- big screen ----------
  window.HostNet = function () {
    const E = emitter();
    const conns = new Map();
    const send = (c, ev, data) => { try { c.open && c.send({ ev, data }); } catch (e) {} };
    const engine = createEngine({
      broadcast(ev, data) { E.fire(ev, data); for (const c of conns.values()) send(c, ev, data); },
      sendTo(cid, ev, data) { const c = conns.get(cid); if (c) send(c, ev, data); },
      toHost: (ev, data) => E.fire(ev, data),
    });
    let code = null, tries = 0, peer;
    try { code = localStorage.getItem('roomCode'); } catch (e) {}
    if (!code) code = newCode();

    function start() {
      peer = new Peer(PREFIX + code, PEER_OPTS);
      peer.on('open', () => {
        tries = 0;
        try { localStorage.setItem('roomCode', code); } catch (e) {}
        const url = new URL('play.html', location.href);
        url.hash = code;
        engine.setJoinUrl(url.href);
        E.fire('net', { ok: true, code, url: url.href });
      });
      peer.on('connection', conn => {
        const cid = conn.connectionId;
        conn.on('open', () => { conns.set(cid, conn); engine.connected(cid); });
        conn.on('data', m => m && typeof m.ev === 'string' && engine.fromPlayer(cid, m.ev, m.data));
        const gone = () => { if (conns.delete(cid)) engine.disconnected(cid); };
        conn.on('close', gone); conn.on('error', gone);
      });
      peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1500); });
      peer.on('error', err => {
        if (err.type === 'unavailable-id') {
          // old tab still holds the code for a few seconds — wait, then give up and take a new one
          peer.destroy();
          if (++tries > 3) code = newCode();
          setTimeout(start, 2500);
        } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
          E.fire('net', { ok: false });
        }
      });
    }
    start();
    return { on: E.on, emit: (ev, data) => engine.fromHost(ev, data) };
  };

  // ---------- phone ----------
  window.PlayerNet = function (code) {
    const E = emitter();
    const hostId = PREFIX + code.toUpperCase();
    let peer, conn, retry;
    const again = (ms = 1500) => { clearTimeout(retry); retry = setTimeout(connect, ms); };

    function connect() {
      if (conn && conn.open) return;
      if (!peer || peer.destroyed) {
        peer = new Peer(PEER_OPTS);
        peer.on('open', connect);
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
        peer.on('error', err => {
          if (err.type === 'peer-unavailable') { E.fire('nohost'); again(3000); }
          else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) { E.fire('disconnect'); again(3000); }
        });
        return;
      }
      if (!peer.open) return;
      const c = peer.connect(hostId, { reliable: true });
      conn = c;
      c.on('open', () => E.fire('connect'));
      c.on('data', m => m && typeof m.ev === 'string' && E.fire(m.ev, m.data));
      c.on('close', () => { if (conn === c) { E.fire('disconnect'); again(); } });
      c.on('error', () => { if (conn === c) again(); });
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !(conn && conn.open)) again(100); });
    connect();
    return { on: E.on, emit(ev, data) { try { conn && conn.open && conn.send({ ev, data }); } catch (e) {} } };
  };
})();
