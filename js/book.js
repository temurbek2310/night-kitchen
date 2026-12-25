/* The binder itself: covers, rings, hardware, bending leaves, light and camera.
   1 world unit = 100 book pixels; the spine is x = 0, y = 0 is the middle, z points at the reader. */
(() => {
  const NK = window.NK, { rng, noise, fbm, canvas, pixels, clamp, lerp, smooth, TAU, PAGE } = NK, T = window.THREE;
  const W = PAGE.CW / 100, H = PAGE.CH / 100, S0 = .15, TOPY = 3.03 + PAGE.TOP / 100, SEG = 44, PI = Math.PI;
  const COVER = { w: 5.22, h: 6.25, d: .09, r: .17, shift: .41 }, CLOSED_Z = .35;
  NK.BOOK = { W, H, S0, TOPY };

  const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  /* ---------- leather ---------- */
  function leather(outside, seed) {
    const w = 783, h = 938, r = .17 * 150, R = rng(seed); // 150 px per unit
    const edge = (x, y) => { const dx = Math.max(r - x, x - (w - r), 0), dy = Math.max(r - y, y - (h - r), 0); return dx && dy ? r - Math.hypot(dx, dy) : Math.min(x, y, w - x, h - y); };
    const bumpD = new Uint8ClampedArray(w * h);
    const C = pixels(w, h, (x, y) => {
      const d = edge(x, y), n = fbm(x * .006, y * .006, seed, 3), f = noise(x * .35, y * .35, seed), gr = noise(x * .8, y * .8, 2);
      let c = [133 + n * 16 + f * 4, 71 + n * 11 + f * 3, 47 + n * 7 + f * 2]; let b = 128 + f * 16 + gr * 16 + n * 20;
      const wear = noise(x * .05, y * .05, seed + 3) * 5 + noise(x * .22, y * .22, seed + 5) * 4 + noise(x * .011, y * .011, seed + 9) * 6; const cx = Math.min(x, w - x), cy = Math.min(y, h - y), rub = 2.6 + wear + 9 * Math.exp(-(cx + cy) / 45);
      const dark = clamp((12 + wear * .7 - d) / 9); c = c.map((v, i) => lerp(v, [66, 31, 20][i], dark * .7));
      if (d < rub) { const k = clamp((rub - d) / 1.5); const p = [222 + f * 18, 166 + f * 20, 108 + f * 22]; c = c.map((v, i) => lerp(v, p[i], k)); b -= 26 * k; }
      if (d < 2.6) c = c.map((v, i) => lerp(v, [70, 32, 20][i], .75));
      if (outside) for (const [cx, cw] of [[62, 3], [86, 2.2], [106, 2.6]]) { const e = Math.abs(x - cx - noise(y * .01, cx) * 2) / cw; if (e < 3 && d > 14) { const k = Math.exp(-e * e); c = c.map((v) => v * (1 - k * .38)); b -= k * 60; } }
      bumpD[y * w + x] = b; return c;
    });
    const g = C.getContext('2d'); g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = R.range(1, 20); g.strokeStyle = R() < .4 ? 'rgba(215,150,95,.28)' : 'rgba(30,10,5,.25)'; g.lineWidth = R.range(.6, 1.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const B = pixels(w, h, (x, y) => { const v = bumpD[y * w + x]; return [v, v, v]; }); return [C, B];
  }
  function roundedShape(x0, y0, w, h, r) { const s = new T.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.absarc(x0 + w - r, y0 + r, r, -PI / 2, 0); s.lineTo(x0 + w, y0 + h - r); s.absarc(x0 + w - r, y0 + h - r, r, 0, PI / 2); s.lineTo(x0 + r, y0 + h); s.absarc(x0 + r, y0 + h - r, r, PI / 2, PI); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, PI, PI * 1.5); return s; }
  function board(w, h, d, r) { const b = .02, g = new T.ExtrudeGeometry(roundedShape(b, -h / 2 + b, w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, b); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, clamp(p.getX(i) / w, .002, .998), clamp(p.getY(i) / h + .5, .002, .998)); return g; }

  class Book {
    constructor(el) {
      const r = this.renderer = new T.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0x2f1911);
      const s = this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(36.2, 1, 1, 60); const plain = this.env(3.2), glossy = this.env(19); // metal and leather get their own reflections; paper gets none
      const key = this.key = new T.DirectionalLight(0xfff4e6, PI * .62); key.position.set(-4.2, 6.4, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0012; key.shadow.normalBias = .012; Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -6.5, near: 1, far: 30 }); s.add(key, key.target);
      s.add(new T.HemisphereLight(0xfff6ec, 0xf0d2bd, PI * .615));
      const wall = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShadowMaterial({ color: 0x080200, opacity: .55 })); wall.position.z = -.75; wall.receiveShadow = true; s.add(wall);
      this.root = new T.Group(); s.add(this.root);
      this.maxAniso = r.capabilities.getMaxAnisotropy();
      this.metal = new T.MeshStandardMaterial({ color: 0xb9aea2, metalness: 1, roughness: .27, envMapIntensity: 1.35 }); this.darkMetal = new T.MeshStandardMaterial({ color: 0x857a70, metalness: 1, roughness: .38, envMapIntensity: 1.2 });
      this.coverAngle = 0; this.cover = new T.Group(); this.root.add(this.cover); this.buildCovers(); this.buildSpine(); this.buildLeaves(); this.setCover(0);
      this.root.traverse((o) => { const m = o.material; if (m && m.isMeshStandardMaterial && m.envMapIntensity > 0) m.envMap = m.isMeshPhysicalMaterial && m.bumpMap ? glossy : plain; });
    }
    env(sheen) { const s = new T.Scene(); s.background = new T.Color(0x4a3a30); const box = (c, i, p, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; box(0xfff2e0, sheen, [2.75, 3.15, 12], 3.2, 1.3); box(0xffeedd, 7, [-6, 4, 4], 3, 5); box(0xffe0c4, 3, [7, 0, 3], 2, 7); box(0xffffff, 1.6, [0, 8, 1], 8, 3); box(0x7a5a46, 1, [0, -7, 2], 12, 6); const p = new T.PMREMGenerator(this.renderer); const t = p.fromScene(s, .008).texture; p.dispose(); return t; }
    shade(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }

    buildCovers() {
      const mk = (outside, seed) => { const [c, b] = leather(outside, seed); return new T.MeshPhysicalMaterial({ map: tex(c), bumpMap: tex(b, false), bumpScale: 1.1, roughness: .55, clearcoat: .55, clearcoatRoughness: .13, envMapIntensity: .8 }); };
      const out = mk(true, 3), inn = mk(false, 8); this.leather = out;
      const { w, h, d, r } = COVER;
      const back = this.shade(new T.Mesh(board(4.81, h, d, r), inn)); back.position.set(0, -.02, -d); this.root.add(back);
      const front = this.shade(new T.Mesh(board(w, h, d, r), out)); this.cover.add(front); front.position.y = -.02;
      this.decorate(d);
    }
    decorate(z) { // everything riveted to the outside of the cover. X,Y are pixels in the reference frame
      const g = this.cover, X = (p) => (p - 457) / 541 * COVER.w, Y = (p) => (422 - p) / 102.5, M = this.metal, D = this.darkMetal;
      const add = (geo, m, x, y, zz, rot) => { const o = this.shade(new T.Mesh(geo, m)); o.position.set(x, y, zz); rot && o.rotation.set(...rot); g.add(o); return o; };
      const dome = (R) => { const q = new T.SphereGeometry(R, 24, 12, 0, TAU, 0, PI / 2); q.rotateX(PI / 2); q.scale(1, 1, .7); return q; };
      const screw = (x, y, zz, R = .05) => { add(new T.CylinderGeometry(R, R, .012, 20), M, x, y, zz, [PI / 2, 0, 0]); for (const a of [.4, .4 + PI / 2]) add(new T.BoxGeometry(R * 1.3, R * .26, .014), new T.MeshBasicMaterial({ color: 0x1c1411 }), x, y, zz + .001, [0, 0, a]).castShadow = false; };
      for (const [x, y] of [[506, 130], [965, 130], [506, 713], [965, 710]]) add(dome(.1), M, X(x), Y(y), z);
      // hinges
      for (const [cy, m] of [[212.5, M], [629, D]]) { const pl = new T.ExtrudeGeometry(roundedShape(-.125, -.34, .25, .68, .04), { depth: .025, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }); add(pl, m, X(463), Y(cy), z); for (let i = 0; i < 3; i++) { add(new T.CylinderGeometry(.055, .055, .215, 18), m, X(445), Y(cy) + (i - 1) * .23, z - .01); } add(new T.BoxGeometry(.05, .66, .02), m, X(452), Y(cy), z + .01); screw(X(463), Y(cy) + .21, z + .036); screw(X(463), Y(cy) - .21, z + .036); }
      // grommets with split rings
      const brass = new T.MeshStandardMaterial({ color: 0xcfa66e, roughness: .6, metalness: .25 }), hole = new T.MeshBasicMaterial({ color: 0x120805 });
      for (const y of [227, 417, 570]) { for (const x of [477, 529]) { add(new T.TorusGeometry(.115, .022, 10, 30), brass, X(x), Y(y), z + .004); add(new T.CircleGeometry(.105, 26), hole, X(x), Y(y), z + .003).castShadow = false; } const c = new T.CatmullRomCurve3([[480, -.02], [482, .06], [492, .1], [503, .108], [514, .1], [524, .06], [526, -.02]].map(([x, q]) => new T.Vector3(X(x), Y(y), z + q))); add(new T.TubeGeometry(c, 30, .036, 12), M, 0, 0, 0); }
      // name plate
      const pw = 540, ph = 168, plate = NK.paper(pw, ph, { color: '#ecc48f', torn: 5, r: 14, crumple: .3, fibre: .35, mottle: .2, seed: 41, burn: .05, edge: 'rgba(90,40,15,.7)' }, (q) => { q.font = '700 70px Besley, serif'; q.textAlign = 'center'; q.fillStyle = '#3a1f16'; q.save(); q.translate(pw / 2, 108); q.scale(.66, 1); q.fillText('NIGHT KITCHEN', 0, 0); q.restore(); const R = rng(6); for (let i = 0; i < 60; i++) { const s = R() * 4 | 0, t = R(), e = R() * 7; q.fillStyle = 'rgba(70,30,20,.75)'; q.beginPath(); q.ellipse(s < 2 ? t * pw : s === 2 ? e : pw - e, s < 2 ? (s ? ph - e : e) : t * ph, R.range(2, 12), R.range(1, 4), s < 2 ? 0 : PI / 2, 0, TAU); q.fill(); } });
      add(new T.PlaneGeometry(2.08, .65), new T.MeshStandardMaterial({ map: tex(plate), alphaTest: .5, roughness: .6, envMapIntensity: .4 }), X(634), Y(654), z + .02); add(new T.BoxGeometry(2, .58, .018), new T.MeshStandardMaterial({ color: 0x8a5a34 }), X(634), Y(654), z + .009);
      for (const [x, y] of [[535, 632], [731, 632], [535, 678], [731, 678]]) add(dome(.07), M, X(x), Y(y), z + .02);
      // clasp
      add(new T.ExtrudeGeometry(roundedShape(-.155, -.44, .31, .88, .154), { depth: .03, bevelSize: .01, bevelThickness: .01, bevelSegments: 2 }), D, X(965), Y(414), z); screw(X(965), Y(384), z + .042); screw(X(965), Y(445), z + .042); add(new T.CylinderGeometry(.045, .045, .3, 16), M, X(965), Y(413), z + .07, [0, 0, PI / 2]);
      // baker's twine
      const strip = canvas(64, 64, (q) => { q.fillStyle = '#efe2cc'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#c42c22'; for (const o of [-64, 0, 64]) { q.beginPath(); q.moveTo(o, 0); q.lineTo(o + 30, 0); q.lineTo(o + 94, 64); q.lineTo(o + 64, 64); q.fill(); } });
      const rope = (pts, rad = .042) => { const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), L = c.getLength(), t = tex(strip); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(L / .14, 1); add(new T.TubeGeometry(c, Math.max(20, L * 24 | 0), rad, 10), new T.MeshStandardMaterial({ map: t, roughness: .85, envMapIntensity: .3 }), 0, 0, 0); };
      rope([[X(530), Y(228), z - .02], [X(534), Y(226), z + .09], [X(545), Y(232), z + .07], [X(740), Y(319), z + .05], [X(938), Y(406), z + .07], [X(950), Y(411), z + .09]]); rope([[X(530), Y(224), z], [X(538), Y(232), z + .1], [X(541), Y(248), z + .07], [X(537), Y(256), z + .03]], .036);
      for (const y of [404, 423]) rope([[X(938), Y(y), z + .0], [X(944), Y(y), z + .1], [X(965), Y(y), z + .12], [X(988), Y(y - 1), z + .1], [COVER.w + .04, Y(y - 1), z - .03], [COVER.w - .02, Y(y - 1), -.03]]);
      // whisk charm
      const w = NK.food.whisk(); w.traverse((o) => { if (o.isMesh) { o.material = M; this.shade(o); } }); w.scale.set(.275, .275, .12); w.position.set(X(540), Y(332), z + .1); g.add(w);
    }
    buildSpine() {
      const plate = this.shade(new T.Mesh(new T.BoxGeometry(.32, 6.1, .02), this.leather)); plate.position.set(0, 0, .005); this.root.add(plate);
      const rod = this.shade(new T.Mesh(new T.CylinderGeometry(.095, .095, 6.0, 28), this.metal)); rod.position.z = .06; this.root.add(rod); for (const y of [-3.03, 3.03]) { const c = this.shade(new T.Mesh(new T.CylinderGeometry(.125, .125, .09, 28), this.metal)); c.position.set(0, y, .06); this.root.add(c); }
      const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; pts.push(new T.Vector3(-Math.cos(a) * .355, 0, .02 + Math.pow(Math.sin(a), .6) * .22)); } const ring = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, .034, 12); for (const p of [206, 271, 336, 492, 557, 622]) { const m = this.shade(new T.Mesh(ring, this.metal)); m.position.y = (422 - p) / 100; this.root.add(m); }
    }
    sheet(front, back) { // one bending sheet, printed on both sides
      const g = new T.PlaneGeometry(1, 1, SEG, 4), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, S0 + uv.getX(i) * W, TOPY - H + uv.getY(i) * H, 0);
      p.setUsage(T.DynamicDrawUsage); g.boundingSphere = new T.Sphere(new T.Vector3(), 12);
      const g2 = new T.BufferGeometry(); g2.setIndex(g.index); g2.setAttribute('position', p); g2.setAttribute('normal', g.attributes.normal); g2.boundingSphere = g.boundingSphere; const fl = uv.clone(); for (let i = 0; i < fl.count; i++) fl.setX(i, 1 - fl.getX(i)); g2.setAttribute('uv', fl); // the back is printed mirrored
      const mk = (pg, side) => { const t = tex(pg.canvas); t.anisotropy = Math.min(8, this.maxAniso); pg.texture = t; const m = new T.Mesh(side === T.BackSide ? g2 : g, new T.MeshStandardMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, side, shadowSide: T.DoubleSide, roughness: .92, envMapIntensity: 0 })); m.receiveShadow = true; m.castShadow = side === T.FrontSide; m.frustumCulled = false; m.userData.page = pg; return m; };
      const o = new T.Group(); o.add(mk(front, T.FrontSide), mk(back, T.BackSide)); o.geo = g; return o;
    }
    buildLeaves() {
      this.pages = NK.LAYOUT.map((_, i) => new NK.Page(i)); const blank = (side) => { const c = canvas(4, 4); return { canvas: canvas(PAGE.CW, PAGE.CH), scraps: [], blank: true, side }; };
      this.coverBack = blank(1); this.endBack = blank(-1);
      const cp = this.coverSheet = this.sheet(this.coverBack, this.pages[0]); cp.position.set(COVER.shift, 0, -.012); this.cover.add(cp);
      const ep = this.endSheet = this.sheet(this.pages[11], this.endBack); ep.position.z = .012; this.root.add(ep);
      this.leaves = []; for (let i = 0; i < 5; i++) { const o = this.sheet(this.pages[1 + i * 2], this.pages[2 + i * 2]); this.root.add(o); this.leaves.push({ o, i, a: 0, v: 0, bend: 0, last: null }); }
      this.buildClip();
    }
    buildClip() { // binder clip on the inside of the cover; kept thin so pages can lie over it
      const g = new T.Group(); const grad = canvas(256, 64, (q) => { const l = q.createLinearGradient(0, 0, 0, 64); [[0, '#d8cfc4'], [.1, '#7b6f65'], [.3, '#9d9187'], [.5, '#efe8de'], [.62, '#a2968b'], [.86, '#5b5049'], [.93, '#cfc6bb'], [1, '#6a5e55']].forEach((c) => l.addColorStop(...c)); q.fillStyle = l; q.fillRect(0, 0, 256, 64); const R = rng(2); for (let i = 0; i < 120; i++) { q.fillStyle = `rgba(${R() < .5 ? 255 : 30},${R() < .5 ? 240 : 25},${R() < .5 ? 225 : 20},.06)`; q.fillRect(0, R() * 64, 256, 1); } });
      const body = this.shade(new T.Mesh(new T.PlaneGeometry(1.18, .48), new T.MeshStandardMaterial({ map: tex(grad), roughness: .5, metalness: .2, envMapIntensity: .5, side: T.DoubleSide }))); body.position.set(0, 2.66, 0); g.add(body);
      const s = new T.Shape(); s.moveTo(-.2, 2.84); s.quadraticCurveTo(-.09, 3.0, -.13, 3.13); s.absarc(0, 3.28, .205, PI * 1.25, -PI * .25, true); s.quadraticCurveTo(.09, 3.0, .2, 2.84); s.closePath(); const h = new T.Path(); h.absarc(0, 3.29, .11, 0, TAU, true); s.holes.push(h); const lp = this.shade(new T.Mesh(new T.ExtrudeGeometry(s, { depth: .012, bevelSize: .012, bevelThickness: .004, bevelSegments: 2, curveSegments: 24 }), this.metal)); lp.position.z = -.012; g.add(lp);
      g.rotation.y = PI; g.position.set(COVER.shift + 2.48, 0, -.026); this.cover.add(g);
    }

    /* ---------- pose ---------- */
    setCover(a) { this.coverAngle = a; const t = a / PI, e = smooth(0, 1, t); this.cover.rotation.y = -a; this.cover.position.set(lerp(-COVER.shift, COVER.shift, t), 0, lerp(CLOSED_Z, -.012, e)); this.root.position.x = lerp(-2.2, 0, e); }
    poseLeaf(L) {
      const { a, bend, i } = L, key = a.toFixed(4) + bend.toFixed(3); if (key === L.last) return; L.last = key;
      const p = L.o.geo.attributes.position, n = L.o.geo.attributes.normal, nx = SEG + 1, t = a / PI, z0 = lerp((5 - i) * .022 + .014, (i + 1) * .022 + .014, t);
      let x = Math.cos(a) * 0, z = z0, ds = (W + S0) / 60; const px = new Float32Array(61), pz = new Float32Array(61), th = new Float32Array(61);
      for (let k = 0; k <= 60; k++) { th[k] = clamp(a + bend * (k / 60 - .35), 0, PI); if (k) { const m = (th[k] + th[k - 1]) / 2; x += Math.cos(m) * ds; z += Math.sin(m) * ds; } px[k] = x; pz[k] = z; }
      for (let j = 0; j < nx; j++) { const s = (S0 + j / SEG * W) / (W + S0) * 60, k = Math.min(59, s | 0), f = s - k; const X = lerp(px[k], px[k + 1], f), Z = lerp(pz[k], pz[k + 1], f), q = lerp(th[k], th[k + 1], f); for (let r = 0; r < 5; r++) { const id = r * nx + j; p.setX(id, X); p.setZ(id, Z); n.setXYZ(id, -Math.sin(q), 0, Math.cos(q)); } }
      p.needsUpdate = n.needsUpdate = true;
    }
    refresh(pg) { if (pg.texture) pg.texture.needsUpdate = true; }
    resize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    render() { this.renderer.render(this.scene, this.camera); }
  }
  NK.Book = Book;
})();
