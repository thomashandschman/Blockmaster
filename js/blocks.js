// Blockdefinitionen, prozedurale Pixel-Texturen (eigener Stil) und Item-Icons.

import { TILE, TILE_DEFS, renderTile } from './textures.js';

export { TILE };
export const ATLAS_TILES = 16, ATLAS_PX = TILE * ATLAS_TILES;

// ---------- Texturen (Paket "Wolkenland", siehe textures.js) ----------
const tiles = {};        // name -> index
const tileColor = [];    // index -> [r,g,b] Durchschnittsfarbe (für Partikel)
export const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = atlasCanvas.height = ATLAS_PX;
const actx = atlasCanvas.getContext('2d');

const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
function rgba(c, a = 1) { return `rgba(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])},${a})`; }

TILE_DEFS.forEach(([name, draw], idx) => {
  const px = renderTile(draw);
  actx.putImageData(new ImageData(px, TILE, TILE), (idx % ATLAS_TILES) * TILE, Math.floor(idx / ATLAS_TILES) * TILE);
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 100) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
  tileColor[idx] = n ? [r / n, g / n, b / n] : [200, 200, 200];
  tiles[name] = idx;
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
    ctx.drawImage(atlasCanvas, sx, sy, TILE, TILE, 4, 4, 40, 40);
    return c;
  }
  const draw = (tileIdx, m, shadeA) => {
    const [sx, sy] = tileRect(tileIdx);
    ctx.setTransform(...m);
    ctx.drawImage(atlasCanvas, sx, sy, TILE, TILE, 0, 0, 16, 16);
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
