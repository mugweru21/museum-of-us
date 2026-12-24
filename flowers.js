// The blossom that covers the screen and opens onto the museum.
const TAU = Math.PI * 2, R = Math.random, out = t => 1 - Math.pow(1 - t, 3), back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const S = 320; let sprites;

function sprite(draw) { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.translate(S / 2, S / 2); draw(x); return c; }
function petal(x, len, wid, c1, c2, notch = .06) {
  const g = x.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g;
  x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-wid * .9, -len * .25, -wid, -len * .95, -wid * .12, -len); x.lineTo(0, -len * (1 - notch)); x.lineTo(wid * .12, -len); x.bezierCurveTo(wid, -len * .95, wid * .9, -len * .25, 0, 0); x.fill();
}
const leaves = (x, n = 4) => { for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * TAU + .4); petal(x, 156, 48, '#1d4a2a', '#4d8a4b', 0); x.strokeStyle = 'rgba(210,235,180,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -140); x.stroke(); x.restore(); } };
function layered(rings, heart) { return sprite(x => { leaves(x); for (const [n, len, wid, a, b, off] of rings) for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * TAU + off); x.shadowColor = 'rgba(50,0,12,.38)'; x.shadowBlur = 11; x.shadowOffsetY = 3; petal(x, len, wid, a, b); x.restore(); } heart(x); }); }
const swirl = (dark, light) => x => { x.fillStyle = dark; x.beginPath(); x.arc(0, 0, 27, 0, TAU); x.fill(); x.strokeStyle = light; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); for (let a = 0; a < 11; a += .2) x.lineTo(Math.cos(a) * (2 + a * 2.1), Math.sin(a) * (2 + a * 2.1)); x.stroke(); };
const dots = (c, d) => x => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, 24, 0, TAU); x.fill(); x.fillStyle = d; for (let i = 0; i < 30; i++) { const a = i * 2.4, r = Math.sqrt(i) * 4.1; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, TAU); x.fill(); } };
function make() {
  const rose = (a, b, c, d) => layered([[7, 138, 62, a, b, 0], [6, 110, 56, a, c, .5], [5, 80, 48, a, b, .2], [4, 54, 38, a, c, .7]], swirl(a, d));
  return [
    rose('#5e0719', '#b3122e', '#d02a48', '#e2566f'), rose('#8c2140', '#e06a86', '#f08ba2', '#ffc2cd'), rose('#c98a83', '#f8dcd4', '#ffeee7', '#e9a9a0'), rose('#a63a2c', '#ec7f63', '#f79d80', '#ffd0ba'),
    layered([[13, 142, 26, '#e9d6bf', '#fffdf7', 0], [11, 116, 24, '#efe0cc', '#ffffff', .28]], dots('#d99a24', '#8a5410')),
    layered([[9, 140, 50, '#a5355a', '#f6b3c4', 0], [9, 104, 40, '#8f1f47', '#ee8fa8', .35], [8, 70, 30, '#7c1238', '#e2708f', .1]], dots('#f2c14e', '#a8660f')),
  ];
}

export function bloom({ ready = Promise.resolve(), midway, welcome }) {
  const cv = document.getElementById('flowers'), x = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(devicePixelRatio || 1, 1.5), w = innerWidth, h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; cv.style.display = 'block'; sprites ||= make();
  const gap = Math.max(74, Math.sqrt(w * h / 95)), list = [], far = Math.hypot(w, h) / 2;
  for (let j = -1; j * gap * .86 < h + gap; j++) for (let i = -1; i * gap < w + gap * 1.5; i++) {
    const px = (i + (j & 1) * .5) * gap + (R() - .5) * gap * .3, py = j * gap * .86 + (R() - .5) * gap * .3, d = Math.hypot(px - w / 2, py - h / 2);
    list.push({ px, py, d, a: Math.atan2(py - h / 2, px - w / 2), s: gap * (2.05 + R() * .5), r: R() * TAU, spin: (R() - .5) * 2.6, k: Math.floor(R() * 6), t: .95 * (1 - d / far) + R() * .3 });
  }
  list.sort(() => R() - .5);
  const drops = Array.from({ length: w < 700 ? 46 : 90 }, () => ({ x: R() * w, y: -R() * h * .9 - 20, v: 90 + R() * 150, s: 9 + R() * 13, a: R() * TAU, w: R() * TAU, c: ['#b3122e', '#e06a86', '#f8dcd4', '#fffaf0'][Math.floor(R() * 4)] }));
  // they grow in from the edges and close over the middle, then blow outward
  let covered = 0, leaving = 0, isReady = false, called = false; ready.finally(() => isReady = true);
  return new Promise(done => {
    let t0, prev; const hold = welcome ? 2.5 : .5;
    function tick(ts) {
      t0 ??= ts; const t = (ts - t0) / 1000, dt = Math.min(.05, (ts - (prev ?? ts)) / 1000); prev = ts; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
      if (!covered && t > 2.15) { covered = t; welcome?.classList.add('on'); }
      if (covered && !called && isReady && t > covered + .3) { called = true; midway?.(); }
      if (covered && called && !leaving && t > covered + hold) { leaving = t; welcome?.classList.remove('on'); }
      if (calm) { x.globalAlpha = leaving ? Math.max(0, 1 - (t - leaving)) : Math.min(1, t); }
      for (const f of list) {
        let g = calm ? 1 : Math.min(1, Math.max(0, (t - f.t) / .9)); if (g <= 0) continue; g = calm ? 1 : Math.max(0, back(g));
        let px = f.px, py = f.py, r = f.r + (calm ? 0 : (1 - Math.min(1, g)) * f.spin + Math.sin(t * .9 + f.k) * .025), s = f.s * g;
        if (leaving && !calm) { const q = Math.max(0, Math.min(1, (t - leaving - f.d / far * .1 - (f.k % 3) * .08) / 1.9)), e = q * q * (1.4 + q); px += Math.cos(f.a) * e * far * 1.05; py += Math.sin(f.a) * e * far * 1.05 + e * 40; r += e * f.spin; s *= 1 - e * .16; }
        x.setTransform(dpr, 0, 0, dpr, px * dpr, py * dpr); x.rotate(r); x.drawImage(sprites[f.k], -s / 2, -s / 2, s, s);
      }
      if (leaving && !calm) { const q = t - leaving; for (const p of drops) { p.y += p.v * dt; p.a += dt * 2; const px = p.x + Math.sin(p.w + t * 1.6) * 34; x.setTransform(dpr, 0, 0, dpr, px * dpr, p.y * dpr); x.rotate(p.a); x.scale(1, .55 + .4 * Math.sin(p.a * 1.7)); x.globalAlpha = Math.max(0, Math.min(1, 5.2 - q)); x.fillStyle = p.c; x.beginPath(); x.ellipse(0, 0, p.s, p.s * .62, 0, 0, TAU); x.fill(); } x.globalAlpha = 1; }
      if (leaving && t > leaving + (calm ? 1 : 2.5) && done) { done(); done = null; }
      if (leaving && t > leaving + (calm ? 1 : 5.4)) { cv.style.display = 'none'; return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}
