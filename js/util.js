/* Shared helpers: seeded randomness, noise, canvas painting, paper. */
window.NK = window.NK || {};
(() => {
  const NK = window.NK;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  function rng(seed) {
    let s = seed >>> 0 || 1;
    const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.range = (a, b) => a + (b - a) * f();
    f.sign = () => (f() < 0.5 ? -1 : 1);
    return f;
  }

  /* 3D value noise, range -1..1 */
  const P = new Uint8Array(512), V = new Float32Array(256);
  { const r = rng(77); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) V[i] = r() * 2 - 1; }
  const fade = (t) => t * t * (3 - 2 * t);
  function noise(x, y = 0, z = 0) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    const h = (a, b, c) => V[P[(P[(P[(X + a) & 255] + Y + b) & 255] + Z + c) & 255]];
    return lerp(
      lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
      lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
  }
  function fbm(x, y = 0, z = 0, o = 4) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 3.7; a *= 0.5; } return s; }

  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    if (draw) draw(c.getContext('2d'), c.width, c.height);
    return c;
  }
  /* paint per pixel: fn(x,y) -> [r,g,b,a] 0..255 */
  function pixels(w, h, fn) {
    return canvas(w, h, (g) => { const d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const c = fn(x, y); d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = c[3] === undefined ? 255 : c[3]; } g.putImageData(d, 0, 0); });
  }
  /* cheap blur that works everywhere: shrink, then enlarge */
  function blurred(src, px) {
    const k = Math.max(1, px / 1.5); let w = src.width, h = src.height, c = src;
    const tw = Math.max(2, w / k), th = Math.max(2, h / k);
    while (w > tw * 1.01) { const nw = Math.max(tw, w / 2), nh = Math.max(th, h / 2); const s = c; c = canvas(nw, nh, (g, W, H) => { g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); }); w = nw; h = nh; }
    while (w < src.width) { const nw = Math.min(src.width, w * 2), nh = Math.min(src.height, h * 2); const s = c; c = canvas(nw, nh, (g, W, H) => { g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); }); w = nw; h = nh; }
    return c;
  }
  function tinted(src, color) { return canvas(src.width, src.height, (g, w, h) => { g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, w, h); }); }

  /* ---------- shared texture tiles (built once) ---------- */
  const tiles = {};
  function tile(name) {
    if (tiles[name]) return tiles[name];
    const S = 512;
    if (name === 'fibre') { const r = rng(5); return tiles[name] = canvas(S, S, (g) => {
      g.drawImage(pixels(S, S, (x, y) => { const v = 128 + r.range(-15, 15) + noise(x * .25, y * .25) * 9; return [v, v, v]; }), 0, 0);
      for (let i = 0; i < 260; i++) { g.strokeStyle = r() < .6 ? 'rgba(60,40,20,.10)' : 'rgba(255,255,255,.18)'; g.lineWidth = r.range(.5, 1.3); const x = r() * S, y = r() * S, a = r() * TAU, l = r.range(4, 16); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + r.range(-4, 4), y + Math.sin(a) * l * .5 + r.range(-4, 4), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }); }
    if (name === 'crumple' || name === 'soft') { // lit height field
      const k = name === 'soft' ? .012 : .017, amp = name === 'soft' ? 160 : 210;
      const H = (x, y) => { let s = 0, a = 1, f = k; for (let i = 0; i < 4; i++) { const n = noise(x * f + i * 9, y * f * .8 + i * 4, i * 3.3); s += a * (name === 'soft' ? n : 1 - Math.abs(n) * 2); a *= .48; f *= 2.1; } return s; };
      const h = new Float32Array((S + 1) * (S + 1)); for (let y = 0; y <= S; y++) for (let x = 0; x <= S; x++) h[y * (S + 1) + x] = H(x, y);
      return tiles[name] = pixels(S, S, (x, y) => { const i = y * (S + 1) + x; const v = clamp(128 + ((h[i + 1] - h[i]) + (h[i + S + 1] - h[i])) * amp * 2.2, 20, 235); return [v, v, v]; }); }
    if (name === 'weave') return tiles[name] = pixels(S, S, (x, y) => { const v = 128 + ((x >> 2) + (y >> 2) & 1 ? 22 : -22) + noise(x * .5, y * .04) * 16 + noise(x * .04, y * .5, 4) * 16; return [v, v, v]; });
    if (name === 'grain') { const r = rng(9); return tiles[name] = pixels(S, S, () => { const v = 128 + (r() + r() - 1) * 60; return [v, v, v]; }); }
    if (name === 'mottle') return tiles[name] = pixels(S, S, (x, y) => { const v = 128 + fbm(x * .012, y * .012, 2, 5) * 170; return [v, v, v]; });
  }
  /* lay a tile over what is already painted (never outside it) */
  function overlay(g, name, alpha = .5, mode = 'overlay', scale = 0) {
    const w = g.canvas.width, h = g.canvas.height, t = tile(name);
    const c = canvas(w, h, (q) => { if (scale) { q.scale(scale, scale); q.fillStyle = q.createPattern(t, 'repeat'); q.fillRect(0, 0, w / scale, h / scale); } else { const s = Math.max(w, h); q.drawImage(t, 0, 0, s, s); } q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(g.canvas, 0, 0); });
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.globalCompositeOperation = mode; g.drawImage(c, 0, 0); g.restore();
  }

  /* Outline of a sheet with an irregular edge. torn: px of raggedness; r: corner radius */
  function sheetPath(g, x, y, w, h, { torn = 1, r = 3, seed = 1, scale = .08, sides = 'tblr' } = {}) {
    const pts = [], step = 3; const push = (px, py, nx, ny, side) => { const t = sides.includes(side) ? torn : .4; const n = noise((px + seed * 31) * scale, (py + seed * 17) * scale) * .65 + noise(px * .35 + seed, py * .35) * .35; pts.push([px - nx * Math.max(0, .5 + n * .5) * t, py - ny * Math.max(0, .5 + n * .5) * t]); };
    for (let i = x + r; i <= x + w - r; i += step) push(i, y, 0, -1, 't');
    for (let a = -90; a < 0; a += 15) push(x + w - r + Math.cos(a * Math.PI / 180) * r, y + r + Math.sin(a * Math.PI / 180) * r, .7, -.7, 't');
    for (let i = y + r; i <= y + h - r; i += step) push(x + w, i, 1, 0, 'r');
    for (let a = 0; a < 90; a += 15) push(x + w - r + Math.cos(a * Math.PI / 180) * r, y + h - r + Math.sin(a * Math.PI / 180) * r, .7, .7, 'b');
    for (let i = x + w - r; i >= x + r; i -= step) push(i, y + h, 0, 1, 'b');
    for (let a = 90; a < 180; a += 15) push(x + r + Math.cos(a * Math.PI / 180) * r, y + h - r + Math.sin(a * Math.PI / 180) * r, -.7, .7, 'b');
    for (let i = y + h - r; i >= y + r; i -= step) push(x, i, -1, 0, 'l');
    for (let a = 180; a < 270; a += 15) push(x + r + Math.cos(a * Math.PI / 180) * r, y + r + Math.sin(a * Math.PI / 180) * r, -.7, -.7, 'l');
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
  }

  /* A sheet of aged paper; draw() prints on it before the texture is laid over */
  function paper(w, h, o, draw) {
    const { color = '#e6d1ab', edge = 'rgba(120,70,20,.45)', crumple = .35, fibre = .5, soft = 0, burn = .1 } = o;
    return canvas(w, h, (g) => {
      sheetPath(g, 1, 1, w - 2, h - 2, o); g.fillStyle = color; g.fill();
      g.globalCompositeOperation = 'source-atop';
      if (burn) { for (const [x0, y0, x1, y1] of [[0, 0, w * burn, 0], [w, 0, w - w * burn, 0], [0, 0, 0, h * burn], [0, h, 0, h - h * burn]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, edge); q.addColorStop(1, 'rgba(120,70,20,0)'); g.fillStyle = q; g.globalAlpha = .55; g.fillRect(0, 0, w, h); } g.globalAlpha = 1; }
      if (o.mottle) overlay(g, 'mottle', o.mottle, 'overlay');
      if (draw) { g.save(); draw(g, w, h); g.restore(); }
      g.globalCompositeOperation = 'source-over';
      if (crumple) overlay(g, 'crumple', crumple, 'soft-light');
      if (soft) overlay(g, 'soft', soft, 'soft-light');
      if (fibre) overlay(g, 'fibre', fibre, 'overlay', 1);
      sheetPath(g, 1.6, 1.6, w - 3.2, h - 3.2, o); g.globalCompositeOperation = 'source-atop'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,244,220,.35)'; g.stroke();
    });
  }
  function stain(g, x, y, r, color, seed = 1) {
    const R = rng(seed);
    g.save(); g.fillStyle = color;
    const blobAt = (cx, cy, rr, a) => { g.globalAlpha = a; g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU; const q = rr * (1 + noise(Math.cos(t) * 1.8 + cx, Math.sin(t) * 1.8 + cy, seed) * .7); g.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } g.fill(); };
    blobAt(x, y, r, .16); blobAt(x, y, r * .85, .14); blobAt(x + r * .15, y - r * .1, r * .55, .16);
    g.globalAlpha = .35; g.lineWidth = 1.2; g.strokeStyle = color; g.stroke();
    for (let i = 0; i < 16; i++) { const a = R() * TAU, d = r * R.range(1, 2.1); blobAt(x + Math.cos(a) * d, y + Math.sin(a) * d, r * R.range(.02, .09), .3); }
    g.restore();
  }

  Object.assign(NK, { lerp, clamp, smooth, TAU, rng, noise, fbm, canvas, pixels, blurred, tinted, tile, overlay, sheetPath, paper, stain });
})();
