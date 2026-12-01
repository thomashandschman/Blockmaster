// Blockdefinitionen, prozedurale Pixel-Texturen (eigener Stil) und Item-Icons.
import { mulberry32 } from './noise.js';

export const TILE = 16, ATLAS_TILES = 16, ATLAS_PX = TILE * ATLAS_TILES;

// ---------- Texturen ----------
const tiles = {};        // name -> index
const tileColor = [];    // index -> [r,g,b] Durchschnittsfarbe (für Partikel)
export const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = atlasCanvas.height = ATLAS_PX;
const actx = atlasCanvas.getContext('2d');

const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
function rgba(c, a = 1) { return `rgba(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])},${a})`; }
function vary(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }

function makeTile(name, seed, draw) {
  const idx = Object.keys(tiles).length;
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const ctx = c.getContext('2d');
  const rnd = mulberry32(seed);
  const P = (x, y, col, a = 1) => { ctx.fillStyle = rgba(col, a); ctx.fillRect(x, y, 1, 1); };
  draw(P, rnd, ctx);
  actx.drawImage(c, (idx % ATLAS_TILES) * TILE, Math.floor(idx / ATLAS_TILES) * TILE);
  const d = ctx.getImageData(0, 0, TILE, TILE).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  tileColor[idx] = n ? [r / n, g / n, b / n] : [200, 200, 200];
  tiles[name] = idx;
  return idx;
}
const fillNoise = (P, rnd, base, v, a = 1) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P(x, y, vary(base, 1 + (rnd() - 0.5) * v), a);
};

makeTile('grass_top', 11, (P, r) => {
  fillNoise(P, r, [92, 158, 64], 0.28);
  for (let i = 0; i < 18; i++) P(r() * 16 | 0, r() * 16 | 0, [128, 190, 86]);
  for (let i = 0; i < 10; i++) P(r() * 16 | 0, r() * 16 | 0, [64, 118, 46]);
});
const dirt = (P, r) => {
  fillNoise(P, r, [128, 92, 64], 0.3);
  for (let i = 0; i < 14; i++) P(r() * 16 | 0, r() * 16 | 0, [92, 64, 44]);
  for (let i = 0; i < 6; i++) P(r() * 16 | 0, r() * 16 | 0, [160, 128, 96]);
};
makeTile('dirt', 12, dirt);
makeTile('grass_side', 13, (P, r) => {
  dirt(P, r);
  for (let x = 0; x < 16; x++) {
    const d = 3 + (r() * 3 | 0);
    for (let y = 0; y < d; y++) P(x, y, vary([92, 158, 64], 1 + (r() - 0.5) * 0.3));
  }
});
const stone = (P, r) => {
  fillNoise(P, r, [126, 127, 132], 0.16);
  for (let i = 0; i < 5; i++) {
    let x = r() * 16 | 0, y = r() * 16 | 0;
    for (let k = 0; k < 4; k++) { P(x & 15, y & 15, [100, 101, 108]); x += r() < 0.5 ? 1 : 0; y += 1; }
  }
};
makeTile('stone', 14, stone);
makeTile('sand', 15, (P, r) => { fillNoise(P, r, [222, 206, 152], 0.12); for (let i = 0; i < 10; i++) P(r() * 16 | 0, r() * 16 | 0, [196, 178, 124]); });
makeTile('water', 16, (P, r) => {
  fillNoise(P, r, [44, 108, 206], 0.14, 0.72);
  for (let i = 0; i < 6; i++) { const y = r() * 16 | 0, x = r() * 12 | 0; for (let k = 0; k < 4; k++) P(x + k, y, [110, 170, 240], 0.8); }
});
makeTile('log_side', 17, (P, r) => {
  for (let x = 0; x < 16; x++) {
    const f = (x % 4 === 0) ? 0.72 : 1 + (r() - 0.5) * 0.15;
    for (let y = 0; y < 16; y++) P(x, y, vary([106, 78, 50], f * (1 + (r() - 0.5) * 0.12)));
  }
});
makeTile('log_top', 18, (P) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    const c = d > 6.5 ? [106, 78, 50] : ((d | 0) % 2 ? [170, 134, 86] : [150, 116, 72]);
    P(x, y, c);
  }
});
makeTile('leaves', 19, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (r() < 0.14) continue;
    P(x, y, vary([56, 128, 50], 1 + (r() - 0.5) * 0.45));
  }
});
makeTile('pine_leaves', 20, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (r() < 0.12) continue;
    P(x, y, r() < 0.12 ? [236, 244, 250] : vary([40, 92, 70], 1 + (r() - 0.5) * 0.4));
  }
});
makeTile('snow', 21, (P, r) => { fillNoise(P, r, [242, 246, 252], 0.06); for (let i = 0; i < 8; i++) P(r() * 16 | 0, r() * 16 | 0, [214, 226, 240]); });
makeTile('snow_side', 22, (P, r) => {
  dirt(P, r);
  for (let x = 0; x < 16; x++) { const d = 3 + (r() * 3 | 0); for (let y = 0; y < d; y++) P(x, y, vary([242, 246, 252], 1 - r() * 0.06)); }
});
makeTile('ice', 23, (P, r) => {
  fillNoise(P, r, [150, 198, 246], 0.08, 0.78);
  for (let i = 0; i < 4; i++) { let x = r() * 16 | 0, y = r() * 16 | 0; for (let k = 0; k < 5; k++) P((x + k) & 15, (y + k) & 15, [230, 244, 255], 0.9); }
});
makeTile('packed_ice', 24, (P, r) => {
  fillNoise(P, r, [128, 172, 232], 0.1);
  for (let i = 0; i < 5; i++) { let x = r() * 16 | 0, y = r() * 16 | 0; for (let k = 0; k < 6; k++) P((x + k) & 15, (y - k) & 15, [196, 224, 250]); }
});
makeTile('planks', 25, (P, r) => {
  for (let y = 0; y < 16; y++) {
    const row = y >> 2, off = (row * 5) % 16;
    for (let x = 0; x < 16; x++) {
      let c = vary([178, 136, 84], 1 + (r() - 0.5) * 0.12);
      if (y % 4 === 3) c = [116, 86, 52];
      if ((x + off) % 16 === 0) c = [128, 96, 58];
      P(x, y, c);
    }
  }
});
makeTile('cobble', 26, (P, r) => {
  fillNoise(P, r, [110, 110, 116], 0.1);
  for (let i = 0; i < 9; i++) {
    const x0 = r() * 13 | 0, y0 = r() * 13 | 0, w = 3 + (r() * 3 | 0), h = 3 + (r() * 2 | 0);
    const c = vary([142, 142, 148], 1 + (r() - 0.5) * 0.25);
    for (let y = y0; y < Math.min(16, y0 + h); y++) for (let x = x0; x < Math.min(16, x0 + w); x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      P(x, y, edge ? [84, 84, 90] : c);
    }
  }
});
makeTile('glass', 27, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = x === 0 || y === 0 || x === 15 || y === 15;
    if (edge) P(x, y, [220, 236, 246], 0.95);
    else if ((x - y === 3 || x - y === 4) && x < 10) P(x, y, [255, 255, 255], 0.7);
    else P(x, y, [190, 220, 240], 0.12);
  }
});
const crystal = (base, hi) => (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const f = ((x + y) % 7 === 0 || (x - y + 16) % 9 === 0) ? 1.35 : 1 + (r() - 0.5) * 0.2;
    P(x, y, vary(base, f));
  }
  for (let i = 0; i < 6; i++) P(r() * 16 | 0, r() * 16 | 0, hi);
};
makeTile('crystal_purple', 28, crystal([168, 84, 236], [250, 220, 255]));
makeTile('crystal_blue', 29, crystal([70, 186, 250], [220, 250, 255]));
makeTile('lava', 30, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const v = r();
    P(x, y, v < 0.15 ? [255, 236, 120] : v < 0.6 ? [250, 128, 30] : [214, 70, 16]);
  }
});
const ore = (c, sz) => (P, r) => {
  stone(P, r);
  for (let i = 0; i < 5; i++) {
    const x = 1 + (r() * 12 | 0), y = 1 + (r() * 12 | 0);
    for (let k = 0; k < sz; k++) P(x + (r() * 3 | 0), y + (r() * 3 | 0), vary(c, 1 + (r() - 0.5) * 0.3));
  }
};
makeTile('gold_ore', 31, ore([246, 204, 60], 5));
makeTile('coal_ore', 32, ore([36, 36, 40], 5));
makeTile('iron_ore', 33, ore([214, 170, 140], 4));
makeTile('bedrock', 34, (P, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P(x, y, r() < 0.5 ? [40, 40, 44] : [86, 86, 92]); });
const plant = (stem, bloom) => (P, r) => {
  for (let y = 7; y < 16; y++) P(7, y, stem);
  P(6, 11, stem); P(5, 10, stem); P(8, 12, stem); P(9, 11, stem);
  if (bloom) {
    for (let y = 2; y < 7; y++) for (let x = 5; x < 10; x++) {
      const d = Math.abs(x - 7) + Math.abs(y - 4);
      if (d <= 2) P(x, y, d === 0 ? [250, 220, 80] : bloom);
    }
  }
};
makeTile('flower_red', 35, plant([60, 130, 50], [222, 46, 52]));
makeTile('flower_yellow', 36, plant([60, 130, 50], [250, 214, 50]));
makeTile('flower_blue', 59, plant([60, 130, 50], [80, 120, 240]));
makeTile('tall_grass', 37, (P, r) => {
  for (let b = 0; b < 7; b++) {
    let x = 1 + (r() * 14 | 0); const h = 6 + (r() * 9 | 0);
    for (let y = 15; y > 15 - h; y--) { P(x, y, vary([84, 156, 60], 1 + (r() - 0.5) * 0.3)); if (r() < 0.2) x += r() < 0.5 ? -1 : 1; x = Math.max(0, Math.min(15, x)); }
  }
});
makeTile('torch', 38, (P) => {
  for (let y = 7; y < 16; y++) { P(7, y, [120, 86, 50]); P(8, y, [96, 66, 38]); }
  P(7, 6, [255, 200, 60]); P(8, 6, [255, 200, 60]); P(7, 5, [255, 240, 150]); P(8, 5, [255, 160, 40]);
  P(7, 4, [255, 250, 200]); P(6, 6, [255, 130, 30]); P(9, 6, [255, 130, 30]);
});
makeTile('brick', 39, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const row = y >> 2, off = row % 2 ? 4 : 0;
    const mortar = y % 4 === 3 || (x + off) % 8 === 7;
    P(x, y, mortar ? [196, 190, 180] : vary([168, 72, 56], 1 + (r() - 0.5) * 0.2));
  }
});
makeTile('birch_side', 40, (P, r) => {
  fillNoise(P, r, [226, 224, 214], 0.06);
  for (let i = 0; i < 7; i++) { const y = r() * 16 | 0, x = r() * 13 | 0, w = 2 + (r() * 3 | 0); for (let k = 0; k < w; k++) P(x + k, y, [40, 40, 36]); }
});
makeTile('fire', 41, (P, r) => {
  for (let x = 0; x < 16; x++) {
    const h = 6 + (r() * 9 | 0);
    for (let y = 15; y > 15 - h; y--) {
      const t = (15 - y) / h;
      P(x, y, t < 0.4 ? [255, 236, 120] : t < 0.75 ? [255, 150, 30] : [220, 60, 20], 0.95);
    }
  }
});
makeTile('basalt', 42, (P, r) => { fillNoise(P, r, [62, 64, 78], 0.18); for (let y = 0; y < 16; y += 5) for (let x = 0; x < 16; x++) if (r() < 0.6) P(x, y, [46, 48, 60]); });
makeTile('moss', 43, (P, r) => { stone(P, r); for (let i = 0; i < 90; i++) P(r() * 16 | 0, r() * 16 | 0, vary([84, 132, 64], 1 + (r() - 0.5) * 0.3)); });
const chestSide = (front) => (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let c = vary([150, 102, 46], 1 + (r() - 0.5) * 0.14);
    if (x === 0 || x === 15 || y === 0 || y === 15) c = [86, 58, 26];
    if (y === 6) c = [86, 58, 26];
    P(x, y, c);
  }
  if (front) for (let y = 5; y < 10; y++) for (let x = 6; x < 10; x++) P(x, y, (x === 6 || x === 9 || y === 5 || y === 9) ? [150, 110, 20] : [250, 210, 70]);
};
makeTile('chest_side', 44, chestSide(false));
makeTile('chest_front', 45, chestSide(true));
makeTile('chest_top', 46, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P(x, y, (x === 0 || x === 15 || y === 0 || y === 15) ? [86, 58, 26] : vary([160, 110, 52], 1 + (r() - 0.5) * 0.14));
});
makeTile('chest_open', 47, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P(x, y, (x < 2 || x > 13 || y < 2 || y > 13) ? [120, 82, 38] : [40, 26, 12]);
});
makeTile('seagrass', 48, (P, r) => {
  for (let b = 0; b < 5; b++) {
    let x = 2 + (r() * 12 | 0);
    for (let y = 15; y > 1 + (r() * 5 | 0); y--) { P(x, y, vary([48, 140, 92], 1 + (r() - 0.5) * 0.3)); if (y % 4 === 0) x += r() < 0.5 ? -1 : 1; x = Math.max(0, Math.min(15, x)); }
  }
});
makeTile('mushroom', 49, (P) => {
  for (let y = 9; y < 16; y++) { P(7, y, [236, 226, 210]); P(8, y, [220, 210, 196]); }
  for (let y = 4; y < 9; y++) for (let x = 3; x < 13; x++) if (Math.abs(x - 7.5) <= (y - 2.5)) P(x, y, [206, 40, 40]);
  P(5, 7, [255, 255, 255]); P(9, 6, [255, 255, 255]); P(7, 5, [255, 255, 255]); P(11, 8, [255, 255, 255]);
});
makeTile('glow_mushroom', 50, (P) => {
  for (let y = 9; y < 16; y++) { P(7, y, [180, 220, 230]); P(8, y, [160, 200, 220]); }
  for (let y = 4; y < 9; y++) for (let x = 3; x < 13; x++) if (Math.abs(x - 7.5) <= (y - 2.5)) P(x, y, [60, 220, 220]);
  P(5, 7, [220, 255, 255]); P(9, 6, [220, 255, 255]);
});
makeTile('metal', 51, (P, r) => {
  // Haufen Metallschrott (Sprite)
  const parts = [[2, 11, 6, 3], [7, 10, 7, 4], [4, 7, 5, 4], [9, 6, 4, 4], [3, 13, 11, 3]];
  for (const [x0, y0, w, h] of parts) {
    const c = r() < 0.5 ? [168, 172, 180] : [140, 120, 104];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P(x, y, (y === y0) ? vary(c, 1.25) : vary(c, 1 + (r() - 0.5) * 0.2));
  }
  P(10, 6, [230, 230, 236]); P(5, 7, [230, 230, 236]);
});
makeTile('stone_bricks', 52, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const off = (y >> 3) % 2 ? 8 : 0;
    const mortar = y % 8 === 7 || (x + off) % 16 === 15;
    P(x, y, mortar ? [86, 86, 92] : vary([140, 140, 146], 1 + (r() - 0.5) * 0.12));
  }
});
makeTile('gravel', 53, (P, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P(x, y, vary(r() < 0.5 ? [130, 124, 120] : [100, 94, 92], 1 + (r() - 0.5) * 0.3)); });
makeTile('wool_white', 54, (P, r) => fillNoise(P, r, [232, 232, 228], 0.08));
makeTile('wool_red', 55, (P, r) => fillNoise(P, r, [180, 44, 44], 0.1));
makeTile('wool_blue', 56, (P, r) => fillNoise(P, r, [50, 80, 180], 0.1));
makeTile('crystal_ore', 57, ore([190, 110, 250], 4));
makeTile('lamp', 58, (P, r) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || y === 7;
    P(x, y, edge ? [120, 90, 50] : vary([255, 220, 140], 1 + (r() - 0.5) * 0.15));
  }
});

export const atlasTileColor = tileColor;

// ---------- Blöcke ----------
// group: 'opaque' (beleuchtet), 'trans' (durchsichtig), 'glow' (leuchtet selbst)
export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, LOG: 6, LEAVES: 7, SNOWGRASS: 8, ICE: 9,
  PACKED_ICE: 10, PLANKS: 11, COBBLE: 12, GLASS: 13, CRYSTAL: 14, CRYSTAL_BLUE: 15, LAVA: 16, GOLD_ORE: 17,
  COAL_ORE: 18, IRON_ORE: 19, BEDROCK: 20, FLOWER_RED: 21, FLOWER_YELLOW: 22, TALL_GRASS: 23, TORCH: 24,
  BRICK: 25, SNOW: 26, BIRCH_LOG: 27, MUSHROOM: 28, FIRE: 29, BASALT: 30, MOSS: 31, PINE_LEAVES: 32,
  CHEST: 33, CHEST_OPEN: 34, SEAGRASS: 35, GLOW_MUSHROOM: 36, METAL: 37, STONE_BRICKS: 38, GRAVEL: 39,
  WOOL_WHITE: 40, WOOL_RED: 41, WOOL_BLUE: 42, CRYSTAL_ORE: 43, LAMP: 44, FLOWER_BLUE: 45,
};

const T = (n) => tiles[n];
export const BLOCKS = [];
function def(id, name, opt) {
  const tex = opt.tex;
  const faces = Array.isArray(tex) ? tex.map(T) : [T(tex), T(tex), T(tex)]; // [top, bottom, side]
  BLOCKS[id] = Object.assign({
    id, name, solid: true, occludes: true, transparent: false, liquid: false, cross: false,
    group: 'opaque', hardness: 1, drop: id, tool: 'any', creative: true,
  }, opt, { faces });
}
def(B.AIR, 'Luft', { tex: 'glass', solid: false, occludes: false, transparent: true, creative: false });
def(B.GRASS, 'Grasblock', { tex: ['grass_top', 'dirt', 'grass_side'], hardness: 0.6, drop: B.DIRT });
def(B.DIRT, 'Erde', { tex: 'dirt', hardness: 0.5 });
def(B.STONE, 'Stein', { tex: 'stone', hardness: 1.6, drop: B.COBBLE, tool: 'pick' });
def(B.SAND, 'Sand', { tex: 'sand', hardness: 0.5 });
def(B.WATER, 'Wasser', { tex: 'water', solid: false, occludes: false, transparent: true, liquid: true, group: 'trans', hardness: -1, creative: false });
def(B.LOG, 'Holzstamm', { tex: ['log_top', 'log_top', 'log_side'], hardness: 1.2 });
def(B.LEAVES, 'Laub', { tex: 'leaves', occludes: false, transparent: true, hardness: 0.2 });
def(B.SNOWGRASS, 'Schneeerde', { tex: ['snow', 'dirt', 'snow_side'], hardness: 0.6, drop: B.DIRT });
def(B.ICE, 'Eis', { tex: 'ice', occludes: false, transparent: true, group: 'trans', hardness: 0.5 });
def(B.PACKED_ICE, 'Packeis', { tex: 'packed_ice', hardness: 0.8 });
def(B.PLANKS, 'Holzbretter', { tex: 'planks', hardness: 1.0 });
def(B.COBBLE, 'Bruchstein', { tex: 'cobble', hardness: 1.8, tool: 'pick' });
def(B.GLASS, 'Glas', { tex: 'glass', occludes: false, transparent: true, group: 'trans', hardness: 0.3 });
def(B.CRYSTAL, 'Lila Kristall', { tex: 'crystal_purple', group: 'glow', hardness: 1.4, tool: 'pick' });
def(B.CRYSTAL_BLUE, 'Blauer Kristall', { tex: 'crystal_blue', group: 'glow', hardness: 1.4, tool: 'pick' });
def(B.LAVA, 'Lava', { tex: 'lava', solid: false, liquid: true, group: 'glow', hardness: -1, creative: false });
def(B.GOLD_ORE, 'Golderz', { tex: 'gold_ore', hardness: 2.5, tool: 'pick' });
def(B.COAL_ORE, 'Kohleerz', { tex: 'coal_ore', hardness: 2.0, tool: 'pick' });
def(B.IRON_ORE, 'Eisenerz', { tex: 'iron_ore', hardness: 2.5, tool: 'pick' });
def(B.BEDROCK, 'Grundgestein', { tex: 'bedrock', hardness: -1, creative: false });
def(B.FLOWER_RED, 'Rote Blume', { tex: 'flower_red', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.FLOWER_YELLOW, 'Gelbe Blume', { tex: 'flower_yellow', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.FLOWER_BLUE, 'Blaue Blume', { tex: 'flower_blue', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.TALL_GRASS, 'Hohes Gras', { tex: 'tall_grass', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.TORCH, 'Fackel', { tex: 'torch', solid: false, occludes: false, transparent: true, cross: true, group: 'glow', hardness: 0 });
def(B.BRICK, 'Ziegel', { tex: 'brick', hardness: 2, tool: 'pick' });
def(B.SNOW, 'Schneeblock', { tex: 'snow', hardness: 0.3 });
def(B.BIRCH_LOG, 'Birkenstamm', { tex: ['log_top', 'log_top', 'birch_side'], hardness: 1.2 });
def(B.MUSHROOM, 'Pilz', { tex: 'mushroom', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.FIRE, 'Feuer', { tex: 'fire', solid: false, occludes: false, transparent: true, cross: true, group: 'glow', hardness: 0, drop: 0, creative: false });
def(B.BASALT, 'Dunkelstein', { tex: 'basalt', hardness: 2, tool: 'pick' });
def(B.MOSS, 'Moosstein', { tex: 'moss', hardness: 1.4, tool: 'pick' });
def(B.PINE_LEAVES, 'Tannennadeln', { tex: 'pine_leaves', occludes: false, transparent: true, hardness: 0.2 });
def(B.CHEST, 'Schatztruhe', { tex: ['chest_top', 'chest_top', 'chest_side'], front: T('chest_front'), hardness: 1.5 });
def(B.CHEST_OPEN, 'Offene Truhe', { tex: ['chest_open', 'chest_top', 'chest_side'], hardness: 1.5, drop: B.PLANKS, creative: false });
def(B.SEAGRASS, 'Seegras', { tex: 'seagrass', solid: false, occludes: false, transparent: true, cross: true, hardness: 0 });
def(B.GLOW_MUSHROOM, 'Leuchtpilz', { tex: 'glow_mushroom', solid: false, occludes: false, transparent: true, cross: true, group: 'glow', hardness: 0 });
def(B.METAL, 'Metallschrott', { tex: 'metal', solid: false, occludes: false, transparent: true, cross: true, hardness: 0.3 });
def(B.STONE_BRICKS, 'Steinziegel', { tex: 'stone_bricks', hardness: 2, tool: 'pick' });
def(B.GRAVEL, 'Kies', { tex: 'gravel', hardness: 0.6 });
def(B.WOOL_WHITE, 'Weiße Wolle', { tex: 'wool_white', hardness: 0.4 });
def(B.WOOL_RED, 'Rote Wolle', { tex: 'wool_red', hardness: 0.4 });
def(B.WOOL_BLUE, 'Blaue Wolle', { tex: 'wool_blue', hardness: 0.4 });
def(B.CRYSTAL_ORE, 'Kristallerz', { tex: 'crystal_ore', hardness: 3, tool: 'pick', drop: B.CRYSTAL });
def(B.LAMP, 'Laterne', { tex: 'lamp', group: 'glow', hardness: 0.6 });

// ---------- Items (Waffen & Werkzeuge) ----------
export const ITEMS = {
  sword: { name: 'Schwert', type: 'sword', damage: 6, stack: 1 },
  crystal_sword: { name: 'Kristallschwert', type: 'sword', damage: 11, stack: 1 },
  trident: { name: 'Dreizack', type: 'trident', damage: 7, stack: 1 },
  pistol: { name: 'Pistole', type: 'pistol', damage: 8, stack: 1 },
  pickaxe: { name: 'Spitzhacke', type: 'pick', damage: 2, stack: 1 },
  ammo: { name: 'Munition', type: 'ammo', stack: 99 },
  potion: { name: 'Heiltrank', type: 'potion', stack: 16 },
};
export function itemName(id) {
  if (typeof id === 'number') return BLOCKS[id] ? BLOCKS[id].name : '?';
  return ITEMS[id] ? ITEMS[id].name : '?';
}
export function maxStack(id) { return typeof id === 'number' ? 64 : (ITEMS[id] ? ITEMS[id].stack : 1); }

// ---------- Icons ----------
const iconCache = new Map();
function tileRect(idx) { return [(idx % ATLAS_TILES) * TILE, Math.floor(idx / ATLAS_TILES) * TILE]; }

function blockIconCanvas(id) {
  const b = BLOCKS[id];
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  if (b.cross) {
    const [sx, sy] = tileRect(b.faces[0]);
    ctx.drawImage(atlasCanvas, sx, sy, 16, 16, 4, 4, 40, 40);
    return c;
  }
  const draw = (tileIdx, m, shadeA) => {
    const [sx, sy] = tileRect(tileIdx);
    ctx.setTransform(...m);
    ctx.drawImage(atlasCanvas, sx, sy, 16, 16, 0, 0, 16, 16);
    if (shadeA) { ctx.fillStyle = `rgba(0,0,0,${shadeA})`; ctx.fillRect(0, 0, 16, 16); }
  };
  draw(b.faces[0], [1.25, -0.625, 1.25, 0.625, 4, 12], 0);
  draw(b.front ?? b.faces[2], [1.25, 0.625, 0, 1.5, 4, 12], 0.22);
  draw(b.faces[2], [1.25, -0.625, 0, 1.5, 24, 22], 0.4);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}

function pixelIcon(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const ctx = c.getContext('2d');
  const P = (x, y, col) => { ctx.fillStyle = rgba(col); ctx.fillRect(x, y, 1, 1); };
  draw(P);
  const big = document.createElement('canvas'); big.width = big.height = 48;
  const b = big.getContext('2d'); b.imageSmoothingEnabled = false;
  b.drawImage(c, 0, 0, 48, 48);
  return big;
}

const swordIcon = (light, mid, dark) => pixelIcon((P) => {
  for (let t = 1; t <= 9; t++) { P(5 + t, 10 - t, light); P(5 + t, 11 - t, mid); P(4 + t, 10 - t, light); }
  P(15, 0, light);
  for (let t = 1; t <= 9; t++) P(6 + t, 11 - t, dark);
  [[2, 8], [3, 9], [4, 10], [5, 11], [6, 12]].forEach(([x, y]) => P(x, y, [120, 96, 40]));
  [[3, 8], [6, 11]].forEach(([x, y]) => P(x, y, [200, 168, 70]));
  [[3, 12], [2, 13], [1, 14]].forEach(([x, y]) => P(x, y, [110, 74, 40]));
  P(0, 15, [70, 50, 30]);
});
const ICON_DRAW = {
  sword: () => swordIcon([200, 240, 250], [70, 200, 220], [30, 110, 130]),
  crystal_sword: () => swordIcon([250, 220, 255], [180, 90, 240], [90, 40, 140]),
  trident: () => pixelIcon((P) => {
    for (let t = 0; t <= 8; t++) { P(2 + t, 13 - t, [40, 150, 150]); P(1 + t, 13 - t, [30, 110, 110]); }
    [[8, 3], [9, 4], [10, 5], [11, 6], [12, 7]].forEach(([x, y]) => P(x, y, [90, 220, 220]));
    [[9, 2], [10, 1], [11, 0], [11, 4], [12, 3], [13, 2], [14, 1], [13, 6], [14, 5], [15, 4]].forEach(([x, y]) => P(x, y, [150, 245, 245]));
    P(1, 14, [200, 170, 60]); P(0, 15, [200, 170, 60]);
  }),
  pistol: () => pixelIcon((P) => {
    for (let x = 3; x < 15; x++) for (let y = 5; y < 8; y++) P(x, y, y === 5 ? [190, 194, 200] : [130, 134, 142]);
    P(14, 4, [90, 90, 96]);
    for (let x = 4; x < 8; x++) for (let y = 8; y < 14; y++) P(x + (y > 10 ? -1 : 0), y, x === 4 ? [60, 50, 44] : [86, 70, 58]);
    P(9, 8, [70, 70, 76]); P(10, 9, [70, 70, 76]); P(9, 10, [70, 70, 76]); P(8, 10, [70, 70, 76]); P(9, 9, [40, 40, 44]);
  }),
  pickaxe: () => pixelIcon((P) => {
    for (let t = 0; t <= 9; t++) P(3 + t, 13 - t, [120, 84, 48]);
    P(2, 14, [90, 62, 36]);
    [[5, 3], [6, 2], [7, 2], [8, 2], [9, 2], [10, 3], [11, 3], [12, 4], [12, 5], [13, 6], [13, 7], [13, 8], [13, 9], [12, 10]].forEach(([x, y]) => P(x, y, [180, 190, 204]));
    [[6, 3], [7, 3], [11, 4], [12, 6], [12, 7]].forEach(([x, y]) => P(x, y, [120, 130, 146]));
  }),
  ammo: () => pixelIcon((P) => {
    for (const ox of [3, 7, 11]) {
      for (let y = 6; y < 14; y++) { P(ox, y, [196, 150, 60]); P(ox + 1, y, [236, 190, 80]); }
      P(ox, 5, [160, 160, 170]); P(ox + 1, 5, [200, 200, 210]); P(ox, 4, [170, 170, 180]); P(ox + 1, 4, [170, 170, 180]);
      P(ox, 13, [140, 100, 40]); P(ox + 1, 13, [140, 100, 40]);
    }
  }),
  potion: () => pixelIcon((P) => {
    for (let y = 1; y < 4; y++) { P(7, y, [150, 110, 70]); P(8, y, [150, 110, 70]); }
    for (let y = 4; y < 6; y++) { P(6, y, [220, 230, 240]); P(9, y, [220, 230, 240]); P(7, y, [230, 60, 90]); P(8, y, [230, 60, 90]); }
    for (let y = 6; y < 15; y++) for (let x = 3; x < 13; x++) {
      const d = Math.hypot(x - 7.5, y - 10);
      if (d < 4.8) P(x, y, d > 3.9 ? [220, 230, 240] : (x < 6 && y < 9 ? [255, 160, 190] : [222, 40, 80]));
    }
  }),
};

export function itemIcon(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  let c;
  if (typeof id === 'number') c = blockIconCanvas(id);
  else c = ICON_DRAW[id] ? ICON_DRAW[id]() : pixelIcon(() => {});
  const url = c.toDataURL();
  iconCache.set(id, url);
  return url;
}
export function itemIconCanvas(id) {
  if (typeof id === 'number') return blockIconCanvas(id);
  return ICON_DRAW[id] ? ICON_DRAW[id]() : pixelIcon(() => {});
}

export const CREATIVE_LIST = [
  'sword', 'crystal_sword', 'trident', 'pistol', 'pickaxe', 'ammo', 'potion',
  ...BLOCKS.filter((b) => b && b.creative).map((b) => b.id),
];
