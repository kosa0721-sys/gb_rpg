// ===== ドット絵（すべてコードで生成） =====
'use strict';
const PAL = ['#9bbc0f', '#8bac0f', '#306230', '#0f380f']; // 0:いちばん明るい → 3:いちばん暗い
const PAL_RGB = PAL.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const SPR = {};

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// --- ラスター（ピクセル単位で描いて、最後に自動でふちどり） ---
class Raster {
  constructor(w, h) { this.w = w; this.h = h; this.g = new Int8Array(w * h).fill(-1); }
  px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = c; return this; }
  get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.g[y * this.w + x] : -1; }
  ell(cx, cy, rx, ry, c, clip) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && (!clip || clip(x, y))) this.px(x, y, c);
    }
    return this;
  }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  poly(pts, c) {
    let minY = 1e9, maxY = -1e9; pts.forEach(p => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.px(x, y, c);
    }
    return this;
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); this.rect(x - (t >> 1), y - (t >> 1), t, t, c); }
    return this;
  }
  outline(c = 3) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) !== -1) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = this.get(x + dx, y + dy); return v !== -1 && v !== c; })) add.push([x, y]);
    }
    add.forEach(([x, y]) => this.px(x, y, c));
    return this;
  }
  mirror() { // 左半分を右へコピー
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) this.g[y * this.w + (this.w - 1 - x)] = this.g[y * this.w + x];
    return this;
  }
  canvas() {
    const cv = mkCanvas(this.w, this.h), cx = cv.getContext('2d'), im = cx.createImageData(this.w, this.h);
    for (let i = 0; i < this.g.length; i++) { const v = this.g[i]; if (v < 0) continue; const [r, g, b] = PAL_RGB[v]; im.data.set([r, g, b, 255], i * 4); }
    cx.putImageData(im, 0, 0); return cv;
  }
}

// --- 文字列ドット絵: '0'-'3' = 色, それ以外 = 透明 ---
function art(rows, flip) {
  const r = new Raster(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch >= '0' && ch <= '3') r.px(flip ? r.w - 1 - x : x, y, +ch); }));
  return r;
}
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ================= タイル =================
function tile(fn) { const r = new Raster(16, 16); fn(r); return r.canvas(); }
function grassBase(r, seed = 1, dense = 1) {
  r.rect(0, 0, 16, 16, 0); const rnd = seeded(seed);
  for (let i = 0; i < 3 * dense; i++) { const x = 1 + Math.floor(rnd() * 13), y = 2 + Math.floor(rnd() * 12); r.px(x, y, 1); r.px(x + 2, y, 1); r.px(x + 1, y + 1, 1); }
}
function treeShape(r, cx, cy, s) {
  r.ell(cx, cy, s, s * 0.9, 2); r.ell(cx - s * 0.3, cy - s * 0.35, s * 0.45, s * 0.35, 1);
  r.rect(cx - 1, cy + s * 0.8 - 1, 2, 3, 3);
}
function buildTiles() {
  SPR.grass = tile(r => grassBase(r, 3));
  SPR.grass2 = tile(r => { grassBase(r, 9); [[4, 5], [11, 10]].forEach(([x, y]) => { r.px(x, y, 2); r.px(x - 1, y + 1, 2); r.px(x + 1, y + 1, 2); r.px(x, y + 2, 2); r.px(x, y + 1, 0); }); });
  SPR.flower = tile(r => { grassBase(r, 5); [[3, 3], [11, 4], [6, 10], [13, 12]].forEach(([x, y]) => { r.px(x, y, 3); r.px(x - 1, y + 1, 2); r.px(x + 1, y + 1, 2); r.px(x, y + 2, 2); r.px(x, y + 1, 0); }); });
  SPR.forest = tile(r => {
    grassBase(r, 7);
    const t = new Raster(16, 16); treeShape(t, 5, 5, 4.2); treeShape(t, 11, 10, 4.2); t.outline(3);
    for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.tree = tile(r => {
    grassBase(r, 11);
    const t = new Raster(16, 16); t.ell(8, 7, 7, 6.5, 2); t.ell(5.5, 4.5, 3, 2.2, 1); t.ell(10, 9, 2, 1.5, 1); t.rect(7, 13, 2, 3, 3); t.outline(3);
    for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.mountain = tile(r => {
    r.rect(0, 0, 16, 16, 0);
    const t = new Raster(16, 16);
    t.poly([[8, 1], [15.5, 15], [0.5, 15]], 2); t.poly([[8, 1], [8, 15], [0.5, 15]], 1);
    t.poly([[8, 1], [10.5, 6], [8, 5], [6, 6.5]], 0);
    t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
    r.line(0, 15, 15, 15, 3);
  });
  const waterF = ph => tile(r => {
    r.rect(0, 0, 16, 16, 1);
    for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x++) { const yy = y + Math.round(Math.sin((x + ph * 4) / 16 * Math.PI * 2)); if ((x + ph * 2) % 8 < 4) r.px(x, yy, 0); }
    for (let x = 0; x < 16; x += 7) r.px((x + 3 + ph) % 16, 7, 2);
  });
  SPR.water = waterF(0); SPR.water2 = waterF(1);
  SPR.bridge = tile(r => {
    r.rect(0, 0, 16, 16, 1); r.rect(2, 0, 12, 16, 0);
    for (let y = 0; y < 16; y += 4) r.line(2, y, 13, y, 2);
    r.rect(1, 0, 1, 16, 3); r.rect(14, 0, 1, 16, 3);
  });
  SPR.path = tile(r => { r.rect(0, 0, 16, 16, 1); const rnd = seeded(4); for (let i = 0; i < 6; i++) r.px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 0); for (let i = 0; i < 3; i++) r.px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 2); });
  SPR.village = tile(r => {
    grassBase(r, 2);
    const t = new Raster(16, 16);
    t.poly([[4, 2], [8, 6], [0, 6]], 2); t.rect(1, 6, 6, 5, 0); t.rect(3, 8, 2, 3, 3);
    t.poly([[11.5, 6], [16, 10], [7, 10]], 2); t.rect(8, 10, 7, 5, 0); t.rect(10.5, 12, 2, 3, 3);
    t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.caveIcon = tile(r => {
    r.rect(0, 0, 16, 16, 0);
    const t = new Raster(16, 16); t.poly([[8, 0], [16, 16], [0, 16]], 2); t.poly([[8, 0], [8, 16], [0, 16]], 1); t.ell(8, 14, 4, 5, 3); t.outline(3);
    for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.shrineIcon = tile(r => {
    grassBase(r, 6);
    const t = new Raster(16, 16); t.poly([[8, 1], [15, 6], [1, 6]], 2); t.rect(3, 6, 10, 2, 1); t.rect(4, 8, 2, 7, 0); t.rect(10, 8, 2, 7, 0); t.rect(7, 9, 2, 6, 3); t.rect(2, 14, 12, 2, 1); t.outline(3);
    for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.wall = tile(r => {
    r.rect(0, 0, 16, 16, 2);
    for (let y = 0; y < 16; y += 4) { r.line(0, y + 3, 15, y + 3, 3); const off = (y / 4) % 2 ? 0 : 4; for (let x = off; x < 16; x += 8) r.line(x, y, x, y + 2, 3); r.line(0, y, 15, y, 1); }
  });
  SPR.floor = tile(r => { r.rect(0, 0, 16, 16, 0); for (let y = 3; y < 16; y += 4) r.line(0, y, 15, y, 1); r.px(5, 1, 1); r.px(12, 5, 1); r.px(3, 9, 1); r.px(10, 13, 1); });
  SPR.door = tile(r => { r.rect(0, 0, 16, 16, 3); r.rect(2, 2, 12, 14, 1); r.rect(3, 3, 10, 13, 0); for (let y = 6; y < 16; y += 4) r.line(3, y, 12, y, 1); });
  SPR.counter = tile(r => { r.rect(0, 0, 16, 16, 0); r.rect(0, 3, 16, 5, 1); r.rect(0, 8, 16, 8, 2); r.line(0, 3, 15, 3, 3); r.line(0, 8, 15, 8, 3); r.line(0, 15, 15, 15, 3); r.line(4, 9, 4, 14, 3); r.line(11, 9, 11, 14, 3); });
  SPR.bed = tile(r => { r.rect(0, 0, 16, 16, 0); r.rect(2, 1, 12, 14, 3); r.rect(3, 2, 10, 4, 0); r.rect(3, 6, 10, 8, 1); r.line(3, 6, 12, 6, 2); });
  SPR.shelf = tile(r => { r.rect(0, 0, 16, 16, 2); r.rect(1, 1, 14, 6, 3); r.rect(1, 9, 14, 6, 3); r.rect(2, 3, 3, 4, 0); r.rect(6, 2, 2, 5, 1); r.rect(10, 4, 4, 3, 0); r.rect(2, 11, 4, 4, 1); r.rect(8, 10, 2, 5, 0); r.rect(11, 12, 3, 3, 1); });
  SPR.well = tile(r => { grassBase(r, 8); const t = new Raster(16, 16); t.ell(8, 9, 7, 6, 1); t.ell(8, 8.5, 4.5, 3.5, 3); t.rect(2, 1, 1, 6, 2); t.rect(13, 1, 1, 6, 2); t.rect(2, 1, 12, 1, 2); t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i]; });
  SPR.sign = tile(r => { grassBase(r, 12); const t = new Raster(16, 16); t.rect(2, 3, 12, 7, 1); t.line(4, 5, 11, 5, 2); t.line(4, 7, 9, 7, 2); t.rect(7, 10, 2, 5, 2); t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i]; });
  SPR.rock = tile(r => { r.rect(0, 0, 16, 16, 2); r.line(0, 15, 15, 15, 3); r.line(15, 0, 15, 15, 3); r.line(0, 7, 15, 7, 3); r.line(7, 0, 7, 7, 3); r.line(3, 8, 3, 15, 3); r.line(11, 8, 11, 15, 3);
    r.line(0, 0, 6, 0, 1); r.line(8, 0, 14, 0, 1); r.line(0, 8, 2, 8, 1); r.line(4, 8, 10, 8, 1); r.line(12, 8, 14, 8, 1); r.px(2, 3, 3); r.px(11, 4, 3); r.px(7, 12, 3); });
  SPR.cfloor = tile(r => { r.rect(0, 0, 16, 16, 1); const rnd = seeded(31); for (let i = 0; i < 5; i++) r.px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 2); r.px(4, 4, 0); r.px(12, 11, 0); });
  SPR.stairsDown = tile(r => { r.rect(0, 0, 16, 16, 3); for (let i = 0; i < 4; i++) { r.rect(1 + i, 1 + i * 3, 14 - i * 2, 2, i < 2 ? 1 : 2); } });
  SPR.stairsUp = tile(r => { r.rect(0, 0, 16, 16, 1); for (let i = 0; i < 4; i++) { r.rect(4 - i, 2 + i * 3, 8 + i * 2, 2, 0); r.line(4 - i, 4 + i * 3, 11 + i, 4 + i * 3, 3); } });
  const chest = open => tile(r => {
    r.rect(0, 0, 16, 16, 1);
    const t = new Raster(16, 16);
    if (!open) { t.rect(2, 5, 12, 9, 2); t.rect(2, 4, 12, 4, 1); t.line(2, 8, 13, 8, 3); t.rect(7, 7, 2, 3, 0); }
    else { t.rect(2, 7, 12, 7, 2); t.rect(3, 8, 10, 2, 3); t.rect(2, 2, 12, 4, 1); }
    t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i];
  });
  SPR.chest = chest(false); SPR.chestOpen = chest(true);
  SPR.spring = tile(r => { r.rect(0, 0, 16, 16, 1); const t = new Raster(16, 16); t.ell(8, 8, 7, 6, 0); t.ell(8, 8, 4.5, 3.5, 1); t.px(6, 6, 0); t.px(10, 9, 0); t.outline(2); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i]; });
  SPR.altar = tile(r => { r.rect(0, 0, 16, 16, 0); for (let y = 3; y < 16; y += 4) r.line(0, y, 15, y, 1); const t = new Raster(16, 16); t.rect(5, 7, 6, 8, 1); t.rect(3, 13, 10, 2, 2); t.rect(7, 3, 2, 4, 0); t.px(7, 1, 2); t.px(8, 0, 1); t.px(8, 2, 2); t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i]; });
  SPR.pedestal = tile(r => { r.rect(0, 0, 16, 16, 1); const t = new Raster(16, 16); t.rect(4, 8, 8, 7, 0); t.rect(3, 7, 10, 2, 1); t.rect(3, 14, 10, 2, 2); t.outline(3); for (let i = 0; i < 256; i++) if (t.g[i] >= 0) r.g[i] = t.g[i]; });
  SPR.orb = (() => { const t = new Raster(10, 10); t.ell(5, 5, 4, 4, 0); t.px(3, 3, 1); t.outline(3); return t.canvas(); })();
  SPR.blank = tile(r => r.rect(0, 0, 16, 16, 3));
}

// ================= キャラクター =================
const HERO = {
  down: [
    '......3333......',
    '....33222233....',
    '...3222222223...',
    '..322222222223..',
    '..323333333323..',
    '..330000000033..',
    '..300300003003..',
    '..300300003003..',
    '...3000000003...',
    '....33000033....',
    '...3122332213...',
    '..310122221013..',
    '..300122221003..',
    '...3311221133...',
  ],
  up: [
    '......3333......',
    '....33222233....',
    '...3222222223...',
    '..322222222223..',
    '..322222222223..',
    '..332222222233..',
    '..322222222223..',
    '..322222222223..',
    '...3222222223...',
    '....33222233....',
    '...3122222213...',
    '..310122221013..',
    '..300122221003..',
    '...3311221133...',
  ],
  side: [
    '......3333......',
    '....332222333...',
    '...32222222223..',
    '..3222222222223.',
    '..3222223333333.',
    '..3222230000003.',
    '..3222300003003.',
    '..3222300003003.',
    '...322300000003.',
    '....3330000033..',
    '.....31222213...',
    '....3101222213..',
    '....3001222213..',
    '.....31122113...',
  ],
};
const LEGS = { a: ['...3223..3223...', '...3333..3333...'], b: ['....32233223....', '....33333333....'], sa: ['.....322.322....', '.....333.333....'], sb: ['......32223.....', '......33333.....'] };

const NPC_HEADS = {
  elder: ['......3333......', '....33000033....', '...3000000003...', '..300000000003..', '..300000000003..', '..330000000033..', '..300300003003..', '..300000000003..', '...3000000003...', '....30333303....'],
  man: ['................', '.....333333.....', '....32222223....', '...3222222223...', '..322222222223..', '..322000000223..', '..300300003003..', '..300300003003..', '...3000000003...', '....33000033....'],
  boy: ['................', '....3.3333.3....', '....32222223....', '...3222222223...', '..322222222223..', '..322000000223..', '..300300003003..', '..300300003003..', '...3000000003...', '....33000033....'],
  woman: ['................', '.....333333.....', '....32222223....', '...3222222223...', '..322222222223..', '..322000000223..', '..320300003023..', '..320300003023..', '..320000000023..', '..3233000033223.'],
  merchant: ['......3333......', '....33111133....', '...3111111113...', '..311111111113..', '..333333333333..', '..300000000003..', '..300300003003..', '..300300003003..', '...3003333003...', '....33000033....'],
  guard: ['......3333......', '....33111133....', '...3111111113...', '..311111111113..', '..313333333313..', '..330000000033..', '..300300003003..', '..300300003003..', '...3000000003...', '....33000033....'],
  oldman: ['................', '.....333333.....', '....30000003....', '...3000000003...', '..300000000003..', '..300000000003..', '..300300003003..', '..300000000003..', '...3033333303...', '....33000033....'],
  hermit: ['......3333......', '....33222233....', '...3222222223...', '..322222222223..', '..322000000223..', '..320300003023..', '..320300003023..', '..320000000023..', '..3220000002 3..'.replace(' ', '2'), '..3222000022 3..'.replace(' ', '2')],
};
const NPC_BODIES = {
  elder: ['...3200000023...', '..312000000213..', '..300222222003..', '...3122222213...', '...3222..2223...', '...3333..3333...'],
  man: ['...3111111113...', '..311111111113..', '..300111111003..', '...3322222233...', '...3223..3223...', '...3333..3333...'],
  boy: ['...3211111123...', '..301111111103..', '..300111111003..', '...3322222233...', '....323..323....', '....333..333....'],
  woman: ['..322111111223..', '..321111111123..', '..300111111003..', '...3111111113...', '..311111111113..', '..333333333333..'],
  merchant: ['...3122222213...', '..310122221013..', '..300111111003..', '...3311111133...', '...3223..3223...', '...3333..3333...'],
  guard: ['...3122112213...', '..311122221113..', '..300122221003..', '...3311221133...', '...3223..3223...', '...3333..3333...'],
  oldman: ['...3222222223...', '..322222222223..', '..300222222003..', '...3222222223...', '...3223..3223...', '...3333..3333...'],
  hermit: ['..322222222223..', '..322222222223..', '..300222222003..', '..322222222223..', '..322222222223..', '..333333333333..'],
};
function buildChars() {
  const mk = (head, legs, flip) => art([...head, ...legs], flip).canvas();
  SPR.hero = {
    down: [mk(HERO.down, LEGS.a), mk(HERO.down, LEGS.b)],
    up: [mk(HERO.up, LEGS.a), mk(HERO.up, LEGS.b)],
    right: [mk(HERO.side, LEGS.sa), mk(HERO.side, LEGS.sb)],
    left: [mk(HERO.side, LEGS.sa, true), mk(HERO.side, LEGS.sb, true)],
  };
  for (const k in NPC_HEADS) {
    const body = NPC_BODIES[k];
    const a = art([...NPC_HEADS[k], ...body]).canvas();
    // 歩きアニメ：最後の2行を少し変える
    const b2 = body.slice(); b2[4] = b2[4].replace('3223..3223', '.3223.3223').replace('323..323', '.323.323.'); 
    const b = art([...NPC_HEADS[k], ...b2]).canvas();
    SPR['npc_' + k] = [a, b];
  }
  // マップ上のドラゴン（32x32）
  const d = new Raster(32, 32);
  d.poly([[16, 10], [1, 2], [4, 12], [0, 18], [10, 18]], 3); d.poly([[16, 10], [31, 2], [28, 12], [32, 18], [22, 18]], 3);
  d.ell(16, 20, 9, 9, 2); d.ell(16, 23, 5, 5, 1); d.ell(16, 9, 6, 5, 2); d.poly([[11, 6], [9, 0], [13, 4]], 1); d.poly([[21, 6], [23, 0], [19, 4]], 1);
  d.px(13, 9, 0); d.px(19, 9, 0); d.line(14, 12, 18, 12, 3); d.rect(9, 27, 4, 3, 2); d.rect(19, 27, 4, 3, 2); d.outline(3);
  SPR.npc_dragonMap = [d.canvas(), d.canvas()];
  // カーソル
  SPR.cursor = art(['3...', '33..', '333.', '3333', '333.', '33..', '3...']).canvas();
  SPR.cursorL = art(['0...', '00..', '000.', '0000', '000.', '00..', '0...']).canvas();
}

// ================= モンスター =================
const MON = {
  slime() { return slimeV3('eye'); },
  rat() { return rat40(); },
  bat() { return batV4(); },
  shroom() { return shroomV2(); },
  goblin() { const r = new Raster(40, 44); r.line(32, 4, 30, 22, 2, 4); r.ell(32, 5, 4, 4, 2); r.px(31, 3, 1); r.px(34, 6, 1);
    r.rect(12, 20, 16, 13, 2); r.rect(12, 24, 16, 2, 3); r.rect(13, 33, 5, 8, 1); r.rect(22, 33, 5, 8, 1); r.rect(11, 40, 7, 3, 3); r.rect(22, 40, 7, 3, 3);
    r.line(12, 22, 6, 30, 1, 3); r.line(28, 22, 31, 21, 1, 3); r.poly([[11, 9], [2, 4], [11, 14]], 1); r.poly([[29, 9], [38, 4], [29, 14]], 1); r.ell(20, 11, 9, 9, 1);
    r.rect(15, 9, 3, 3, 0); r.rect(23, 9, 3, 3, 0); r.px(16, 10, 3); r.px(24, 10, 3); r.line(14, 7, 18, 8, 3); r.line(26, 7, 22, 8, 3); r.line(16, 16, 24, 16, 3); r.px(17, 15, 0); r.px(23, 15, 0); return r.outline(); },
  skel() { const r = new Raster(40, 46); r.line(31, 4, 31, 30, 1, 2); r.rect(28, 28, 7, 2, 2); r.ell(20, 9, 8, 8, 0); r.rect(15, 15, 10, 4, 0); r.ell(17, 9, 2.2, 2.5, 3); r.ell(23, 9, 2.2, 2.5, 3); r.px(20, 12, 3);
    for (let x = 16; x <= 24; x += 2) r.px(x, 17, 3);
    r.line(20, 19, 20, 32, 0, 2); for (let y = 21; y <= 28; y += 3) r.line(14, y, 26, y, 0); r.line(14, 21, 8, 30, 0, 2); r.line(26, 21, 30, 29, 0, 2); r.ell(8, 30, 6, 7, 1); r.ell(8, 30, 2, 2, 2);
    r.rect(15, 32, 10, 3, 0); r.line(16, 35, 15, 44, 0, 2); r.line(24, 35, 25, 44, 0, 2); return r.outline(); },
  mage() { const r = new Raster(40, 46); r.line(32, 6, 32, 44, 2, 2); r.ell(32, 5, 4, 4, 0); r.px(31, 4, 1); r.poly([[20, 8], [6, 44], [30, 44]], 2); r.poly([[20, 16], [13, 44], [20, 44]], 1);
    r.ell(20, 11, 8, 8, 3); r.poly([[20, 0], [14, 8], [26, 8]], 3); r.ell(20, 13, 5, 4, 3); r.rect(17, 12, 2, 2, 0); r.rect(22, 12, 2, 2, 0);
    r.ell(30, 24, 3, 2.5, 0); r.ell(11, 25, 3, 2.5, 0); r.rect(8, 42, 22, 2, 3); return r.outline(); },
  golem() { const r = new Raster(44, 46); r.rect(13, 34, 7, 10, 2); r.rect(25, 34, 7, 10, 2); r.rect(10, 14, 25, 21, 1); r.rect(15, 2, 15, 13, 1); r.rect(2, 14, 8, 22, 2); r.rect(35, 14, 8, 22, 2);
    r.rect(1, 34, 10, 5, 1); r.rect(34, 34, 10, 5, 1); r.rect(18, 7, 3, 3, 0); r.rect(25, 7, 3, 3, 0); r.line(18, 12, 27, 12, 3);
    r.line(14, 18, 18, 24, 2); r.line(18, 24, 16, 30, 2); r.line(28, 17, 31, 22, 2); r.line(22, 26, 26, 31, 2); r.rect(16, 3, 4, 2, 0); r.line(11, 15, 34, 15, 0); return r.outline(); },
  dragon() { const r = new Raster(72, 60);
    r.poly([[36, 18], [2, 2], [8, 16], [0, 22], [10, 26], [6, 34], [24, 30]], 3); r.line(3, 3, 26, 26, 2); r.line(1, 22, 24, 28, 2);
    r.poly([[36, 18], [70, 2], [64, 16], [72, 22], [62, 26], [66, 34], [48, 30]], 3); r.line(69, 3, 46, 26, 2); r.line(71, 22, 48, 28, 2);
    r.line(50, 48, 68, 54, 2, 4); r.poly([[68, 50], [72, 58], [64, 56]], 2);
    r.ell(36, 38, 16, 15, 2); r.ell(36, 42, 9, 10, 1); for (let y = 36; y <= 50; y += 4) r.line(29, y, 43, y, 2);
    r.rect(22, 50, 8, 8, 2); r.rect(42, 50, 8, 8, 2); r.rect(20, 56, 12, 3, 3); r.rect(40, 56, 12, 3, 3);
    r.line(24, 30, 16, 40, 2, 4); r.line(48, 30, 56, 40, 2, 4);
    r.ell(36, 16, 11, 9, 2); r.rect(29, 20, 14, 7, 2); r.rect(31, 24, 10, 3, 3);
    r.px(32, 24, 0); r.px(35, 24, 0); r.px(38, 24, 0); r.px(40, 25, 0);
    r.poly([[27, 12], [20, 0], [30, 8]], 1); r.poly([[45, 12], [52, 0], [42, 8]], 1);
    r.rect(30, 14, 4, 3, 0); r.rect(38, 14, 4, 3, 0); r.px(31, 15, 3); r.px(40, 15, 3); r.line(29, 12, 34, 13, 3); r.line(43, 12, 38, 13, 3);
    r.px(33, 21, 3); r.px(39, 21, 3);
    return r.outline(); },
};
// スライム案 v3: 左右非対称のとろけた塊・顔なし。variant 'eye' = 目玉ひとつ / 'core' = 中に核
function slimeV3(variant = 'eye') {
  const W2 = 58, H2 = 46, r = new Raster(W2, H2);
  const C = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  const drops = [[6, 33, 35, 2], [12, 33, 34, 1]];                // ぶらさがる しずく（地面には つかない）
  const inBody = (x, y) => {
    if (C(x, y, 23, 21, 14, 13)) return true;                     // 左の高い山
    if (C(x, y, 16, 11, 5.5, 4.5)) return true;                   // てっぺんの こぶ（左に片寄り）
    if (C(x, y, 38, 25, 11, 9)) return true;                      // 右の くずれかけた肩
    if (C(x, y, 31, 30, 17, 7)) return true;                      // たるみ
    if (C(x, y, 9, 28, 6.5, 5)) return true;                      // 左の張り出し（ここから しずく）
    if (C(x, y, 47, 32, 9.5, 5.5)) return true;                   // 右へ こぼれる
    if (C(x, y, 54, 36, 4, 3)) return true;
    if (y >= 30 && y <= 39 && x >= 15 - (y - 30) * 0.3 && x <= 47 + (y - 30) * 0.8 + Math.sin(y * 1.4)) return true; // 水たまりへ とけるすそ
    if (drops.some(([sx, y0, y1, w]) => x >= sx && x < sx + w && y >= y0 && y <= y1)) return true;
    return false;
  };
  const puddle = (x, y) => C(x, y, 31, 40, 25, 3) || C(x, y, 51, 41, 7, 2.2) || C(x, y, 10, 41.5, 5, 1.5) || C(x, y, 40, 42.8, 10, 1.2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (puddle(x, y) && !inBody(x, y)) r.px(x, y, !puddle(x, y + 1) ? 2 : (puddle(x, y - 1) ? 1 : 0));
  const inner = (x, y) => variant === 'core' && C(x, y, 26, 23, 11, 10);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    if (!inBody(x, y)) continue;
    const far = (dx, dy) => !inBody(x + dx, y + dy);
    let c = 1;
    if (far(5, 3) && x > 18) c = (x + y) % 2 ? 2 : 1;
    if (far(3, 2) && x > 16) c = 2;
    if (far(1, 1) && x > 26) c = 3;
    if (far(0, 2)) c = Math.max(c, 2);
    if (inner(x, y) && c === 1) c = (x + y) % 2 ? 0 : 1;           // 核のまわりが ぼんやり光る（すけて見える）
    r.px(x, y, c);
  }
  // しずくの先
  for (const [sx, , y1, w] of drops) { r.rect(sx - (w > 1 ? 0 : 1), y1 + 1, w + (w > 1 ? 0 : 2), 2, 2); r.px(sx, y1 + 1, 1); r.px(sx, y1 - 1, 0); }
  // 体の表面を流れる しめった すじ（ディザで うっすら）
  for (const [x, y0, y1] of [[44, 24, 31], [51, 31, 35]]) for (let y = y0; y <= y1; y++) if (y % 2 === 0) r.px(x, y, 2);
  // ぬれた ハイライト
  for (const [x, y] of [[14, 7], [15, 7], [16, 7], [12, 8], [13, 8], [11, 10], [24, 9], [25, 9], [26, 10], [10, 15], [10, 16], [10, 18], [35, 17], [36, 17], [6, 25], [7, 25]]) r.px(x, y, 0);
  for (const [x, y] of [[13, 38], [14, 38], [42, 41], [43, 41], [52, 39], [53, 39]]) r.px(x, y, 0);
  // あわ
  const bub = (bx, by) => { r.px(bx, by - 1, 2); r.px(bx - 1, by, 2); r.px(bx + 1, by, 2); r.px(bx, by + 1, 2); r.px(bx - 1, by - 1, 0); };
  if (variant === 'eye') {
    bub(40, 26); bub(47, 31); bub(33, 32);
    // 目玉：ゲルにしずんだ 片目（少し下を にらむ）
    const ex = 24, ey = 20;
    r.ell(ex, ey, 8, 7.5, 2);                                       // くぼみ
    for (let y = ey - 7; y <= ey + 7; y++) for (let x = ex - 8; x <= ex + 8; x++) if (C(x, y, ex, ey, 9, 8.5) && !C(x, y, ex, ey, 7.5, 7) && (x + y) % 2 === 0 && r.get(x, y) === 1) r.px(x, y, 2);
    r.ell(ex, ey, 6.3, 5.8, 0);                                     // 白目
    r.line(ex - 6, ey - 1, ex - 4, ey, 1); r.line(ex + 5, ey - 3, ex + 4, ey - 2, 1); r.px(ex - 4, ey + 3, 1); // 血管っぽい影
    r.ell(ex + 1.5, ey + 1, 3.4, 3.4, 2);                           // 虹彩
    r.ell(ex + 1.8, ey + 1.3, 1.8, 2, 3);                         // 瞳
    r.px(ex + 0, ey - 1, 0);                                        // 光
    // 下まぶた代わりに ゲルが かぶさる
    for (let x = ex - 7; x <= ex + 7; x++) { const y = ey + 5 + Math.round(Math.abs(x - ex) * 0.25); r.px(x, y, 1); r.px(x, y + 1, 2); if ((x & 1) === 0) r.px(x, y - 1, 1); }
    r.line(ex - 6, ey - 5, ex + 5, ey - 6, 2);                      // 上の ゲルのふち
  } else {
    bub(42, 28); bub(49, 33); bub(37, 19); bub(15, 30);
    // 核：暗いかたまり＋まわりの膜、こまかい つぶ、根のような すじ
    const kx = 26, ky = 23;
    for (const [dx, dy] of [[-7, -2], [-5, 4], [6, -4], [7, 3], [0, -7], [1, 7]]) r.line(kx, ky, kx + dx, ky + dy, 2);
    r.ell(kx, ky, 5.4, 5, 2); r.ell(kx, ky, 4.1, 3.8, 3); r.ell(kx + 0.6, ky + 0.4, 1.6, 1.4, 2);
    r.px(kx - 1, ky - 2, 0); r.px(kx - 2, ky - 1, 1);
    for (const [px, py] of [[18, 19], [33, 18], [31, 30], [20, 29], [35, 24]]) r.px(px, py, 2);
  }
  r.outline(3);
  return r;
}

// おおネズミ案 v6（40x40）: ほぼ黒いシルエット。立ち上がって上を向いて吠える。光るのは目・きば・つめだけ
function rat40() {
  const W2 = 40, H2 = 40, r = new Raster(W2, H2), D = 3;
  const bz = (p, t) => (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3];
  const P = (list, c) => list.forEach(([x, y]) => r.px(x, y, c));
  // 先細りの 太い線（足用）
  const limb = (pts, rad) => { for (let s = 0; s < pts.length - 1; s++) { const [x0, y0] = pts[s], [x1, y1] = pts[s + 1]; for (let i = 0; i <= 20; i++) { const t = i / 20, rr = rad[s] + (rad[s + 1] - rad[s]) * t; r.ell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rr, rr, D); } } };
  // しっぽ（細く、左下へ くるり）
  { const TX = [9, 0, 0, 10], TY = [31, 30, 39, 39];
    for (let i = 0; i <= 60; i++) { const t = i / 60; r.px(Math.round(bz(TX, t)), Math.round(bz(TY, t)), D); if (t < 0.25) r.px(Math.round(bz(TX, t)), Math.round(bz(TY, t)) - 1, D); } }
  // 奥の前あし（少し見える）
  limb([[21, 22], [22, 28], [24, 33], [26, 35]], [2, 1.3, 1, 0.8]);
  // 胴（たまご形）・胸・丸いもも・足先
  r.ell(15, 24, 8, 10, D); r.ell(19.5, 16.5, 5.5, 5.5, D); r.ell(11.5, 30.5, 6.5, 6, D);
  r.ell(13, 36, 6, 1.7, D);
  // 頭・短い鼻づら・下へひらく あご（1行ずつ手描き）
  const S = (y, x0, x1, c = D) => { for (let x = x0; x <= x1; x++) r.px(x, y, c); };
  r.ell(22, 9.5, 5.2, 5, D);
  S(1, 28, 32); S(2, 25, 33); S(3, 22, 33); S(4, 21, 32); S(5, 20, 31); S(6, 19, 29); S(7, 19, 27);
  S(10, 21, 26); S(11, 21, 31); S(12, 21, 30); S(13, 21, 28); S(14, 20, 26);
  S(6, 30, 30, 2); S(7, 28, 31, 2); S(8, 27, 31, 2); S(9, 27, 31, 2); S(10, 27, 30, 2);   // 口の中
  // 大きな丸い耳
  r.ell(15.5, 4.5, 4.2, 4.2, D); P([[14, 3], [15, 3], [14, 4], [15, 5]], 2);
  // ぼさぼさの毛：せなか・首・胸の ふちに ぎざぎざ
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tuft = (cx, cy, rx, ry, a0, a1, n) => { for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * (k + rnd() * 0.6) / n; const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; const L = 1 + rnd() * 1.8, ta = a - 0.5; r.poly([[x - Math.sin(a), y + Math.cos(a)], [x + Math.cos(ta) * L, y + Math.sin(ta) * L], [x + Math.sin(a), y - Math.cos(a)]], D); } };
  tuft(15, 24, 8, 10, 2.9, 4.5, 8); tuft(19.5, 16.5, 5.5, 5.5, 3.6, 4.6, 3); tuft(11.5, 30.5, 6.5, 6, 2.4, 3.2, 2);
  P([[8, 18], [7, 23], [7, 27], [10, 16], [13, 13], [6, 31]], 2);
  // 手前の前あし：太い肩→上腕（先細り）→ ひじ → 前腕 → 手首 → ひろげた手
  r.ell(23, 20, 3.6, 4, D);
  limb([[23.5, 21], [25.5, 27], [29, 32], [30.5, 34]], [2.8, 1.8, 1.2, 1.1]);   // ひじは うしろに とがる
  P([[24, 27], [25, 28], [23, 26]], D);                                          // ひじの角
  P([[22, 24], [22, 26], [26, 30], [27, 32]], D); P([[21, 23], [25, 29]], D);     // 腕の毛（うしろ側の ぎざぎざ）
  P([[26, 23], [27, 26]], 2);                                                     // 腕の ふちの毛
  r.ell(32, 35.3, 2.6, 1.3, D);                                                   // 手のひら
  // 体と腕の さかいめ（うっすら）
  P([[22, 23], [23, 25], [24, 27]], 2);
  // うしろ足のもも（丸い さかいめ）
  for (let a = 4.5; a < 6.1; a += 0.15) r.px(Math.round(11.5 + Math.cos(a) * 5.5), Math.round(30.5 + Math.sin(a) * 5), 2);
  // つめ（明るく 曲がって 地面をつかむ）
  const claw = (x, y) => { r.px(x, y, 2); r.px(x + 1, y + 1, 2); r.px(x + 1, y + 2, 2); r.px(x + 1, y + 1, 1); };
  P([[34, 35], [35, 35], [33, 36], [31, 36]], D);
  claw(35, 34); claw(33, 36); claw(31, 36); claw(29, 36);   // 手前の手：4本ひろげる
  claw(26, 35); claw(27, 36);                              // 奥の手
  claw(18, 36); claw(16, 37);                              // うしろ足のつま先（前向き）
  // 目の光・きば
  r.px(23, 7, 0); r.px(24, 7, 1);
  P([[30, 6], [30, 7], [30, 8]], 0); r.px(29, 7, 1);   // 上のきば（長い前歯＋横のきば）
  P([[28, 10], [28, 9]], 0);                                    // 下のきば
  // ひげ
  P([[34, 1], [35, 1], [36, 0], [37, 0], [34, 3], [35, 3], [36, 3], [37, 4], [38, 4], [34, 5], [35, 6], [36, 6]], 2);
  return r;
}

// コウモリン案 v4（60x40）: 顔を大きく（とがった大きな耳・短い鼻づら・ひらいた口）: 大きく広げた 帆のような つばさ（左はほぼ水平、右は右上へ）。小さな体と キツネ顔
function batV4() {
  const W2 = 60, H2 = 40, r = new Raster(W2, H2), D = 3;
  const P = (list, c) => list.forEach(([x, y]) => r.px(x, y, c));
  // つばさ：前のふちは まっすぐ、うしろのふちは 浅く広い弧（ホタテ形）
  const wing = (shoulder, wrist, tip, tips, root, depth) => {
    const pts = [shoulder, wrist, tip]; const all = [tip, ...tips, root];
    for (let i = 0; i < all.length - 1; i++) {
      const A = all[i], B = all[i + 1], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      const Cp = [M[0] + (wrist[0] - M[0]) * depth, M[1] + (wrist[1] - M[1]) * depth];
      for (let k = 1; k <= 10; k++) { const t = k / 10; pts.push([(1 - t) ** 2 * A[0] + 2 * (1 - t) * t * Cp[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * Cp[1] + t * t * B[1]]); }
    }
    r.poly(pts, D);
    // 指の骨（膜の内側だけ）＋腕の骨
    const inner = (a, b, f) => [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f)];
    [tip, ...tips].forEach(t => { const e = inner(wrist, t, 0.82); r.line(wrist[0], wrist[1], e[0], e[1], 2); });
    const s1 = inner(shoulder, wrist, 0.15); r.line(s1[0], s1[1] + 1, wrist[0], wrist[1] + 1, 2);
  };
  // 左：ほぼ水平に 長く広く、左へ細くなる
  wing([29, 12], [15, 13], [0, 15], [[7, 23], [15, 28], [23, 29]], [30, 24], 0.4);
  // 右：右上へ 持ちあげる
  wing([36, 12], [46, 6], [59, 0], [[57, 13], [51, 21], [43, 26]], [35, 24], 0.4);
  // 手首の 小さな親指のつめ
  P([[15, 11], [14, 11], [46, 4], [45, 4]], D); P([[14, 10], [45, 3]], 2); P([[13, 10], [44, 3]], 1);
  // 体（小さな たまご形）
  r.ell(32.5, 21, 4.5, 6, D);
  // 足（体の下に 小さく たたむ）
  P([[31, 26], [34, 26], [31, 27], [34, 27]], D); P([[30, 28], [35, 28]], 2); P([[31, 28], [34, 28]], 1);
  const headShape = R => {
    R.ell(32.5, 11, 7, 5.5, D);
    R.poly([[25.5, 11], [39.5, 11], [36, 18], [29, 18]], D);
    R.ell(32.5, 18, 3.5, 2.2, D);
    R.poly([[26, 10], [21, 0], [23, 0], [31, 6]], D);
    R.poly([[39, 10], [44, 0], [42, 0], [34, 6]], D);
  };
  // 頭：もふもふの 丸い三角形（大きめ。つばさの付け根に かぶる）＋ 大きく ひらいた とがった耳
  headShape(r);
  // 頭と つばさの さかいに 中間色の ふち（黒どうしが まざらないように）
  { const H = new Raster(W2, H2); headShape(H);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (H.get(x, y) >= 0) {
      const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => H.get(x + dx, y + dy) < 0 && r.get(x + dx, y + dy) >= 0);
      if (out && y > 7) r.px(x, y, 2);
    } }
  // 耳の内側の ひだ（中間色の線）
  r.line(23, 2, 27, 8, 2); r.line(25, 3, 28, 6, 2);
  r.line(42, 2, 38, 8, 2); r.line(40, 3, 37, 6, 2);
  // もふもふの毛（ふちの ぎざぎざ）
  P([[25, 13], [24, 11], [26, 15], [40, 13], [41, 11], [39, 15], [27, 17], [38, 17], [29, 5], [36, 5], [32, 4], [33, 4]], D);
  P([[26, 12], [39, 12], [27, 15], [38, 15], [28, 7], [37, 7]], 2);
  // 鼻のしわ・目（鼻づらの近くに 小さく）
  P([[31, 14], [34, 14], [32, 13], [33, 13]], 2);
  P([[30, 12], [35, 12]], 0); P([[29, 12], [36, 12]], 2);
  // ひらいた口（中間色）と するどい きば
  P([[31, 17], [32, 17], [33, 17], [34, 17], [32, 18], [33, 18], [31, 18], [34, 18]], 2);
  P([[31, 17], [34, 17], [32, 19], [33, 19]], 0);
  r.px(32, 19, 0); r.px(33, 19, 0); r.px(31, 19, D); r.px(34, 19, D);
  // 体の毛
  P([[28, 20], [37, 21], [29, 24], [36, 24]], 2);
  return r;
}

// キノコン案（40x40）: くさりかけて 垂れさがる 毒キノコ。やぶれた かさ・ひだ・こぶだらけの柄・根・柄に不気味な顔・胞子
function shroomV2() {
  const W2 = 40, H2 = 40, r = new Raster(W2, H2), D = 3;
  const P = (list, c) => list.forEach(([x, y]) => r.px(x, y, c));
  // 根（ねじれて 広がる）
  for (const pts of [[[15, 34], [11, 36], [7, 37], [4, 39]], [[17, 35], [14, 38], [12, 39]], [[22, 35], [25, 37], [28, 37], [31, 39]], [[24, 34], [29, 34], [33, 36], [36, 35], [38, 36]], [[13, 33], [9, 33], [6, 35]]])
    for (let i = 0; i < pts.length - 1; i++) r.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], D);
  // 柄（太く こぶだらけ）
  r.ell(19, 23, 6.5, 6, D); r.ell(18, 29, 6, 4.5, D); r.ell(19.5, 33, 7, 2.5, D); r.ell(23.5, 25, 2.2, 2.2, D); r.ell(13.8, 30, 2, 2.2, D);
  r.ell(19, 17, 4, 3.5, D);                                                                  // 首
  // かさ（かたむいて 右に 垂れさがる）
  r.ell(18, 11, 16, 8, D, (x, y) => y <= 14);
  r.poly([[26, 9], [36, 11], [38, 17], [37, 22], [34, 19], [32, 21], [29, 16]], D);          // 垂れた右側
  r.poly([[2, 12], [8, 15], [3, 16]], D);                                                   // 左の ふち
  // やぶれ・欠け
  P([[7, 3], [8, 3], [6, 4], [12, 15], [13, 15], [13, 14], [24, 15], [25, 15], [35, 20], [36, 19], [33, 18], [2, 13]], -1);
  // ひだ（かさの下・中間色の たて線）
  r.poly([[4, 14], [31, 14], [33, 18], [28, 17], [20, 17.5], [10, 16.5], [5, 16]], D);
  for (let x = 6; x <= 31; x += 2) { const y0 = 14, y1 = x > 26 ? 18 : 16; if (r.get(x, y0) === D) r.line(x, y0, x + (x - 18) * 0.1, y1, 2); }
  r.line(5, 14, 31, 14, D);
  // かさの斑点（ぼんやり 中間色）
  for (const [x, y, a, b] of [[10, 7, 2.2, 1.6], [19, 5, 2.6, 1.8], [27, 9, 2, 1.6], [15, 10, 1.4, 1.1], [33, 15, 1.4, 1.6], [23, 11, 1.2, 1], [6, 11, 1.2, 1]]) r.ell(x, y, a, b, 2);
  P([[19, 5], [10, 7]], 1);
  // 柄の こぶの ふち・しわ
  P([[13, 22], [24, 23], [12, 29], [25, 30], [16, 31], [22, 32]], 2);
  // 顔：小さく光る目・ぎざぎざの口
  P([[16, 21], [21, 21]], 0); P([[15, 21], [22, 21]], 2); P([[16, 20], [21, 20]], D);
  for (let x = 15; x <= 23; x++) { r.px(x, 25, 2); r.px(x, 26, 2); }
  P([[15, 25], [17, 26], [19, 25], [21, 26], [23, 25]], 0);                                 // ぎざぎざの歯
  P([[14, 25], [24, 26]], 2);
  // 胞子（かさから ただよう）
  P([[30, 4], [33, 2], [35, 5], [37, 1], [38, 3], [31, 1], [4, 5], [2, 2], [36, 8]], 2); P([[34, 3], [3, 4]], 3);
  return r;
}

function buildMonsters() { for (const k in MON) SPR['mon_' + k] = MON[k]().canvas(); }

// ================= アイコン =================
function buildIcon() { // タイトル用の剣
  const r = new Raster(16, 48); r.rect(6, 0, 4, 32, 0); r.line(8, 2, 8, 30, 1); r.rect(1, 32, 14, 3, 2); r.rect(6, 35, 4, 9, 2); r.ell(8, 45, 3, 2.5, 1); r.outline(3);
  SPR.sword = r.canvas();
}
function buildSprites() { buildTiles(); buildChars(); buildMonsters(); buildIcon(); }
