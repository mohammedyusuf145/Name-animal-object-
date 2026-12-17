window.Confetti = (function () {
  const COLORS = ['#F5C518', '#FF6B1F', '#2F8F3A', '#1E2D9C', '#F06BA8', '#FFF8E6'];
  let raf;
  function burst(canvas, ms = 5000) {
    const c = canvas.getContext('2d');
    const W = canvas.width = innerWidth, H = canvas.height = innerHeight;
    const parts = Array.from({ length: 220 }, () => ({
      x: Math.random() * W, y: -Math.random() * H * .6, w: 8 + Math.random() * 10, h: 10 + Math.random() * 14,
      vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
      col: COLORS[Math.random() * COLORS.length | 0], star: Math.random() < .25,
    }));
    const end = performance.now() + ms;
    cancelAnimationFrame(raf);
    (function frame(t) {
      c.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vy += .03;
        if (p.y > H + 20 && t < end) { p.y = -20; p.x = Math.random() * W; p.vy = 2 + Math.random() * 3; }
        c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col;
        if (p.star) { c.beginPath(); const s = p.w; c.moveTo(0, -s); c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s); c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.fill(); }
        else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r)));
        c.restore();
      }
      if (t < end + 4000) raf = requestAnimationFrame(frame); else c.clearRect(0, 0, W, H);
    })(performance.now());
  }
  function stop(canvas) { cancelAnimationFrame(raf); canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); }
  return { burst, stop };
})();
