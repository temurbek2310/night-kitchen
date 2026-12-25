/* Page layouts and the compositor that prints a page (paper, tab, scraps, shadows) to one canvas.
   Coordinates are "book pixels": a page is 446 x 604, measured from its top-left corner. */
(() => {
  const NK = window.NK, { canvas, overlay, blurred, tinted, TAU } = NK;
  const PW = 446, PH = 604, OUT = 50, TOP = 52, BOT = 82;       // page size, and the overhang printed around it
  const CW = PW + OUT, CH = PH + TOP + BOT;
  const K = NK.texScale = (Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1300) ? 1.7 : 2.5;
  const TABS = [['01', '#f0cf9c', 71], ['02', '#f3c65f', 149], ['03', '#d99c54', 226], ['04', '#d8473a', 304], ['05', '#efc6a4', 380]];
  const PAPER = { cream: '#ecdcb8', pink: '#e39a9d', sand: '#ead2ab', yellow: '#e8d970', ochre: '#c59f58', oat: '#eddcba' };
  // side: 1 = right-hand page, -1 = left-hand page. s: [scrap, x, y, width, rotation]
  const L = (id, x, y, w, r = 0) => [id, x - 266, y - 120, w, r], R = (id, x, y, w, r = 0) => [id, x - 742, y - 120, w, r];
  const LAYOUT = [
    { side: -1, c: 'cream', s: [L('towel', 368, 622, 232, 2), L('phScallops', 443, 275, 215, -8), L('spiceBag', 600, 262, 150, 8), L('lemonChicken', 508, 500, 336, -4.5), L('lemon', 328, 393, 102, 0), L('dateTape', 601, 599, 174, -8), L('figs', 617, 668, 140, 0)] },
    { side: 1, c: 'pink', tab: 0, s: [R('phPan', 924, 263, 276, -5), R('whiskTwine', 1140, 240, 90, 0), R('cookie', 827, 451, 112, 0), R('crumbs', 912, 474, 38, 0), R('thyme', 894, 618, 222, 1.5), R('yellowTape', 904, 548, 114, -3), R('tomato', 1041, 347, 124, 0), R('order', 1085, 515, 142, 6)] },
    { side: -1, c: 'sand', tab: 0, s: [L('phMarket', 470, 280, 336, -6), L('market', 573, 467, 216, 4), L('radish', 374, 460, 168, 0), L('gingham', 509, 626, 172, -9), L('paperBag', 371, 634, 158, -10), L('fresh', 622, 656, 112, 3)] },
    { side: 1, c: 'yellow', tab: 1, s: [R('phEggs', 919, 267, 288, -7), R('leek', 1126, 236, 106, 11), R('stripeCloth', 1053, 612, 232, 14), R('stall', 901, 437, 178, -3), R('lemonHalf', 1046, 378, 146, 0), R('basilPacket', 886, 584, 160, -12)] },
    { side: -1, c: 'ochre', tab: 1, s: [L('phPasta', 459, 280, 308, -6), L('freshPasta', 527, 488, 312, -8), L('pinkTape', 486, 379, 106, -8), L('garlic', 633, 290, 110, 0), L('spaghetti', 342, 573, 96, -11), L('rosso', 573, 651, 224, -5)] },
    { side: 1, c: 'oat', tab: 2, s: [R('phDrying', 926, 264, 306, -7), R('pastaSketch', 896, 497, 278, -7), R('cheese', 1104, 302, 156, 0), R('farfalle', 856, 643, 104, -20), R('farfalle', 968, 603, 92, 14), R('farfalle', 971, 671, 86, 18), R('basil', 1064, 430, 136, 0), R('can', 1131, 594, 166, 7)] },
    { side: -1, c: 'pink', tab: 2, s: [L('phCake', 392, 282, 214, -3), L('butterCake', 608, 282, 148, 5), L('liners', 575, 532, 220, 4), L('dotTape', 440, 596, 170, -4), L('butterPack', 420, 672, 226, -9), L('cherries', 330, 470, 98, 0)] },
    { side: 1, c: 'yellow', tab: 3, s: [R('doily', 1078, 640, 242, 0), R('phCroissants', 882, 250, 264, -5), R('piping', 1090, 294, 196, 6), R('vanilla', 822, 588, 114, -4), R('rollingPin', 872, 440, 236, -6), R('cake', 966, 566, 142, 0)] },
    { side: -1, c: 'sand', tab: 3, s: [L('phEspresso', 425, 268, 280, 5), L('film1', 632, 330, 112, 3), L('affogato', 428, 530, 262, -4), L('stripeTape', 400, 418, 150, -6), L('bianco', 414, 668, 182, 3), L('coffee', 604, 626, 158, 0)] },
    { side: 1, c: 'pink', tab: 4, s: [R('phBar', 900, 270, 268, -4), R('table9', 1082, 556, 156, 5), R('rosso', 884, 640, 206, -5), R('coffee', 846, 496, 128, 0), R('dotTape', 968, 418, 142, -5), R('pear', 1110, 238, 128, 0)] },
    { side: -1, c: 'ochre', tab: 4, s: [L('phCandle', 440, 270, 300, -4), L('film2', 480, 448, 390, 3), L('menu', 610, 268, 146, 5), L('lastOrders', 394, 594, 218, -5), L('garlic', 612, 594, 112, 8), L('yellowTape', 392, 508, 108, -3)] },
    { side: 1, c: 'cream', s: [R('phCroissants', 1050, 262, 236, 5), R('film3', 938, 424, 372, -4), R('envelope', 894, 604, 228, -6), R('fresh', 846, 236, 116, -8), R('pear', 1108, 590, 130, 4), R('gingham', 1048, 392, 150, 5)] },
  ];
  const NATIVE = LAYOUT.map((p) => p.s.map(([id, x, y, w, r]) => ({ id, x, y, w, r })));

  const shadows = {};
  function shadowOf(id) { if (shadows[id]) return shadows[id]; const a = NK.art(id), k = Math.min(1, 220 / Math.max(a.width, a.height)), pad = 24; const small = canvas(a.width * k + pad * 2, a.height * k + pad * 2, (g) => g.drawImage(a, pad, pad, a.width * k, a.height * k)); return shadows[id] = { c: blurred(tinted(small, '#2a1206'), 7), k, pad }; }

  class Page {
    constructor(i) { const d = LAYOUT[i]; this.i = i; this.side = d.side; this.color = PAPER[d.c]; this.tab = d.tab; this.scraps = []; this.canvas = canvas(CW * K, CH * K); this.base = null; this.selected = null; this.ox = this.side > 0 ? 0 : OUT; this.version = 0; this.ready = false; }
    height(s) { const a = NK.art(s.id); return s.w * a.height / a.width; }
    place(g, s, draw) { const h = this.height(s); g.save(); g.scale(K, K); g.translate(this.ox + s.x, TOP + s.y); g.rotate(s.r * Math.PI / 180); draw(-s.w / 2, -h / 2, s.w, h); g.restore(); }
    makeBase() { // blank sheet with tab, punched holes and paper texture
      this.base = canvas(CW * K, CH * K, (g, w, h) => {
        g.scale(K, K); const x = this.ox;
        if (this.tab !== undefined) { const [n, c, tx0] = TABS[this.tab], tx = this.side > 0 ? tx0 : PW - tx0, ty = 11 + (this.tab === 0 ? 0 : this.tab); g.fillStyle = c; g.beginPath(); g.moveTo(x + tx - 34, TOP + 6); g.lineTo(x + tx - 31, ty + 10); g.quadraticCurveTo(x + tx - 30, ty, x + tx - 20, ty); g.lineTo(x + tx + 20, ty); g.quadraticCurveTo(x + tx + 30, ty, x + tx + 31, ty + 10); g.lineTo(x + tx + 34, TOP + 6); g.fill(); g.fillStyle = 'rgba(58,30,18,.9)'; g.font = "600 19px 'Crimson Text', serif"; g.textAlign = 'center'; g.fillText(n, x + tx, ty + 23); }
        g.fillStyle = this.color; g.beginPath(); g.roundRect(x, TOP, PW, PH, this.side > 0 ? [1, 5, 5, 1] : [5, 1, 1, 5]); g.fill();
        g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(this.side > 0 ? x : x + PW, 0, this.side > 0 ? x + 46 : x + PW - 46, 0); q.addColorStop(0, 'rgba(70,35,10,.30)'); q.addColorStop(1, 'rgba(70,35,10,0)'); g.fillStyle = q; g.fillRect(0, TOP, CW, PH);
        overlay(g, 'fibre', .62, 'overlay', K / 2.5); overlay(g, 'soft', .22, 'soft-light'); overlay(g, 'mottle', .1, 'overlay');
        g.globalCompositeOperation = 'source-over'; for (const y of [86, 151, 216, 372, 437, 502]) { const hx = this.side > 0 ? x + 20 : x + PW - 20; g.fillStyle = 'rgba(30,12,6,.9)'; g.beginPath(); g.arc(hx, TOP + y, 4.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,240,215,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, TOP + y + .8, 5, .3, 2.8); g.stroke(); }
      });
    }
    compose(other) {
      if (!this.base) this.makeBase();
      const g = this.canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (other) { g.save(); g.translate(this.canvas.width, 0); g.scale(-1, 1); for (const s of other.scraps) if (other.sticksOut(s)) other.place(g, s, (x, y, w, h) => g.drawImage(NK.art(s.id), x, y, w, h)); g.restore(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#cfc2a8'; g.fillRect(0, 0, this.canvas.width, this.canvas.height); g.globalAlpha = .5; g.fillStyle = g.createPattern(NK.tile('fibre'), 'repeat'); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.drawImage(this.base, 0, 0);
      for (const s of this.scraps) { const a = NK.art(s.id), sh = shadowOf(s.id), f = s.w / a.width;
        g.globalCompositeOperation = 'source-atop'; const an = s.r * Math.PI / 180, lift = 3 + s.w * .012; g.save(); g.scale(K, K); g.translate(this.ox + s.x + lift * .55, TOP + s.y + lift); g.rotate(an); const q = f / sh.k; g.globalAlpha = .48; g.drawImage(sh.c, -sh.c.width * q / 2, -sh.c.height * q / 2, sh.c.width * q, sh.c.height * q); g.restore(); g.globalCompositeOperation = 'source-over';
        this.place(g, s, (x, y, w, h) => g.drawImage(a, x, y, w, h)); }
      if (this.selected) this.place(g, this.selected, (x, y, w, h) => { g.strokeStyle = '#b3261c'; g.lineWidth = 1.2; g.strokeRect(x - 3, y - 3, w + 6, h + 6); });
      this.version++; this.ready = true;
    }
    sticksOut(s) { const h = this.height(s), a = s.r * Math.PI / 180, hw = (Math.abs(Math.cos(a)) * s.w + Math.abs(Math.sin(a)) * h) / 2, hh = (Math.abs(Math.sin(a)) * s.w + Math.abs(Math.cos(a)) * h) / 2; return s.x - hw < 0 || s.x + hw > PW || s.y - hh < 0 || s.y + hh > PH; }
    /* topmost scrap whose ink is under a page point */
    hit(px, py) { for (let i = this.scraps.length - 1; i >= 0; i--) { const s = this.scraps[i], a = NK.art(s.id), h = this.height(s), an = -s.r * Math.PI / 180, dx = px - s.x, dy = py - s.y; const x = Math.cos(an) * dx - Math.sin(an) * dy, y = Math.sin(an) * dx + Math.cos(an) * dy; if (Math.abs(x) > s.w / 2 || Math.abs(y) > h / 2) continue; const d = a.getContext('2d', { willReadFrequently: true }).getImageData(Math.min(a.width - 1, (x / s.w + .5) * a.width) | 0, Math.min(a.height - 1, (y / h + .5) * a.height) | 0, 1, 1).data; if (d[3] > 40) return s; } return null; }
  }
  Object.assign(NK, { Page, LAYOUT, NATIVE, PAGE: { PW, PH, OUT, TOP, BOT, CW, CH }, TABS });
})();
