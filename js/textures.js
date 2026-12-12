// BLOCKMASTER Texturpaket "Wolkenland" – eigener Stil, 32×32 px, komplett prozedural.
// Merkmale: kuratierte eigene Farbrampen (Petrol-Grün, Ocker, Schieferblau), runde/organische
// Formen statt Rauschpixel, gewellte Grasnarbe, facettierte Erz-Edelsteine, gestrickte Wolle,
// Fischgrät-Ziegel, Bleiglas. Alle Muster sind nahtlos kachelbar.

export const TILE = 32;
const N = TILE, M = N - 1;

// ---------- Farbrampen (eigene Palette) ----------
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
export const PAL = {
  grass: ramp('#24563f', '#2f6e4c', '#3f8a57', '#58a562', '#82c36c', '#bfe08a'),
  earth: ramp('#3e2a20', '#5a3d2b', '#7a5537', '#9a7049', '#ba9064', '#d6b386'),
  stone: ramp('#363c4a', '#4b5363', '#636c7e', '#7c8698', '#99a3b3', '#bcc4d0'),
  sand: ramp('#a9834f', '#c39f68', '#d8b980', '#e8cf9d', '#f4e4bf'),
  water: ramp('#163f5c', '#1f5978', '#2a7596', '#4b97b4', '#86c4d6', '#c8eef4'),
  bark: ramp('#2f2118', '#46301f', '#5e422b', '#775537', '#8f6a46'),
  wood: ramp('#7c5634', '#9b6d42', '#b78653', '#cfa067', '#e2bb84', '#f0d4a2'),
  leaf: ramp('#173f30', '#225440', '#2e6b4b', '#418656', '#5ea263', '#8fc479'),
  pine: ramp('#142f2d', '#1c4240', '#265652', '#346c62', '#4a8573'),
  snow: ramp('#9fb5d4', '#c3d3ea', '#dde7f5', '#eef3fb', '#ffffff'),
  ice: ramp('#5f9fd0', '#7fb9e2', '#a6d2f0', '#cde8fa', '#f2fbff'),
  lava: ramp('#3a0f0c', '#6b1a10', '#a8300f', '#e0581a', '#ff9a2e', '#ffe07a'),
  basalt: ramp('#1c1e28', '#272a37', '#343848', '#454a5d', '#5b6177'),
  terra: ramp('#6e2a20', '#8f3a2a', '#ad4c34', '#c66544', '#db8460'),
  gold: ramp('#7a4f0c', '#b67e14', '#e3ae2a', '#f8d455', '#fff2a8'),
  coal: ramp('#121216', '#1f1f26', '#2f2f3a', '#4a4a5a', '#8a8aa0'),
  iron: ramp('#6e3b26', '#9a5a3a', '#c48460', '#e0ad8a', '#f6d8c2'),
  amethyst: ramp('#3d1a63', '#5c2a92', '#8146c4', '#a874e6', '#d3b2ff', '#f4ebff'),
  azure: ramp('#0f3f6b', '#16609c', '#1f8ccb', '#4cb8ea', '#9fe0fb', '#effcff'),
  metal: ramp('#3a3f48', '#565d69', '#767e8b', '#9aa2ae', '#c8ced7', '#eef1f5'),
};
const pick = (r, t) => r[Math.max(0, Math.min(r.length - 1, Math.round(t * (r.length - 1))))];
const lerpRamp = (r, t) => {
  t = Math.max(0, Math.min(1, t)) * (r.length - 1);
  const i = Math.min(r.length - 2, Math.floor(t)), f = t - i;
  return [0, 1, 2].map((k) => r[i][k] + (r[i + 1][k] - r[i][k]) * f);
};
const mix = (a, b, f) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f);
const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

// ---------- kachelbares Rauschen ----------
function h2(seed, x, y) {
  let h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, cell, seed) { // Periode N, cell teilt N
  const p = N / cell;
  const gx = x / cell, gy = y / cell;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = sm(gx - x0), fy = sm(gy - y0);
  const g = (i, j) => h2(seed, ((i % p) + p) % p, ((j % p) + p) % p);
  const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, seed, cells = [16, 8, 4]) {
  let s = 0, w = 0, a = 1;
  for (const c of cells) { s += vnoise(x, y, c, seed + c) * a; w += a; a *= 0.5; }
  return s / w;
}
function makePoints(seed, n, sx = 1, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push([h2(seed, i, 1) * N, h2(seed, i, 2) * N, i]);
  return { pts, sx, sy };
}
function voronoi(x, y, V) { // gewrappte Distanz, optional anisotrop
  let d1 = 1e9, d2 = 1e9, id = -1, cx = 0, cy = 0;
  for (const [px, py, i] of V.pts) {
    let dx = Math.abs(x - px); dx = Math.min(dx, N - dx);
    let dy = Math.abs(y - py); dy = Math.min(dy, N - dy);
    const d = Math.hypot(dx * V.sx, dy * V.sy);
    if (d < d1) { d2 = d1; d1 = d; id = i; cx = px; cy = py; } else if (d < d2) d2 = d;
  }
  return { d1, d2, id, edge: d2 - d1, cx, cy };
}

// ---------- Kachel-Leinwand ----------
function canvasTile() {
  const data = new Float32Array(N * N * 4);
  const t = {
    data,
    set(x, y, c, a = 1) { x = ((x | 0) % N + N) % N; y = ((y | 0) % N + N) % N; const i = (y * N + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = a; },
    blend(x, y, c, a) { x = ((x | 0) % N + N) % N; y = ((y | 0) % N + N) % N; const i = (y * N + x) * 4; for (let k = 0; k < 3; k++) data[i + k] += (c[k] - data[i + k]) * a; data[i + 3] = Math.max(data[i + 3], a); },
    get(x, y) { x = ((x | 0) % N + N) % N; y = ((y | 0) % N + N) % N; const i = (y * N + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; },
    clip(x, y, c, a = 1) { if (x >= 0 && y >= 0 && x < N && y < N) t.set(x, y, c, a); },
    each(fn) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(x, y); },
    disc(cx, cy, r, fn) { // fn(x,y,dist/r)
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d <= 1) fn(x, y, d);
      }
    },
    line(x0, y0, x1, y1, c, a = 1, clip = false) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); clip ? t.clip(x, y, c, a) : t.set(x, y, c, a); }
    },
    bevel(l = 1.12, d = 0.8) { // dezente Kante für gebaute Blöcke
      for (let i = 0; i < N; i++) {
        t.mul(i, 0, l); t.mul(0, i, l); t.mul(i, M, d); t.mul(M, i, d);
      }
    },
    mul(x, y, f) { const i = (y * N + x) * 4; data[i] *= f; data[i + 1] *= f; data[i + 2] *= f; },
  };
  return t;
}

// ---------- Bausteine ----------
const earthFill = (t, seed) => {
  t.each((x, y) => t.set(x, y, lerpRamp(PAL.earth.slice(1, 5), fbm(x, y, seed) * 1.15 - 0.05)));
  // runde Kiesel
  for (let i = 0; i < 7; i++) {
    const cx = h2(seed, i, 3) * N, cy = h2(seed, i, 4) * N, r = 1.2 + h2(seed, i, 5) * 1.6;
    t.disc(cx, cy, r, (x, y, d) => t.set(x, y, (x + 0.5 < cx && y + 0.5 < cy) ? PAL.earth[5] : d > 0.7 ? PAL.earth[2] : PAL.earth[4]));
  }
  for (let i = 0; i < 26; i++) t.set(h2(seed, i, 7) * N, h2(seed, i, 8) * N, PAL.earth[0]);
};
const stoneFill = (t, seed) => {
  // geschichtetes Schiefergestein mit welligen Bändern und eingeschlossenen Kieseln
  t.each((x, y) => {
    const band = Math.sin((y + vnoise(x, y, 16, seed) * 7) * Math.PI * 2 / 10.667);
    const v = fbm(x, y, seed + 9) * 0.55 + band * 0.2 + 0.22;
    t.set(x, y, lerpRamp(PAL.stone.slice(1, 5), v));
  });
  for (let i = 0; i < 5; i++) {
    const cx = h2(seed * 31 + i * 977, 21, 5) * N, cy = h2(seed * 17 + i * 613, 22, 9) * N, r = 1.4 + h2(seed, i, 23) * 1.4;
    t.disc(cx, cy, r + 0.8, (x, y) => t.set(x, y, PAL.stone[1]));
    t.disc(cx, cy, r, (x, y) => t.set(x, y, (x + 0.5 < cx && y + 0.5 < cy) ? PAL.stone[5] : PAL.stone[4]));
  }
  for (let k = 0; k < 3; k++) { // feine Risse
    let x = h2(seed, k, 11) * N, y = h2(seed, k, 12) * N;
    for (let s = 0; s < 9; s++) { t.set(x, y, PAL.stone[0]); t.set(x, y + 1, PAL.stone[4], 0.6); x += 1; y += h2(seed, k * 20 + s, 13) < 0.5 ? 0 : (h2(seed, s, k) < 0.5 ? 1 : -1); }
  }
};
const turfCap = (t, seed, rampC, depth, amp, glint) => { // gewellte Grasnarbe (Wellen statt Zacken)
  for (let x = 0; x < N; x++) {
    const edge = depth + amp * Math.sin(x * Math.PI * 2 / 16) + (vnoise(x, 0, 8, seed) - 0.5) * 2.2;
    for (let y = 0; y < N; y++) {
      if (y < edge) t.set(x, y, lerpRamp(rampC, 0.75 - (y / edge) * 0.5 + (h2(seed, x, y) - 0.5) * 0.18));
      else if (y < edge + 1) t.set(x, y, shade(rampC[0], 0.85));
      else if (y < edge + 2.2) t.blend(x, y, [0, 0, 0], 0.22);
    }
    if (glint && h2(seed, x, 99) < 0.18) t.set(x, 1 + (h2(seed, x, 98) * 2 | 0), glint);
  }
};
function gem(t, cx, cy, r, rp, outline) { // facettierter Edelstein (Raute), 3 Töne + Glanz
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.abs(dx) + Math.abs(dy) * 1.2;
    if (d > r + 0.9) continue;
    if (d > r) { t.set(x, y, outline); continue; }
    const c = dx < 0 && dy < 0 ? rp[4] : dx >= 0 && dy < 0 ? rp[3] : dx < 0 ? rp[2] : rp[1];
    t.set(x, y, c);
  }
  t.set(cx - r * 0.35, cy - r * 0.35, rp[rp.length - 1]);
}
const oreTile = (rp, count, size, seed, outline) => (t) => {
  stoneFill(t, 14);
  for (let i = 0; i < count; i++) {
    const cx = 4 + h2(seed, i, 1) * (N - 8), cy = 4 + h2(seed, i, 2) * (N - 8);
    // dunkle Einbettung
    t.disc(cx, cy, size + 1.6, (x, y) => t.blend(x, y, PAL.stone[0], 0.35));
    gem(t, cx, cy, size * (0.7 + h2(seed, i, 3) * 0.5), rp, outline);
  }
};
const shardFill = (t, seed, rp) => { // flach schattierte Kristallfacetten
  const V = makePoints(seed, 9);
  t.each((x, y) => {
    const v = voronoi(x, y, V);
    const lit = h2(seed, v.id, 5);
    // Gradient innerhalb der Facette entlang einer Zufallsrichtung
    const ang = h2(seed, v.id, 6) * Math.PI * 2;
    const g = ((x - v.cx) * Math.cos(ang) + (y - v.cy) * Math.sin(ang)) / 14;
    let c = lerpRamp(rp.slice(1, 5), lit * 0.8 + g * 0.3 + 0.1);
    if (v.edge < 1.1) c = rp[5] || rp[4];
    t.set(x, y, c);
  });
};
function knit(t, rp, seed) { // Strickmuster: V-Maschen 4×4
  t.each((x, y) => {
    const cx = x % 4, cy = y % 4, col = Math.floor(x / 4), row = Math.floor(y / 4);
    const half = cx < 2 ? cx : 3 - cx; // 0..1
    const v = (cy - half * 0.5) / 4;
    let c = lerpRamp(rp, 0.75 - v * 0.6 + (h2(seed, col, row) - 0.5) * 0.12);
    if (cx === 1 || cx === 2) { if (cy === 3) c = shade(c, 0.72); }
    if (cx === 0 || cx === 3) c = shade(c, 0.9);
    t.set(x, y, c);
  });
}
function crossSprite(fn) { return (t) => fn(t); } // transparenter Hintergrund (Alpha 0)

// ---------- Kacheldefinitionen (Namen = Schnittstelle zu blocks.js) ----------
export const TILE_DEFS = [
  ['grass_top', (t) => {
    t.each((x, y) => t.set(x, y, lerpRamp(PAL.grass.slice(1, 5), fbm(x, y, 21) * 1.1 - 0.05)));
    // Kleeblätter-Büschel: drei runde Blättchen
    for (let i = 0; i < 9; i++) {
      const cx = h2(22, i, 1) * N, cy = h2(22, i, 2) * N;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1.3]]) t.disc(cx + ox * 1.4, cy + oy * 1.2, 1.3, (x, y, d) => t.set(x, y, d < 0.5 ? PAL.grass[5] : PAL.grass[4]));
      t.set(cx, cy + 1, PAL.grass[1]);
    }
    for (let i = 0; i < 4; i++) { const cx = h2(23, i, 1) * N, cy = h2(23, i, 2) * N; t.set(cx, cy, [246, 236, 210]); t.set(cx + 1, cy, [246, 236, 210]); t.set(cx, cy + 1, [246, 236, 210]); t.set(cx + 1, cy + 1, [240, 196, 80]); }
    for (let i = 0; i < 40; i++) t.set(h2(24, i, 1) * N, h2(24, i, 2) * N, PAL.grass[0]);
  }],
  ['dirt', (t) => earthFill(t, 31)],
  ['grass_side', (t) => {
    earthFill(t, 31);
    turfCap(t, 33, PAL.grass.slice(1, 6), 7, 1.6, PAL.grass[5]);
    for (let i = 0; i < 5; i++) { // Wurzelfäden
      const x = h2(34, i, 1) * N | 0; let y = 9 + (h2(34, i, 2) * 3 | 0);
      for (let k = 0; k < 4; k++) t.set(x + (k > 1 ? 1 : 0), y + k, PAL.earth[5], 0.9);
    }
  }],
  ['stone', (t) => stoneFill(t, 14)],
  ['sand', (t) => {
    t.each((x, y) => {
      const ripple = Math.sin((x * 0.5 + y * 2 + vnoise(x, y, 16, 41) * 7) * Math.PI * 2 / 8);
      t.set(x, y, lerpRamp(PAL.sand.slice(1), 0.5 + ripple * 0.2 + (fbm(x, y, 42, [8, 4]) - 0.5) * 0.4));
    });
    for (let i = 0; i < 18; i++) t.set(h2(43, i, 1) * N, h2(43, i, 2) * N, PAL.sand[0]);
    for (let i = 0; i < 8; i++) t.set(h2(44, i, 1) * N, h2(44, i, 2) * N, [255, 250, 235]);
  }],
  ['water', (t) => {
    t.each((x, y) => t.set(x, y, lerpRamp(PAL.water.slice(0, 4), fbm(x, y, 51) * 1.2 - 0.1), 0.74));
    for (let i = 0; i < 9; i++) { // Wellenbögen
      const cx = h2(52, i, 1) * N, cy = h2(52, i, 2) * N, w = 3 + h2(52, i, 3) * 3;
      for (let dx = -w; dx <= w; dx++) {
        const y = cy - Math.round(Math.cos((dx / w) * Math.PI / 2) * 1.6);
        t.set(cx + dx, y, Math.abs(dx) < w * 0.5 ? PAL.water[5] : PAL.water[4], 0.82);
      }
    }
  }],
  ['log_side', (t) => {
    const V = makePoints(61, 10, 1, 0.28); // gestreckte Borkenplatten
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      let c = lerpRamp(PAL.bark.slice(1), 0.35 + h2(61, v.id, 3) * 0.45 + (vnoise(x, y, 4, 62) - 0.5) * 0.25);
      if (v.edge < 1.0) c = PAL.bark[0];
      else if (v.edge < 1.8) c = shade(c, 0.85);
      t.set(x, y, c);
    });
  }],
  ['log_top', (t) => {
    t.each((x, y) => {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) + (vnoise(x, y, 8, 63) - 0.5) * 1.6;
      let c;
      if (d > 14.2) c = pick(PAL.bark, 0.5 + (h2(64, x, y) - 0.5) * 0.4);
      else if (d > 13.2) c = PAL.bark[0];
      else c = (Math.floor(d / 2.3) % 2) ? PAL.wood[3] : PAL.wood[4];
      if (d < 1.6) c = PAL.wood[1];
      t.set(x, y, c);
    });
    t.line(16, 16, 22, 26, PAL.wood[1]); // Trockenriss
  }],
  ['leaves', (t) => {
    // dunkle Laubtiefe mit Lücken, darüber runde Blätter mit Licht von oben
    t.each((x, y) => { if (fbm(x, y, 72, [8, 4]) > 0.36) t.set(x, y, lerpRamp(PAL.leaf.slice(0, 3), fbm(x, y, 73))); });
    for (let i = 0; i < 34; i++) {
      const cx = h2(71, i, 1) * N, cy = h2(71, i, 2) * N, ang = h2(71, i, 3) * Math.PI;
      const ca = Math.cos(ang), sa = Math.sin(ang), tone = h2(71, i, 4);
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const u = x * ca + y * sa, v = -x * sa + y * ca;
        if ((u * u) / 10 + (v * v) / 4.4 > 1) continue;
        const lit = 0.55 + tone * 0.3 - (y + 0.5) * 0.09;
        t.set(cx + x, cy + y, lerpRamp(PAL.leaf.slice(2), lit));
      }
    }
  }],
  ['pine_leaves', (t) => {
    t.each((x, y) => t.set(x, y, PAL.pine[0], 0)); // transparent Basis
    for (let i = 0; i < 30; i++) { // Nadel-Fischgräten
      const cx = h2(81, i, 1) * N, cy = h2(81, i, 2) * N, tone = h2(81, i, 3);
      for (let k = 0; k < 6; k++) {
        t.set(cx, cy + k, PAL.pine[1]);
        t.set(cx - 1 - (k % 2), cy + k - 1, PAL.pine[2 + (tone * 3 | 0)]);
        t.set(cx + 1 + (k % 2), cy + k - 1, PAL.pine[2 + (tone * 3 | 0)]);
        t.set(cx - 2, cy + k - 2, PAL.pine[3], k % 2 ? 1 : 0);
        t.set(cx + 2, cy + k - 2, PAL.pine[3], k % 2 ? 0 : 1);
      }
    }
    for (let i = 0; i < 8; i++) { const x = h2(82, i, 1) * N, y = h2(82, i, 2) * N; t.set(x, y, PAL.snow[4]); t.set(x + 1, y, PAL.snow[3]); }
  }],
  ['snow', (t) => {
    t.each((x, y) => t.set(x, y, lerpRamp(PAL.snow.slice(1), 0.45 + fbm(x, y, 91) * 0.6)));
    for (let i = 0; i < 10; i++) { const x = h2(92, i, 1) * N, y = h2(92, i, 2) * N; t.set(x, y, [255, 255, 255]); t.set(x + 1, y, PAL.snow[1]); }
  }],
  ['snow_side', (t) => {
    earthFill(t, 31);
    turfCap(t, 93, PAL.snow.slice(1), 9, 2.2, null);
    for (let i = 0; i < 4; i++) { const x = (h2(94, i, 1) * N) | 0; t.set(x, 11, PAL.snow[3]); t.set(x, 12, PAL.snow[2]); } // Tropfen
  }],
  ['ice', (t) => {
    t.each((x, y) => t.set(x, y, lerpRamp(PAL.ice, 0.3 + fbm(x, y, 101) * 0.5), 0.8));
    for (let k = 0; k < 3; k++) { // lange Bruchlinien
      const x0 = h2(102, k, 1) * N, y0 = h2(102, k, 2) * N, len = 14 + h2(102, k, 3) * 10;
      for (let s = 0; s < len; s++) { t.set(x0 + s, y0 + s * 0.55, PAL.ice[4], 0.95); t.set(x0 + s, y0 + s * 0.55 + 1, PAL.ice[1], 0.85); }
    }
    for (let i = 0; i < 12; i++) t.set(h2(103, i, 1) * N, h2(103, i, 2) * N, [255, 255, 255], 0.95);
  }],
  ['packed_ice', (t) => {
    const V = makePoints(111, 8);
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      t.set(x, y, v.edge < 1 ? PAL.ice[4] : lerpRamp(PAL.ice.slice(0, 4), 0.25 + h2(111, v.id, 3) * 0.5 - v.d1 / 30));
    });
  }],
  ['planks', (t) => {
    t.each((x, y) => {
      const board = y >> 3, off = [0, 13, 6, 20][board], seam = (x + off) % 32 === 0;
      const grain = Math.sin((x + off) * 0.45 + Math.sin(y * 1.3 + board) * 1.2 + board * 2);
      let c = lerpRamp(PAL.wood.slice(1, 5), 0.5 + grain * 0.18 + (h2(121, board, 0) - 0.5) * 0.35);
      if (y % 8 === 7) c = PAL.wood[0];
      else if (y % 8 === 0) c = shade(c, 1.1);
      if (seam) c = PAL.wood[0];
      t.set(x, y, c);
    });
    for (let b = 0; b < 4; b++) { // Nägel an den Brettenden
      const off = [0, 13, 6, 20][b];
      for (const nx of [(32 - off + 2) % 32, (32 - off - 3 + 32) % 32]) { t.set(nx, b * 8 + 3, PAL.metal[1]); t.set(nx, b * 8 + 2, PAL.metal[4]); }
    }
    t.bevel(1.05, 0.9);
  }],
  ['cobble', (t) => {
    const V = makePoints(131, 13);
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      if (v.edge < 1.3) { t.set(x, y, PAL.stone[0]); return; }
      const dx = x - v.cx, dy = y - v.cy; // kissenförmige Steine mit Licht von oben links
      const lit = 0.55 - (dx + dy) * 0.035 + (h2(131, v.id, 9) - 0.5) * 0.3 - v.d1 * 0.015;
      t.set(x, y, lerpRamp(PAL.stone, lit));
    });
  }],
  ['glass', (t) => { // Bleiglas mit Rautengitter
    t.each((x, y) => {
      const a = (x + y) % 16, b = (x - y + 64) % 16;
      if (a === 0 || b === 0) t.set(x, y, PAL.metal[3], 1);
      else t.set(x, y, mix([200, 226, 240], [170, 214, 236], ((x >> 3) + (y >> 3)) % 2 ? 1 : 0), 0.16);
    });
    for (let s = 0; s < 6; s++) { t.set(4 + s, 12 - s, [255, 255, 255], 0.6); t.set(20 + s, 28 - s, [255, 255, 255], 0.45); }
    for (let i = 0; i < N; i++) { t.set(i, 0, PAL.metal[2], 1); t.set(0, i, PAL.metal[2], 1); t.set(i, M, PAL.metal[0], 1); t.set(M, i, PAL.metal[0], 1); }
  }],
  ['crystal_purple', (t) => shardFill(t, 141, PAL.amethyst)],
  ['crystal_blue', (t) => shardFill(t, 142, PAL.azure)],
  ['lava', (t) => {
    const V = makePoints(151, 10);
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      const heat = Math.max(0, 1 - v.edge / 3.2) * 0.9 + fbm(x, y, 152) * 0.25;
      t.set(x, y, lerpRamp(PAL.lava, heat * 1.05 + 0.08));
    });
  }],
  ['gold_ore', oreTile(PAL.gold, 4, 3, 161, PAL.gold[0])],
  ['coal_ore', oreTile(PAL.coal, 5, 2.6, 162, PAL.coal[0])],
  ['iron_ore', oreTile(PAL.iron, 4, 2.6, 163, PAL.iron[0])],
  ['bedrock', (t) => {
    const V = makePoints(171, 12);
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      t.set(x, y, v.edge < 1.4 ? [14, 14, 18] : pick(PAL.basalt, h2(171, v.id, 2) * 0.9 + ((x - v.cx) < 0 ? 0.15 : 0)));
    });
  }],
  ['flower_red', crossSprite((t) => { // Tulpenkelch
    for (let y = 14; y < 32; y++) t.set(15 + (y > 24 ? 1 : 0), y, PAL.grass[2]);
    t.disc(11, 24, 3.2, (x, y, d) => { if (x < 15) t.set(x, y, d < 0.5 ? PAL.grass[4] : PAL.grass[3]); });
    t.disc(20, 21, 3, (x, y, d) => { if (x > 16) t.set(x, y, d < 0.5 ? PAL.grass[4] : PAL.grass[3]); });
    for (let y = 5; y < 15; y++) for (let x = 10; x < 22; x++) {
      const u = (x + 0.5 - 16) / 6, v = (y + 0.5 - 9) / 5.5;
      if (u * u + v * v > 1 || (y < 8 && (x === 13 || x === 16 || x === 19))) continue;
      t.set(x, y, u < -0.3 ? PAL.terra[4] : u > 0.4 ? [150, 30, 50] : [204, 52, 72]);
    }
  })],
  ['flower_yellow', crossSprite((t) => { // Sternblüte mit vielen Blättern
    for (let y = 16; y < 32; y++) t.set(16 - (y > 26 ? 1 : 0), y, PAL.grass[2]);
    t.line(16, 26, 11, 22, PAL.grass[3]); t.line(16, 24, 21, 20, PAL.grass[3]);
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5;
      for (let r = 2; r < 7; r++) t.set(16 + Math.cos(a) * r, 10 + Math.sin(a) * r, r > 5 ? [232, 172, 30] : [252, 214, 70]);
    }
    t.disc(16, 10, 2.2, (x, y, d) => t.set(x, y, d < 0.6 ? [140, 80, 30] : [180, 110, 40]));
  })],
  ['flower_blue', crossSprite((t) => { // Glockenblumen an gebogenem Stiel
    for (let y = 6; y < 32; y++) t.set(14 + Math.round(Math.sin(y / 8) * 2), y, PAL.grass[2]);
    const bells = [[18, 9], [11, 15], [19, 19]];
    for (const [bx, by] of bells) {
      t.line(14 + Math.round(Math.sin(by / 8) * 2), by - 2, bx, by - 1, PAL.grass[2]);
      for (let y = 0; y < 5; y++) for (let x = -y / 2 - 1; x <= y / 2 + 1; x++) t.set(bx + Math.round(x), by + y, y === 4 ? [60, 70, 170] : x < 0 ? [140, 160, 250] : [96, 112, 226]);
    }
  })],
  ['tall_grass', crossSprite((t) => {
    for (let b = 0; b < 9; b++) {
      const x0 = 3 + h2(181, b, 1) * 26, h = 12 + h2(181, b, 2) * 17, lean = (h2(181, b, 3) - 0.5) * 10;
      for (let s = 0; s < h; s++) {
        const f = s / h, x = x0 + lean * f * f;
        t.clip(Math.round(x), 31 - s, lerpRamp(PAL.grass.slice(1), 0.25 + f * 0.75));
        if (f < 0.5) t.clip(Math.round(x) + 1, 31 - s, PAL.grass[1]);
      }
      if (b % 3 === 0) { const x = Math.round(x0 + lean), y = 31 - Math.round(h); t.clip(x, y, PAL.sand[3]); t.clip(x, y - 1, PAL.sand[2]); t.clip(x + 1, y + 1, PAL.sand[3]); }
    }
  })],
  ['torch', crossSprite((t) => {
    for (let y = 13; y < 32; y++) { t.set(15, y, PAL.wood[2]); t.set(16, y, PAL.wood[1]); }
    for (let y = 13; y < 17; y++) { t.set(14, y, [200, 190, 160]); t.set(15, y, [230, 220, 190]); t.set(16, y, [190, 180, 150]); t.set(17, y, [170, 160, 130]); }
    for (let y = 3; y < 13; y++) for (let x = 11; x < 21; x++) { // Tropfenflamme
      const u = (x + 0.5 - 15.5) / 4, v = (y + 0.5 - 9.5) / 4, r = v < 0 ? u * u + (v * 0.6) ** 2 * 1.0 + Math.abs(v) * 0.4 : u * u + v * v;
      if (r > 1) continue;
      t.set(x, y, r < 0.25 ? [255, 250, 220] : r < 0.6 ? [255, 214, 90] : [250, 140, 40]);
    }
  })],
  ['brick', (t) => { // Korbgeflecht-Verband (wechselnd waagrecht/senkrecht)
    t.each((x, y) => {
      const cx = x >> 3, cy = y >> 3, horiz = (cx + cy) % 2 === 0;
      const lx = x % 8, ly = y % 8;
      const along = horiz ? ly : lx, across = horiz ? lx : ly;
      const brickIdx = cx * 7 + cy * 3 + (along >> 2);
      const mortar = along % 4 === 3 || across === 7;
      let c = mortar ? [196, 184, 168] : lerpRamp(PAL.terra.slice(1), 0.4 + h2(191, brickIdx, 1) * 0.5 + (h2(192, x, y) - 0.5) * 0.15);
      if (!mortar && (along % 4 === 0 || across === 0)) c = shade(c, 1.12);
      t.set(x, y, c);
    });
  }],
  ['birch_side', (t) => {
    t.each((x, y) => t.set(x, y, lerpRamp([[214, 208, 192], [232, 228, 214], [244, 241, 232]], fbm(x, y, 201, [16, 8]) * 1.2)));
    for (let i = 0; i < 14; i++) { // Lentizellen: dünne waagrechte Striche
      const x = h2(202, i, 1) * N, y = h2(202, i, 2) * N, w = 3 + h2(202, i, 3) * 6;
      for (let k = 0; k < w; k++) t.set(x + k, y, [70, 62, 56]);
    }
    for (let i = 0; i < 4; i++) { // abblätternde Rinde
      const x = h2(203, i, 1) * N, y = h2(203, i, 2) * N;
      for (let k = 0; k < 4; k++) { t.set(x + k, y, [196, 150, 110]); t.set(x + k, y + 1, [230, 196, 160]); }
    }
  }],
  ['fire', crossSprite((t) => {
    const flames = [[10, 16, 4, 11], [21, 15, 4, 12], [16, 8, 5, 18]];
    for (const [cx, cy, w, h] of flames) for (let y = cy - h; y < 32; y++) for (let x = cx - w; x <= cx + w; x++) {
      const v = (y - (cy - h)) / (32 - (cy - h)), half = w * Math.sin(Math.min(1, v * 1.4) * Math.PI / 2);
      const u = Math.abs(x + 0.5 - cx) / Math.max(0.5, half);
      if (u > 1) continue;
      const heat = (1 - u) * 0.6 + v * 0.5;
      t.set(x, y, heat > 0.8 ? [255, 246, 196] : heat > 0.55 ? [255, 196, 70] : [236, 96, 32], 0.96);
    }
  })],
  ['basalt', (t) => { // Säulenbasalt
    t.each((x, y) => {
      const col = Math.floor((x + (y >> 4) * 4) / 8), lx = (x + (y >> 4) * 4) % 8;
      let c = lerpRamp(PAL.basalt.slice(1), 0.3 + h2(211, col, y >> 4) * 0.5 + (vnoise(x, y, 4, 212) - 0.5) * 0.25);
      if (lx === 0) c = PAL.basalt[0]; else if (lx === 1) c = shade(c, 1.15);
      if (y % 16 === 15) c = PAL.basalt[0];
      t.set(x, y, c);
    });
  }],
  ['moss', (t) => {
    stoneFill(t, 14);
    t.each((x, y) => {
      const m = fbm(x, y, 221) + (1 - y / N) * 0.12;
      if (m > 0.55) t.set(x, y, lerpRamp(PAL.grass.slice(0, 4), (m - 0.55) * 3.2 + (h2(222, x, y) - 0.5) * 0.3));
      else if (m > 0.52) t.set(x, y, PAL.grass[0]);
    });
  }],
  ['chest_side', (t) => chest(t, false)],
  ['chest_front', (t) => chest(t, true)],
  ['chest_top', (t) => {
    t.each((x, y) => {
      const board = x >> 3, grain = Math.sin(y * 0.5 + board * 3 + Math.sin(x) * 0.6);
      let c = lerpRamp(PAL.wood.slice(0, 4), 0.5 + grain * 0.15 + (h2(231, board, 0) - 0.5) * 0.3);
      if (x % 8 === 7) c = PAL.bark[1];
      t.set(x, y, c);
    });
    for (const by of [4, 26]) for (let x = 0; x < N; x++) for (let y = by; y < by + 3; y++) t.set(x, y, y === by ? PAL.metal[4] : PAL.metal[2]);
    for (const by of [5, 27]) for (const x of [3, 15, 28]) t.set(x, by, PAL.metal[5]);
    t.bevel(1.08, 0.75);
  }],
  ['chest_open', (t) => {
    t.each((x, y) => {
      const rim = x < 3 || x > 28 || y < 3 || y > 28;
      t.set(x, y, rim ? pick(PAL.wood, 0.3) : lerpRamp([[30, 18, 10], [58, 38, 20]], (y - 3) / 26));
    });
    for (let i = 0; i < 14; i++) { const x = 6 + h2(241, i, 1) * 20, y = 14 + h2(241, i, 2) * 12; t.disc(x, y, 1.6, (px, py, d) => t.set(px, py, d < 0.5 ? PAL.gold[4] : PAL.gold[2])); }
  }],
  ['seagrass', crossSprite((t) => { // Bandtang mit Bläschen
    for (let b = 0; b < 4; b++) {
      const x0 = 6 + b * 6.5, h = 18 + h2(251, b, 1) * 12;
      for (let s = 0; s < h; s++) {
        const x = x0 + Math.sin(s / 5 + b) * 2;
        t.clip(Math.round(x), 31 - s, lerpRamp(PAL.leaf.slice(2), s / h));
        t.clip(Math.round(x) + 1, 31 - s, PAL.leaf[2]);
      }
    }
    for (const [x, y] of [[9, 6], [22, 10], [16, 3]]) { t.set(x, y, PAL.water[5], 0.9); t.set(x + 1, y, PAL.water[4], 0.8); }
  })],
  ['mushroom', crossSprite((t) => { // Pilzgruppe (groß + klein), Ockerkappen
    const cap = (cx, cy, r, stemH) => {
      for (let y = cy; y < cy + stemH; y++) for (let x = cx - 1; x <= cx + 1; x++) t.set(x, y, x === cx + 1 ? [206, 192, 168] : [236, 226, 206]);
      for (let y = cy - r; y <= cy; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        const u = (x + 0.5 - cx) / (r + 1.2), v = (y + 0.5 - cy) / r;
        if (u * u + v * v > 1) continue;
        t.set(x, y, y === cy ? [120, 70, 40] : u < -0.2 && v < -0.2 ? [232, 152, 84] : [196, 108, 52]);
      }
    };
    cap(13, 16, 6, 16); cap(23, 25, 3, 7);
    for (const [x, y] of [[10, 13], [15, 12], [12, 11]]) t.set(x, y, [250, 232, 196]);
  })],
  ['glow_mushroom', crossSprite((t) => { // drei Leuchtknollen an dünnen Stielen
    for (const [cx, top, r] of [[10, 12, 3], [17, 6, 4], [24, 15, 2.6]]) {
      for (let y = top + r; y < 32; y++) t.set(cx + Math.round(Math.sin(y / 4) * 0.8), y, [140, 196, 200]);
      t.disc(cx, top, r, (x, y, d) => t.set(x, y, d < 0.4 ? [230, 255, 250] : d < 0.75 ? [110, 240, 220] : [40, 170, 180]));
    }
  })],
  ['metal', crossSprite((t) => { // Zahnrad + Platten (Schrott)
    for (let y = 22; y < 31; y++) for (let x = 2; x < 16; x++) t.set(x, y, y === 22 ? PAL.metal[4] : pick(PAL.metal, 0.45 + (h2(261, x, y) - 0.5) * 0.15));
    for (let y = 25; y < 31; y++) for (let x = 14; x < 29; x++) t.set(x, y, y === 25 ? PAL.iron[3] : PAL.iron[1 + (h2(262, x, y) < 0.3 ? 1 : 0)]);
    t.disc(17, 15, 8.2, (x, y, d) => {
      const a = Math.atan2(y + 0.5 - 15, x + 0.5 - 17), tooth = Math.cos(a * 8) > 0.2;
      if (d > 0.78 && !tooth) return;
      if (d < 0.3) return; // Loch
      t.set(x, y, d < 0.42 ? PAL.metal[1] : (x < 17 && y < 15) ? PAL.metal[4] : PAL.metal[2]);
    });
  })],
  ['stone_bricks', (t) => {
    t.each((x, y) => {
      const row = y >> 3, off = row % 2 ? 8 : 0, bx = (x + off) >> 4, lx = (x + off) % 16, ly = y % 8;
      const mortar = ly === 7 || lx === 15;
      const chip = (lx === 0 || lx === 14) && (ly === 0 || ly === 6);
      let c = lerpRamp(PAL.stone.slice(2), 0.35 + h2(271, bx, row) * 0.35 + (vnoise(x, y, 4, 272) - 0.5) * 0.3);
      if (ly === 0 || lx === 0) c = shade(c, 1.12); else if (ly === 6 || lx === 14) c = shade(c, 0.85);
      t.set(x, y, mortar || chip ? PAL.stone[0] : c);
    });
  }],
  ['gravel', (t) => {
    const V = makePoints(281, 30);
    t.each((x, y) => {
      const v = voronoi(x, y, V);
      if (v.edge < 0.9) { t.set(x, y, PAL.earth[0]); return; }
      const tint = h2(281, v.id, 4);
      const base = tint < 0.33 ? PAL.stone : tint < 0.66 ? PAL.earth : PAL.sand;
      t.set(x, y, lerpRamp(base.slice(1, 5), 0.5 - (x - v.cx + y - v.cy) * 0.08 + (h2(281, v.id, 5) - 0.5) * 0.4));
    });
  }],
  ['wool_white', (t) => knit(t, ramp('#bfc4cc', '#dadde2', '#eef0f2', '#fafbfc'), 291)],
  ['wool_red', (t) => knit(t, ramp('#6e1a24', '#9a2a34', '#c03e44', '#d8605c'), 292)],
  ['wool_blue', (t) => knit(t, ramp('#1d2b66', '#2a3f8f', '#3a58b6', '#5b7bd2'), 293)],
  ['crystal_ore', oreTile(PAL.amethyst, 5, 2.6, 301, PAL.amethyst[0])],
  ['lamp', (t) => { // Eisenlaterne mit rundem Glühkern
    t.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16);
      let c = lerpRamp([[255, 252, 230], [255, 226, 140], [246, 170, 70], [190, 110, 50]], d / 15);
      const frame = x < 3 || y < 3 || x > 28 || y > 28;
      if (frame) c = (x + y) % 2 ? PAL.basalt[2] : PAL.basalt[3];
      t.set(x, y, c);
    });
    for (const [cx, cy] of [[3, 3], [28, 3], [3, 28], [28, 28]]) t.disc(cx + 0.5, cy + 0.5, 2.6, (x, y, d) => t.set(x, y, d < 0.5 ? PAL.metal[4] : PAL.basalt[1]));
  }],
];

function chest(t, front) {
  t.each((x, y) => {
    const board = y >> 3, grain = Math.sin(x * 0.4 + board * 2 + Math.sin(y) * 0.6);
    let c = lerpRamp(PAL.wood.slice(0, 4), 0.5 + grain * 0.15 + (h2(311, board, 0) - 0.5) * 0.3);
    if (y % 8 === 7) c = PAL.bark[1];
    t.set(x, y, c);
  });
  for (let y = 0; y < N; y++) for (const bx of [3, 26]) for (let x = bx; x < bx + 3; x++) t.set(x, y, x === bx ? PAL.metal[4] : PAL.metal[2]);
  for (let x = 0; x < N; x++) { t.set(x, 11, PAL.bark[0]); t.set(x, 12, PAL.wood[4]); } // Deckelfuge
  if (front) {
    for (let y = 9; y < 19; y++) for (let x = 12; x < 20; x++) {
      const edge = x === 12 || x === 19 || y === 9 || y === 18;
      t.set(x, y, edge ? PAL.gold[0] : (x < 15 && y < 13) ? PAL.gold[4] : PAL.gold[2]);
    }
    t.set(15, 13, PAL.coal[0]); t.set(16, 13, PAL.coal[0]); t.set(15, 14, PAL.coal[0]); t.set(16, 14, PAL.coal[0]); t.set(15, 15, PAL.coal[0]); t.set(16, 15, PAL.coal[0]); t.set(15, 16, PAL.coal[1]);
  }
  t.bevel(1.08, 0.75);
}

// Rendert eine Kachel in ein ImageData-kompatibles Uint8ClampedArray (für Canvas).
export function renderTile(draw) {
  const t = canvasTile();
  draw(t);
  const out = new Uint8ClampedArray(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = t.data[i * 4]; out[i * 4 + 1] = t.data[i * 4 + 1]; out[i * 4 + 2] = t.data[i * 4 + 2];
    out[i * 4 + 3] = Math.round(t.data[i * 4 + 3] * 255);
  }
  return out;
}
