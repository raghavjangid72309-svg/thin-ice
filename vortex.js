// vortex.js: the hero animation. A hole in the ice with a frost vortex swirling around it.
// Particles orbit on a tilted disc. The back half is drawn behind the hole, the front half
// in front, with a bright rim and a halo arching over the top. Pauses when off screen.
(() => {
  const cv = document.getElementById('vortex');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, cx, cy, R0, R1, parts = [], stars = [], mx = 0, my = 0, tmx = 0, tmy = 0, running = true;
  const tilt = .24;
  // Colour bands, stroked in one batch each: white-hot rim → ice → glacier blue → deep teal
  const BANDS = [[255, 255, 255, .55, 1.2], [200, 238, 255, .45, 1.2], [120, 190, 235, .32, 1.1], [60, 120, 170, .2, 1]];

  function setup() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2; cy = H * (W < 700 ? .34 : .36);
    R0 = Math.min(W, H) * (W < 700 ? .16 : .12);
    R1 = Math.max(W * .78, H * .9);
    const n = Math.round(Math.min(11000, W * 7));
    parts = Array.from({ length: n }, () => {
      const t = Math.pow(Math.random(), 2.2);           // denser near the hole
      const r = R0 * 1.08 + t * (R1 - R0);
      const f = (r - R0) / (R1 - R0);
      return { r, f, a: Math.random() * Math.PI * 2, w: .02 * Math.pow(R0 / r, 1.5), j: (Math.random() - .5) * (6 + f * 40), band: f < .08 ? 0 : f < .22 ? 1 : f < .45 ? 2 : 3 };
    });
    stars = Array.from({ length: 220 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2, p: Math.random() * 6 }));
  }

  function drawParts(front) {
    for (let b = 0; b < 4; b++) {
      const [r, g, bl, al, lw] = BANDS[b];
      ctx.strokeStyle = `rgba(${r},${g},${bl},${front ? al : al * .75})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (const p of parts) {
        if (p.band !== b) continue;
        const sn = Math.sin(p.a);
        if ((sn > 0) !== front) continue;
        const ox = mx * p.f * 22, oy = my * p.f * 12;
        const tail = p.a - p.w * 14;                    // streak length follows speed
        ctx.moveTo(cx + Math.cos(tail) * p.r + ox, cy + Math.sin(tail) * p.r * tilt + p.j + oy);
        ctx.lineTo(cx + Math.cos(p.a) * p.r + ox, cy + sn * p.r * tilt + p.j + oy);
      }
      ctx.stroke();
    }
  }

  function frame(t) {
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;     // ease toward the pointer
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (const s of stars) { ctx.fillStyle = `rgba(237,234,228,${.25 + .25 * Math.sin(t / 900 + s.p)})`; ctx.fillRect(s.x, s.y, s.r, s.r); }

    const g = ctx.createRadialGradient(cx, cy, R0 * .8, cx, cy, R1 * 1.1);
    g.addColorStop(0, 'rgba(150,215,255,.45)'); g.addColorStop(.3, 'rgba(40,110,170,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, tilt * 1.4);
    const d = ctx.createRadialGradient(0, 0, R0, 0, 0, R1 * .8);
    d.addColorStop(0, 'rgba(190,235,255,.5)'); d.addColorStop(.3, 'rgba(80,150,210,.25)'); d.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = d; ctx.beginPath(); ctx.arc(0, 0, R1 * .8, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    if (!reduce) for (const p of parts) p.a += p.w;
    ctx.globalCompositeOperation = 'lighter';
    drawParts(false);

    ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = R0 * .22;
    const halo = ctx.createLinearGradient(cx, cy - R0 * 1.6, cx, cy);
    halo.addColorStop(0, 'rgba(210,240,255,0)'); halo.addColorStop(.5, 'rgba(210,240,255,.35)'); halo.addColorStop(1, 'rgba(210,240,255,.05)');
    ctx.strokeStyle = halo;
    ctx.beginPath(); ctx.ellipse(cx + mx * 4, cy + my * 2, R0 * 1.25, R0 * 1.2, 0, Math.PI, 0); ctx.stroke();

    const h = ctx.createRadialGradient(cx, cy, R0 * .2, cx, cy, R0 * 1.05);
    h.addColorStop(0, '#000'); h.addColorStop(.82, '#000'); h.addColorStop(.92, 'rgba(230,248,255,.95)'); h.addColorStop(1, 'rgba(230,248,255,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(cx, cy, R0 * 1.05, 0, Math.PI * 2); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    drawParts(true);
    ctx.globalCompositeOperation = 'source-over';
    const fade = ctx.createLinearGradient(0, H * .55, 0, H);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.95)');
    ctx.fillStyle = fade; ctx.fillRect(0, H * .55, W, H * .45);
    if (!reduce && running) requestAnimationFrame(frame);
  }

  addEventListener('pointermove', (e) => { tmx = (e.clientX / W - .5) * 2; tmy = (e.clientY / H - .5) * 2; });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { setup(); if (reduce || !running) requestAnimationFrame(frame); }, 150); });
  // Save battery: stop animating when the hero is scrolled away.
  new IntersectionObserver(([e]) => {
    const was = running; running = e.isIntersecting;
    if (running && !was && !reduce) requestAnimationFrame(frame);
  }).observe(cv);
  setup(); requestAnimationFrame(frame);
})();
