// Synthesized SFX (Web Audio) — no files needed.
(function () {
  let ctx, master, comp, muted = localStorage.getItem('muted') === '1';
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    master.connect(comp); comp.connect(ctx.destination);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, init, { passive: true }));

  function tone({ f = 440, f2, type = 'sine', t = 0, d = 0.2, v = 0.3, a = 0.005, lp, q = 1, detune = 0 }) {
    if (!ctx) return;
    const now = ctx.currentTime + t;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + d);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + a);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    let node = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; fl.Q.value = q; o.connect(fl); node = fl; }
    node.connect(g); g.connect(master);
    o.start(now); o.stop(now + d + 0.05);
  }
  function noise({ t = 0, d = 0.3, v = 0.2, from = 400, to = 4000, type = 'bandpass', q = 1.2 }) {
    if (!ctx) return;
    const now = ctx.currentTime + t;
    const len = Math.floor(ctx.sampleRate * d);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(from, now); fl.frequency.exponentialRampToValueAtTime(to, now + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(v, now + d * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(now);
  }
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  const chord = (notes, t, d, v, type = 'triangle') => notes.forEach((m, i) => tone({ f: N(m), type, t: t + i * 0.012, d, v }));

  const SFX = {
    join() { tone({ f: 380, f2: 980, type: 'sine', d: 0.16, v: 0.35 }); tone({ f: N(84), type: 'triangle', t: 0.08, d: 0.25, v: 0.15 }); },
    tap() { tone({ f: 900, f2: 600, type: 'triangle', d: 0.06, v: 0.18 }); },
    blip() { tone({ f: 500 + Math.random() * 500, type: 'square', d: 0.05, v: 0.07, lp: 2400 }); },
    reveal() {
      noise({ d: 0.5, v: 0.25, from: 300, to: 6000 });
      tone({ f: 70, f2: 40, type: 'sine', d: 0.6, v: 0.6 });
      chord([60, 64, 67, 72], 0.05, 1.1, 0.12);
      [84, 88, 91, 96].forEach((m, i) => tone({ f: N(m), type: 'sine', t: 0.15 + i * 0.07, d: 0.5, v: 0.08 }));
    },
    go() { [72, 76, 79].forEach((m, i) => tone({ f: N(m), type: 'square', t: i * 0.09, d: 0.14, v: 0.1, lp: 3000 })); tone({ f: N(84), type: 'square', t: 0.27, d: 0.45, v: 0.12, lp: 3500 }); },
    tick() { tone({ f: 1800, type: 'triangle', d: 0.035, v: 0.12 }); tone({ f: 420, type: 'sine', d: 0.05, v: 0.12 }); },
    tickUrgent() { tone({ f: 2400, type: 'square', d: 0.05, v: 0.12, lp: 5000 }); tone({ f: 160, f2: 90, type: 'sine', d: 0.18, v: 0.45 }); },
    timeup() {
      tone({ f: 196, type: 'sawtooth', d: 0.7, v: 0.22, lp: 900 }); tone({ f: 196, type: 'sawtooth', detune: 18, d: 0.7, v: 0.22, lp: 900 });
      tone({ f: 98, type: 'square', d: 0.7, v: 0.12, lp: 500 });
      tone({ f: 55, type: 'sine', t: 0.05, d: 1.6, v: 0.45 }); noise({ d: 0.9, v: 0.12, from: 2000, to: 200, type: 'lowpass' });
    },
    submit() { tone({ f: N(79), type: 'triangle', d: 0.18, v: 0.2 }); tone({ f: N(86), type: 'triangle', t: 0.09, d: 0.35, v: 0.2 }); },
    coin() { tone({ f: N(83), type: 'square', d: 0.07, v: 0.08, lp: 4000 }); tone({ f: N(88), type: 'square', t: 0.07, d: 0.25, v: 0.08, lp: 4000 }); },
    whoosh() { noise({ d: 0.35, v: 0.22, from: 600, to: 5000 }); },
    toggle() { tone({ f: 300, f2: 200, type: 'triangle', d: 0.1, v: 0.2 }); },
    fanfare() {
      const seq = [[67, 0], [72, 0.14], [76, 0.28], [79, 0.42]];
      seq.forEach(([m, t]) => { tone({ f: N(m), type: 'square', t, d: 0.18, v: 0.09, lp: 3500 }); tone({ f: N(m - 12), type: 'triangle', t, d: 0.18, v: 0.12 }); });
      chord([72, 76, 79, 84], 0.6, 1.6, 0.1, 'sawtooth');
      chord([48, 55, 60], 0.6, 1.8, 0.15, 'triangle');
      noise({ t: 0.6, d: 1.2, v: 0.08, from: 8000, to: 3000, type: 'highpass' });
      [96, 91, 100, 93, 98].forEach((m, i) => tone({ f: N(m), t: 0.8 + i * 0.12, d: 0.3, v: 0.05 }));
    },
  };
  window.Sound = {
    play(name) { try { init(); if (!muted) SFX[name] && SFX[name](); } catch (e) {} },
    toggleMute() { init(); muted = !muted; localStorage.setItem('muted', muted ? '1' : '0'); master.gain.value = muted ? 0 : 0.8; return muted; },
    get muted() { return muted; },
    unlock: init,
  };
})();
