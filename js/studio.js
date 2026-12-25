/* A tiny photo studio: every "photograph" and food sticker in the book is a small
   three.js still life, shot with a thin lens and a soft key light, then kept as a canvas. */
(() => {
  const NK = window.NK, { rng, noise, fbm, canvas, clamp, lerp, TAU } = NK;
  const T = window.THREE;
  let R = null, env = null;
  const el = () => { if (!R) {
    R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.setPixelRatio(1);
    const s = new T.Scene(); s.background = new T.Color(0x3a2c22);
    const box = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    box(0xfff1dc, 9, -5, 6, 4, 4, 4); box(0xffe2c0, 2, 7, 2, 3, 3, 6); box(0xffffff, 2.2, 0, 3, -8, 8, 3); box(0x6b4630, 1, 0, -6, 0, 14, 14);
    const p = new T.PMREMGenerator(R); env = p.fromScene(s, .03).texture; p.dispose();
  } return R; };

  function shoot({ w, h, scene, cam = [0, 0, 10], look = [0, 0, 0], fov = 25, aperture = 0, focus = null, samples = 10, key = {}, fill = .5, envI = .55, bg = null, expo = 1.05 }) {
    const r = el(); r.setSize(w, h, false); r.toneMappingExposure = expo;
    const s = new T.Scene(); s.environment = env; s.environmentIntensity = envI; if (bg !== null) s.background = new T.Color(bg);
    s.add(scene);
    const k = Object.assign({ pos: [-5, 8, 6], color: 0xfff0dc, int: 2.6, size: 1.1, span: 5 }, key);
    const L = new T.DirectionalLight(k.color, k.int); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -.0006; L.shadow.normalBias = .02;
    Object.assign(L.shadow.camera, { left: -k.span, right: k.span, top: k.span, bottom: -k.span, near: .1, far: 40 }); L.target.position.set(...look); s.add(L, L.target);
    s.add(new T.HemisphereLight(0xfff4e6, 0x6b4a32, fill));
    scene.traverse((o) => { if (o.isMesh) { if (o.castShadow === false && !o.userData.noShadow) o.castShadow = true; o.receiveShadow = true; if (o.userData.noShadow) o.castShadow = false; } });
    const C = new T.PerspectiveCamera(fov, w / h, .1, 100); const base = new T.Vector3(...cam), tgt = new T.Vector3(...look), f = new T.Vector3(...(focus || look));
    C.position.copy(base); C.lookAt(tgt); C.updateMatrixWorld();
    const right = new T.Vector3().setFromMatrixColumn(C.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(C.matrixWorld, 1), dir = tgt.clone().sub(base).normalize();
    const fd = f.clone().sub(base).dot(dir), fh = 2 * fd * Math.tan(fov * Math.PI / 360);
    const out = canvas(w, h), g = out.getContext('2d'); const n = Math.max(1, Math.round(samples * (NK.quality || 1)));
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, q = Math.sqrt((i + .5) / n), dx = Math.cos(a) * q, dy = Math.sin(a) * q;
      L.position.set(k.pos[0] + Math.cos(a * 1.7) * q * k.size, k.pos[1] + dy * k.size * .5, k.pos[2] + Math.sin(a * 1.7) * q * k.size);
      const ox = dx * aperture, oy = dy * aperture;
      C.position.copy(base).addScaledVector(right, ox).addScaledVector(up, oy);
      // shift the frustum so the focal plane stays registered; also jitter by a sub-pixel for smooth edges
      C.setViewOffset(w, h, -ox / fh * h + ((i * .618) % 1 - .5), oy / fh * h + ((i * .382) % 1 - .5), w, h);
      r.render(s, C); g.globalAlpha = 1 / (i + 1); if (i && bg === null) { // average the alpha channel properly as well
        g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.drawImage(r.domElement, 0, 0); g.globalCompositeOperation = 'source-over';
      } else g.drawImage(r.domElement, 0, 0);
    }
    s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map && m.map.dispose(); m.bumpMap && m.bumpMap.dispose(); m.dispose(); }); }); L.dispose();
    return out;
  }
  function close() { if (R) { env.dispose(); R.dispose(); R.forceContextLoss(); R = env = null; } }

  /* ---------- modelling helpers ---------- */
  const col = (h) => new T.Color(h), v3 = (x, y, z) => new T.Vector3(x, y, z);
  const mix = (a, b, t) => col(a).lerp(col(b), clamp(t));
  const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const bump = (name, rep = [2, 2]) => { const t = tex(NK.tile(name), rep); t.colorSpace = T.NoColorSpace; return t; };
  const mat = (color, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color, roughness: .6 }, o));
  const mesh = (geo, m, p, r, s) => { const o = new T.Mesh(geo, m.isMaterial ? m : mat(m)); if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); return o; };
  const group = (...a) => { const g = new T.Group(); a.flat().forEach((o) => o && g.add(o)); return g; };
  const at = (o, p, r, s) => { if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); return o; };
  /* push vertices around, then colour them: fn(p, n, i) */
  function sculpt(geo, move, paint) {
    if (move) { const p = geo.attributes.position, n = geo.attributes.normal, v = v3(), m = v3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); move(v, m, i); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); weld(geo); }
    if (paint) { const p = geo.attributes.position, n = geo.attributes.normal, v = v3(), m = v3(), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); const c = paint(v, m, i); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new T.BufferAttribute(a, 3)); }
    return geo;
  }
  /* average normals of coincident vertices so seams disappear */
  function weld(geo) { const p = geo.attributes.position, n = geo.attributes.normal, m = new Map(); const key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), e = m.get(k); if (e) { e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); } else m.set(k, [n.getX(i), n.getY(i), n.getZ(i)]); } for (let i = 0; i < p.count; i++) { const e = m.get(key(i)), l = Math.hypot(...e) || 1; n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } }
  const skin = (o) => mat(0xffffff, Object.assign({ vertexColors: true }, o));
  const lathe = (pts, m, seg = 72) => { const c = new T.SplineCurve(pts.map((p) => new T.Vector2(p[0], p[1]))); return new T.Mesh(new T.LatheGeometry(c.getPoints(pts.length * 8), seg), m); };
  const tube = (pts, r, m, seg = 40, rad = 8) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => p.isVector3 ? p : v3(...p))), seg, r, rad), m);
  /* parametric sheet: fn(u,v) -> [x,y,z] */
  function sheet(nu, nv, fn, paint) { const g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(uv.getX(i), uv.getY(i))); g.computeVertexNormals(); if (paint) { const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = paint(uv.getX(i), uv.getY(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); } return g; }
  /* many copies of one mesh; place(i, dummy) returns optional colour */
  function many(geo, m, n, place) { const I = new T.InstancedMesh(geo, m, n), d = new T.Object3D(); for (let i = 0; i < n; i++) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); const c = place(i, d); d.updateMatrix(); I.setMatrixAt(i, d.matrix); if (c) I.setColorAt(i, c.isColor ? c : col(c)); } return I; }

  NK.studio = { shoot, close, col, v3, mix, tex, bump, mat, mesh, group, at, sculpt, skin, lathe, tube, sheet, many };
})();
