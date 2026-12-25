/* Interaction: turning, fanning, orbiting, sticking scraps, saving. */
(() => {
  const NK = window.NK, { clamp, lerp, smooth, canvas, PAGE, BOOK, LAYOUT, NATIVE } = NK, T = window.THREE, PI = Math.PI;
  const $ = (s) => document.querySelector(s), body = document.body, stage = $('#stage'), hint = $('#hint');
  const KEY = 'night-kitchen-v1';
  let book;
  const st = { mode: 'turn', fan: false, open: false, p: 0, fanC: 0, yaw: 0, pitch: 0, zoom: 1, px: 0, py: 0, drag: null, sel: null };
  const cam = { yaw: 0, pitch: 0, zoom: 1, px: 0, py: 0, d: 12.4, oy: .17 };
  const coverS = { a: 0, v: 0 }; let fanAmt = 0, dirty = true;

  /* ---------- view ---------- */
  function frame(dt) {
    let moving = false; const spring = (o, k, target, w) => { o.v += ((target - o[k]) * w * w - 2 * w * o.v) * dt; o[k] += o.v * dt; if (Math.abs(target - o[k]) < 1e-4 && Math.abs(o.v) < 1e-3) { o[k] = target; o.v = 0; } else moving = true; };
    const D = st.drag;
    spring(coverS, 'a', D && D.kind === 'cover' ? D.angle : st.open ? PI : 0, D && D.kind === 'cover' ? 34 : 10.5); coverS.a = clamp(coverS.a, 0, PI);
    const f0 = fanAmt; fanAmt += ((st.fan ? 1 : 0) - fanAmt) * (1 - Math.exp(-dt * 9)); if (Math.abs(fanAmt - (st.fan ? 1 : 0)) < .001) fanAmt = st.fan ? 1 : 0; if (f0 !== fanAmt) moving = true;
    const Ls = book.leaves;
    for (const L of Ls) {
      let target = L.i < st.p ? PI : 0, w = 13;
      if (st.fan) { const u = L.i + .5 - st.fanC; target = PI / 2 * (1 - Math.sign(u) * Math.tanh(.64 * Math.pow(Math.abs(u), 1.25))); }
      if (D && D.kind === 'leaf' && D.i === L.i) { target = D.angle; w = 34; }
      if (!st.open && !(D && D.kind === 'cover')) { target = 0; w = 17; }
      spring(L, 'a', target, w);
    }
    // sheets are bound in order: none may pass its neighbour, or the cover
    let lim = coverS.a; for (const L of Ls) { if (L.a > lim) { L.a = lim; L.v = Math.min(L.v, 0); } L.a = Math.max(0, L.a); lim = L.a; }
    for (const L of Ls) { const s = Math.sin(L.a), c = Math.cos(L.a); const lead = clamp(L.v * -.02, -.25, .25); L.bend = lerp((1.05 + lead) * s, -c * .55 * Math.pow(s, .7), fanAmt); if (D && D.kind === 'leaf' && D.i === L.i && !D.fromRight) L.bend = -1.05 * s; else if (!st.fan && L.dir < 0) L.bend *= lerp(-1, 1, fanAmt); book.poseLeaf(L); }
    book.setCover(coverS.a);
    // camera
    const stick = st.mode === 'stick', asp = innerWidth / innerHeight, tan = Math.tan(book.camera.fov * PI / 360), small = innerWidth <= 760;
    const goal = { yaw: st.yaw + (st.fan ? (st.fanC - st.p) * .27 : 0), pitch: st.pitch + (st.fan ? .06 : 0), zoom: st.zoom, px: st.px, py: st.py, d: Math.max(stick ? 14.65 : st.fan ? 12.9 : 12.4, (st.open || st.fan ? 5.15 : 3.1) / (tan * asp)), oy: stick ? (small ? .1 : .52) : .17 };
    const k = 1 - Math.exp(-dt * 9); for (const n in goal) { const d = goal[n] - cam[n]; if (Math.abs(d) > .0004) { cam[n] += d * k; moving = true; } else cam[n] = goal[n]; }
    const C = book.camera, dist = cam.d / cam.zoom, tx = -cam.px, ty = cam.oy - cam.py; C.position.set(tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist, ty + Math.sin(cam.pitch) * dist, Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist); C.lookAt(tx, ty, 0);
    return moving;
  }
  let last = 0;
  function tick(t) { requestAnimationFrame(tick); const dt = Math.min(.033, (t - last) / 1000 || .016); last = t; let m = false; for (let i = 0; i < 2; i++) m = frame(dt / 2) || m; if (m || dirty) { dirty = false; book.render(); } }

  /* ---------- pointer maths ---------- */
  const ray = new T.Raycaster(), v2 = new T.Vector2();
  const aim = (e) => { v2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(v2, book.camera); };
  function onPlane(e, z = .06) { aim(e); const o = ray.ray.origin, d = ray.ray.direction, t = (z - o.z) / d.z; return { x: o.x + d.x * t - book.root.position.x, y: o.y + d.y * t }; }
  /* which angle puts the grabbed point of the sheet under the pointer, allowing for perspective */
  function angleFor(x, r) { const D = cam.d / cam.zoom; let a = 0, b = PI; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (Math.cos(m) * r * D / (D - Math.sin(m) * r) > x) a = m; else b = m; } return (a + b) / 2; }
  /* page under the pointer (when the book lies flat): {page, x, y} in page pixels */
  function pageAt(e, margin = 0) { if (!st.open) return null; const w = onPlane(e), right = w.x > 0, s = Math.abs(w.x) - BOOK.S0; const x = right ? s * 100 : PAGE.PW - s * 100, y = (3.03 - w.y) * 100; if (s * 100 < -14 || s * 100 > PAGE.PW + margin || y < -margin || y > PAGE.PH + margin) return null; return { page: right ? rightPage() : leftPage(), x, y }; }
  const leftPage = () => book.pages[st.p * 2], rightPage = () => book.pages[st.p * 2 + 1];

  /* ---------- actions ---------- */
  function go(p) { st.p = clamp(p, 0, 5); if (st.fan) st.fanC = clamp(st.p, .3, 4.7); select(null); say(); }
  function next() { if (!st.open) { st.open = true; say(); } else if (st.p < 5) { book.leaves[st.p].dir = 1; go(st.p + 1); } }
  function prev() { if (st.open && st.p === 0) { st.open = false; st.fan = false; say(); } else if (st.p > 0) { book.leaves[st.p - 1].dir = -1; go(st.p - 1); } }
  function say() {
    dirty = true; body.dataset.mode = st.mode; $('#tray').hidden = st.mode !== 'stick';
    hint.textContent = st.mode === 'stick' ? 'drag a scrap onto the page, drag empty space to move the view' : st.fan ? 'drag to orbit, click fan to return' : st.mode === 'orbit' ? 'drag to look around' : st.open ? 'drag to turn the page' : 'drag the cover to open';
    document.querySelectorAll('#tools button').forEach((b) => { const d = b.dataset.do; if (['turn', 'stick', 'orbit', 'fan'].includes(d)) b.setAttribute('aria-pressed', d === 'fan' ? st.fan : st.mode === d); });
  }
  const resetView = () => { st.yaw = st.pitch = st.px = st.py = 0; st.zoom = 1; };
  const zoom = (f) => { st.zoom = clamp(st.zoom * f, .55, 3); dirty = true; };
  const act = {
    turn() { st.mode = 'turn'; st.fan = false; resetView(); select(null); }, stick() { st.mode = 'stick'; st.fan = false; st.open = true; resetView(); fillTray(); }, orbit() { st.mode = 'orbit'; st.fan = false; select(null); },
    out() { zoom(1 / 1.18); }, in() { zoom(1.18); }, front() { resetView(); if (st.fan) st.fanC = clamp(st.p, .3, 4.7); },
    fan() { st.fan = !st.fan; if (st.mode !== 'turn') st.mode = 'turn'; if (st.fan) { st.open = true; st.fanC = clamp(st.p, .3, 4.7); resetView(); select(null); } else resetView(); },
    close() { select(null); st.mode = 'turn'; st.fan = false; st.open = false; st.p = 0; resetView(); },
  };
  $('#tools').addEventListener('click', (e) => { const d = e.target.dataset.do; if (d) { act[d](); say(); } });

  /* ---------- pointers on the stage ---------- */
  const touches = new Map(); let pinch = 0;
  stage.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, e); if (touches.size === 2) { st.drag = null; const [a, b] = [...touches.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); return; } if (touches.size > 2 || e.button > 1) return;
    try { stage.setPointerCapture(e.pointerId); } catch (_) {} body.classList.add('down'); const base = { x0: e.clientX, y0: e.clientY, lx: e.clientX, t: performance.now(), vx: 0, moved: false }; dirty = true;
    if (st.fan) { st.drag = { ...base, kind: 'fan', c: st.fanC, pitch: st.pitch }; return; }
    if (st.mode === 'orbit' || e.button === 1) { st.drag = { ...base, kind: 'orbit', yaw: st.yaw, pitch: st.pitch }; return; }
    if (st.mode === 'stick') { const h = pageAt(e, 50), s = h && h.page.hit(h.x, h.y); if (s) { select(s, h.page); snapshot(); st.drag = { ...base, kind: 'scrap', s, page: h.page, dx: s.x - h.x, dy: s.y - h.y }; } else { select(null); st.drag = { ...base, kind: 'pan', px: st.px, py: st.py }; } return; }
    const w = onPlane(e, st.open ? .06 : .44); if (Math.abs(w.y) > 3.7) return;
    if (!st.open) { if (w.x > -.6 && w.x < 5) st.drag = { ...base, kind: 'cover', r: Math.max(1, w.x + .4), angle: 0, fromRight: true }; return; }
    if (Math.abs(w.x) > 5.3) return; const tab = w.y > 3.03 && tabAt(w.x); if (w.y > 3.03 && !tab) return;
    if (tab) { st.drag = { ...base, kind: 'tab', tab }; return; }
    if (w.x > 0 && st.p < 5) { book.leaves[st.p].dir = 1; st.drag = { ...base, kind: 'leaf', i: st.p, r: Math.max(.9, w.x), angle: 0, fromRight: true }; }
    else if (w.x < 0 && st.p > 0) { book.leaves[st.p - 1].dir = -1; st.drag = { ...base, kind: 'leaf', i: st.p - 1, r: Math.max(.9, -w.x), angle: PI, fromRight: false }; }
    else if (w.x < 0) st.drag = { ...base, kind: 'cover', r: Math.max(1, -w.x + .4), angle: PI, fromRight: false };
  });
  function tabAt(x) { const s = Math.abs(x) * 100 - 15; for (let i = 0; i < 5; i++) if (Math.abs(NK.TABS[i][2] - s) < 34 && (x < 0) === (i < st.p)) return i + 1; return 0; }
  stage.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom(d / pinch); pinch = d; return; }
    const D = st.drag; if (!D) return; dirty = true; const dx = e.clientX - D.x0, dy = e.clientY - D.y0; if (Math.hypot(dx, dy) > 5) D.moved = true; const n = performance.now(); D.vx = lerp(D.vx, (e.clientX - D.lx) / Math.max(4, n - D.t), .5); D.lx = e.clientX; D.t = n;
    if (D.kind === 'fan') { st.fanC = clamp(D.c - dx / (innerHeight * .55), .3, 4.7); st.pitch = clamp(D.pitch + dy / 900, -.35, .5); }
    else if (D.kind === 'orbit') { st.yaw = clamp(D.yaw - dx / 260, -1.35, 1.35); st.pitch = clamp(D.pitch + dy / 260, -1.2, 1.2); }
    else if (D.kind === 'pan') { const k = 2 * Math.tan(book.camera.fov * PI / 360) * cam.d / cam.zoom / innerHeight; st.px = clamp(D.px + dx * k, -6, 6); st.py = clamp(D.py - dy * k, -5, 5); }
    else if (D.kind === 'scrap') { const h = pageAt(e, 60); if (h && D.moved) { if (h.page !== D.page) { D.page.scraps.splice(D.page.scraps.indexOf(D.s), 1); D.page.selected = null; print(D.page); h.page.scraps.push(D.s); D.page = h.page; select(D.s, h.page); } D.s.x = clamp(h.x + D.dx, -20, PAGE.PW + 20); D.s.y = clamp(h.y + D.dy, -20, PAGE.PH + 40); print(D.page, true); } }
    else if ((D.kind === 'leaf' || D.kind === 'cover') && D.moved) { const w = onPlane(e); D.angle = angleFor(w.x, D.r); }
  });
  function drop(e) {
    touches.delete(e.pointerId); pinch = 0; body.classList.remove('down'); const D = st.drag; st.drag = null; dirty = true; if (!D) return;
    if (D.kind === 'tab') { const i = D.tab; const to = i <= st.p ? i - 1 : i - 1 === st.p ? i : i - 1; for (const L of book.leaves) L.dir = to > st.p ? 1 : -1; go(to); return; }
    if (D.kind === 'scrap') { if (D.moved) { print(D.page); save(); } else history.pop(); return; }
    if (D.kind !== 'leaf' && D.kind !== 'cover') return;
    const v = performance.now() - D.t < 90 ? D.vx : 0; let turned = D.angle > PI / 2; if (v < -.5) turned = true; if (v > .5) turned = false; if (!D.moved && e.type !== 'pointercancel') turned = D.fromRight;
    if (D.kind === 'cover') { st.open = turned; } else st.p = turned ? D.i + 1 : D.i; select(null); say();
  }
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  addEventListener('wheel', (e) => { if (e.target.closest('#thumbs')) { $('#thumbs').scrollLeft += e.deltaY + e.deltaX; return; } if (e.target === stage) zoom(Math.exp(-e.deltaY * .0012)); }, { passive: true });
  addEventListener('keydown', (e) => { if (e.target.closest('button') && [' ', 'Enter'].includes(e.key)) return; const s = st.sel;
    if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); else if (e.key === 'Escape') { s ? select(null) : st.fan && act.fan(); say(); } else if ((e.key === 'Delete' || e.key === 'Backspace') && s) edit.remove(); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } else if (e.key === '+' || e.key === '=') zoom(1.18); else if (e.key === '-') zoom(1 / 1.18); });

  /* ---------- printing pages ---------- */
  const partner = (i) => i === 0 ? null : i === 11 ? null : book.pages[i % 2 ? i + 1 : i - 1];
  function print(pg, quick) { pg.compose(partner(pg.i)); book.refresh(pg); dirty = true; const o = partner(pg.i); if (!quick && o && o.ready) { o.compose(pg); book.refresh(o); } if (!quick && (pg.i === 0 || pg.i === 11)) backs(pg); }
  function backs(pg) { const b = pg.i ? book.endBack : book.coverBack, c = b.canvas, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(c.width, 0); g.scale(-c.width / pg.canvas.width, c.height / pg.canvas.height); for (const s of pg.scraps) if (pg.sticksOut(s)) pg.place(g, s, (x, y, w, h) => g.drawImage(NK.art(s.id), x, y, w, h)); g.restore(); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#cbbda2'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; NK.overlay(g, 'soft', .5, 'soft-light'); NK.overlay(g, 'fibre', .6, 'overlay', 1); book.refresh(b); }

  /* ---------- editing ---------- */
  let history = []; const dump = () => book.pages.map((p) => p.scraps.map((s) => ({ ...s }))); const snapshot = () => { history.push(dump()); if (history.length > 60) history.shift(); };
  const mine = {}; // the reader's own photos
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ pages: dump(), mine })); } catch (_) {} }
  function restore(d) { select(null); book.pages.forEach((p, i) => { const was = JSON.stringify(p.scraps); p.scraps = (d[i] || []).filter((s) => NK.catalogue[s.id]).map((s) => ({ ...s })); if (p.ready && was !== JSON.stringify(p.scraps)) print(p); }); }
  function undo() { const h = history.pop(); if (h) { restore(h); save(); } }
  function select(s, pg) { const old = st.selPage; if (st.sel === s && old === pg) return; st.sel = s; st.selPage = s ? pg : null; if (old) { old.selected = null; if (old.ready) print(old, true); } if (s) { pg.selected = s; print(pg, true); } $('#edit').hidden = !s; }
  const edit = {
    ccw: (s) => { s.r -= 8; }, cw: (s) => { s.r += 8; }, smaller: (s) => { s.w = Math.max(24, s.w / 1.1); }, larger: (s) => { s.w = Math.min(430, s.w * 1.1); },
    forward: (s, a) => { const i = a.indexOf(s); if (i < a.length - 1) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }, backward: (s, a) => { const i = a.indexOf(s); if (i > 0) [a[i], a[i - 1]] = [a[i - 1], a[i]]; },
    remove: () => { const pg = st.selPage, s = st.sel; if (!s) return; if (!edit.quiet) snapshot(); pg.scraps.splice(pg.scraps.indexOf(s), 1); select(null); print(pg); save(); },
  };
  $('#edit').addEventListener('click', (e) => { const k = e.target.dataset.ed; if (!k || !st.sel) return; if (k === 'remove') return edit.remove(); snapshot(); edit[k](st.sel, st.selPage.scraps); print(st.selPage); save(); });
  function put(id, h) { snapshot(); const s = { id, x: h.x, y: h.y, w: NK.catalogue[id][1], r: 0 }; h.page.scraps.push(s); select(s, h.page); print(h.page); save(); }

  /* ---------- tray ---------- */
  const CATS = [['all', 'all'], ['photos', 'photos'], ['prints', 'prints'], ['films', 'films'], ['tapes', 'tapes'], ['tickets', 'tickets & receipts'], ['envelopes', 'envelopes'], ['stickers', 'stickers'], ['fabric', 'fabric']]; let cat = 'all'; const thumbs = {}, done = new Set();
  $('#cats').innerHTML = CATS.map(([k, t]) => `<button data-cat="${k}">${t.replace('&', '&amp;')}</button>`).join('') + '<button class="add" data-x="add">+ add</button><button data-x="undo">undo</button><button data-x="reset">reset</button>';
  $('#cats').addEventListener('click', (e) => { const b = e.target; if (b.dataset.cat) { cat = b.dataset.cat; fillTray(); } else if (b.dataset.x === 'undo') undo(); else if (b.dataset.x === 'add') $('#file').click(); else if (b.dataset.x === 'reset') { snapshot(); restore(NATIVE); save(); } });
  function thumb(id) { return thumbs[id] || (thumbs[id] = (() => { const a = NK.art(id), k = 96 / Math.max(a.width, a.height); return canvas(a.width * k, a.height * k, (g, w, h) => { g.imageSmoothingQuality = 'high'; g.drawImage(NK.blurred(a, Math.max(1, .8 / k)), 0, 0, w, h); }); })()); }
  function fillTray() { document.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === cat)); const box = $('#thumbs'); box.textContent = ''; for (const id in NK.catalogue) { if (id === 'crumbs' || !done.has(id) || (cat !== 'all' && NK.catalogue[id][0] !== cat)) continue; const b = document.createElement('button'); b.dataset.id = id; b.setAttribute('aria-label', 'add ' + (mine[id] ? 'my photo' : id.replace(/^ph/, 'photo ').replace(/([A-Z])/g, ' $1').toLowerCase())); const t = thumb(id); const s = 48 / Math.max(t.width, t.height); t.style.width = t.width * s + 'px'; b.append(t); box.append(b); } }
  let fl = null;
  $('#thumbs').addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b) return; fl = { id: b.dataset.id, x0: e.clientX, y0: e.clientY, el: null, pid: e.pointerId }; });
  addEventListener('pointermove', (e) => { if (!fl || e.pointerId !== fl.pid) return; const a = NK.art(fl.id); if (!fl.el) { if (Math.hypot(e.clientX - fl.x0, e.clientY - fl.y0) < 6) return; fl.el = canvas(a.width, a.height, (g) => g.drawImage(a, 0, 0)); fl.el.id = 'float'; body.append(fl.el); } const over = pageAt(e, 20), px = innerHeight / (2 * Math.tan(book.camera.fov * PI / 360) * cam.d / cam.zoom) / 100; const w = over ? NK.catalogue[fl.id][1] * px : 48 * Math.min(1, a.width / a.height); fl.el.style.width = w + 'px'; fl.el.style.height = w * a.height / a.width + 'px'; fl.el.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; });
  function release(e) { if (!fl || e.pointerId !== fl.pid) return; const f = fl; fl = null; if (f.el) { f.el.remove(); f.dropped = true; const h = e.type === 'pointerup' && pageAt(e, 40); if (h) put(f.id, h); justDropped = performance.now(); } }
  let justDropped = 0; addEventListener('pointerup', release); addEventListener('pointercancel', release);
  $('#thumbs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && performance.now() - justDropped > 80) put(b.dataset.id, { page: rightPage(), x: 223, y: 302 }); }); // tap or Enter: middle of the right-hand page

  function addPhoto(id, src) { return new Promise((ok) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 700 / Math.max(im.width, im.height)), w = im.width * k, h = im.height * k; const c = NK.paper(w + 36, h + 36, { color: '#e2d6c0', torn: 1, crumple: .1, fibre: .35, burn: 0 }, (g) => { g.drawImage(im, 18, 18, w, h); }); NK.addArt(id, c, 220); mine[id] = src; done.add(id); ok(canvas(w, h, (g) => g.drawImage(im, 0, 0, w, h))); }; im.onerror = () => ok(null); im.src = src; }); }
  $('#file').addEventListener('change', async (e) => { for (const f of e.target.files) { const src = await new Promise((r) => { const q = new FileReader(); q.onload = () => r(q.result); q.onerror = () => r(null); q.readAsDataURL(f); }); if (!src) continue; const id = 'mine' + Date.now() + Math.random().toString(36).slice(2, 5); const c = await addPhoto(id, src); if (!c) continue; mine[id] = c.toDataURL('image/jpeg', .82); put(id, { page: rightPage(), x: 223, y: 260 }); } e.target.value = ''; cat = 'photos'; fillTray(); });

  /* ---------- start ---------- */
  const size = () => { book.resize(innerWidth, innerHeight); dirty = true; };
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  async function start() {
    const F = ["500 20px 'Cormorant Garamond'", "700 20px 'Cormorant Garamond'", "400 20px 'Crimson Text'", "600 20px 'Crimson Text'", "italic 400 20px 'Crimson Text'", '700 20px Besley', "20px 'Cedarville Cursive'"]; await Promise.all(F.map((f) => document.fonts.load(f).catch(() => 0)));
    try { book = new NK.Book(stage); } catch (err) { hint.textContent = 'this book needs WebGL, which is turned off or missing in this browser'; console.error(err); return; }
    addEventListener('resize', size); size(); say(); book.pages.forEach((p) => { p.makeBase(); p.canvas.getContext('2d').drawImage(p.base, 0, 0); book.refresh(p); });
    let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (_) {} if (saved && saved.mine) for (const id in saved.mine) await addPhoto(id, saved.mine[id]);
    restore(saved && Array.isArray(saved.pages) ? saved.pages : NATIVE);
    requestAnimationFrame(tick);
    // develop the photographs and print the pages, a little at a time, while the book is already usable
    const order = []; book.pages.forEach((p, i) => { p.scraps.forEach((s) => order.includes(s.id) || order.push(s.id)); order.push(i); }); for (const id in NK.catalogue) order.includes(id) || order.push(id);
    const bar = $('#loading'); for (let n = 0; n < order.length; n++) { const o = order[n]; while (st.drag || fl) await new Promise((r) => setTimeout(r, 60)); if (typeof o === 'number') { const p = book.pages[o]; p.scraps.forEach((s) => done.add(s.id)); print(p); } else { NK.art(o); done.add(o); } bar.textContent = `developing the photographs, ${Math.round((n + 1) / order.length * 100)}%`; await breathe(); }
    NK.studio.close(); bar.style.opacity = 0; if (st.mode === 'stick') fillTray(); NK.loaded = true;
  }
  NK.app = { st, act, next, prev, go, say, cam, get book() { return book; } };
  start();
})();
