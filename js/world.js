import * as THREE from 'three';
import { Noise, mulberry32, hash3, hashInt } from './noise.js';
import { B, BLOCKS, TILE, ATLAS_TILES, ATLAS_PX } from './blocks.js';

export const CS = 16, H = 80, SEA = 28;
export const WORLD_TYPES = {
  ice: { name: 'Eiswelt', icon: '❄️' },
  cave: { name: 'Höhlenwelt', icon: '⛏️' },
  forest: { name: 'Waldwelt', icon: '🌲' },
  meadow: { name: 'Wildwiesenwelt', icon: '🌼' },
};

const FACES = [
  { n: [1, 0, 0], o: [1, 0, 1], r: [0, 0, -1], u: [0, 1, 0], side: 2 },
  { n: [-1, 0, 0], o: [0, 0, 0], r: [0, 0, 1], u: [0, 1, 0], side: 2 },
  { n: [0, 1, 0], o: [0, 1, 1], r: [1, 0, 0], u: [0, 0, -1], side: 0 },
  { n: [0, -1, 0], o: [0, 0, 0], r: [1, 0, 0], u: [0, 0, 1], side: 1 },
  { n: [0, 0, 1], o: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], side: 2, front: true },
  { n: [0, 0, -1], o: [1, 0, 0], r: [-1, 0, 0], u: [0, 1, 0], side: 2 },
];
const AO_CURVE = [0.45, 0.65, 0.82, 1.0];

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.data = new Uint8Array(CS * CS * H);
    this.meshes = [];
    this.dirty = true;
    this.maxY = 0;
    this.coins = [];
    this.huts = [];
  }
}
const idx = (x, y, z) => (y * CS + z) * CS + x;

export class World {
  constructor(type, seed, scene, materials) {
    this.type = type; this.seed = seed | 0;
    this.scene = scene; this.mat = materials;
    this.n1 = new Noise(this.seed); this.n2 = new Noise(this.seed + 101); this.n3 = new Noise(this.seed + 202);
    this.chunks = new Map();
    this.edits = new Map();     // "cx,cz" -> Map(localIndex -> id)
    this.huts = [];
    this.onChunkLoaded = null; this.onChunkUnloaded = null;
  }

  // ---------- Zugriff ----------
  getChunk(cx, cz) { return this.chunks.get(cx + ',' + cz); }
  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= H) return B.AIR;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    const ch = this.chunks.get(cx + ',' + cz);
    if (!ch) return B.AIR;
    return ch.data[idx(x - cx * CS, y, z - cz * CS)];
  }
  isLoaded(x, z) { return !!this.getChunk(Math.floor(x / CS), Math.floor(z / CS)); }
  setBlock(x, y, z, id, record = true) {
    if (y < 0 || y >= H) return false;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    const ch = this.getChunk(cx, cz);
    const lx = x - cx * CS, lz = z - cz * CS;
    if (record) {
      const k = cx + ',' + cz;
      if (!this.edits.has(k)) this.edits.set(k, new Map());
      this.edits.get(k).set(idx(lx, y, lz), id);
    }
    if (!ch) return true;
    ch.data[idx(lx, y, lz)] = id;
    if (y > ch.maxY) ch.maxY = y;
    ch.dirty = true;
    const mark = (a, b) => { const c = this.getChunk(a, b); if (c) c.dirty = true; };
    if (lx === 0) mark(cx - 1, cz); if (lx === CS - 1) mark(cx + 1, cz);
    if (lz === 0) mark(cx, cz - 1); if (lz === CS - 1) mark(cx, cz + 1);
    return true;
  }
  exportEdits() {
    const out = [];
    for (const [k, m] of this.edits) for (const [i, id] of m) out.push(k + ',' + i + ',' + id);
    return out;
  }
  importEdits(list) {
    for (const s of list || []) {
      const [cx, cz, i, id] = s.split(',').map(Number);
      const k = cx + ',' + cz;
      if (!this.edits.has(k)) this.edits.set(k, new Map());
      this.edits.get(k).set(i, id);
    }
  }

  surfaceY(x, z) {
    for (let y = H - 1; y > 0; y--) { const b = BLOCKS[this.getBlock(x, y, z)]; if (b.solid || b.liquid) return y; }
    return 0;
  }

  // ---------- Generierung ----------
  heightAt(wx, wz) {
    const n1 = this.n1, n2 = this.n2;
    let h;
    if (this.type === 'ice') {
      const ridge = 1 - Math.abs(n2.noise2(wx / 150, wz / 150));
      h = 31 + n1.fbm2(wx / 90, wz / 90, 4) * 9 + Math.max(0, ridge - 0.55) * 70;
      h -= Math.max(0, n2.noise2(wx / 70 + 50, wz / 70) - 0.45) * 22;
    } else if (this.type === 'forest') {
      h = 32 + n1.fbm2(wx / 70, wz / 70, 4) * 9 + n2.noise2(wx / 22, wz / 22) * 1.5;
      h -= Math.max(0, n2.noise2(wx / 80 + 9, wz / 80) - 0.42) * 26;
    } else {
      h = 30.5 + n1.fbm2(wx / 120, wz / 120, 3) * 5 + n2.noise2(wx / 30, wz / 30) * 1.2;
      h -= Math.max(0, n2.noise2(wx / 90 + 3, wz / 90) - 0.4) * 22;
    }
    return Math.max(4, Math.min(H - 14, Math.floor(h)));
  }

  generate(ch) {
    if (this.type === 'cave') this.genCave(ch); else this.genSurface(ch);
    // gespeicherte Änderungen anwenden
    const e = this.edits.get(ch.cx + ',' + ch.cz);
    if (e) for (const [i, id] of e) { ch.data[i] = id; const y = Math.floor(i / (CS * CS)); if (y > ch.maxY) ch.maxY = y; }
  }

  genSurface(ch) {
    const d = ch.data, x0 = ch.cx * CS, z0 = ch.cz * CS, t = this.type, seed = this.seed;
    const rnd = mulberry32(hashInt(seed, ch.cx, ch.cz));
    const heights = new Int16Array(CS * CS);
    let maxY = 0;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const wx = x0 + x, wz = z0 + z;
      const h = this.heightAt(wx, wz);
      heights[z * CS + x] = h;
      const beach = h <= SEA + 1;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id = B.AIR;
        if (y === 0) id = B.BEDROCK;
        else if (y < h - 3) {
          id = B.STONE;
          const r = hash3(seed, wx, y, wz);
          if (r < 0.012) id = B.COAL_ORE;
          else if (r < 0.018 && y < 26) id = B.IRON_ORE;
          else if (r < 0.021 && y < 18) id = B.GOLD_ORE;
          else if (r < 0.0225 && y < 14) id = B.CRYSTAL_ORE;
        } else if (y < h) id = beach ? (t === 'ice' ? B.GRAVEL : B.SAND) : B.DIRT;
        else if (y === h) {
          if (beach) id = h < SEA - 2 ? (hash3(seed, wx, 3, wz) < 0.5 ? B.GRAVEL : B.SAND) : (t === 'ice' ? B.SNOW : B.SAND);
          else if (t === 'ice') id = h > 52 ? B.SNOW : B.SNOWGRASS;
          else id = B.GRASS;
        } else if (y <= SEA) {
          id = B.WATER;
          if (t === 'ice' && y === SEA && this.n3.noise2(wx / 18, wz / 18) > -0.25) id = B.ICE;
        }
        d[idx(x, y, z)] = id;
      }
      if (Math.max(h, SEA) > maxY) maxY = Math.max(h, SEA);
      // Höhlen
      for (let y = 2; y < h - 4; y++) {
        const v = this.n1.noise3(wx / 26, y / 15, wz / 26), w = this.n2.noise3(wx / 26, y / 15, wz / 26);
        if (Math.abs(v) < 0.075 && Math.abs(w) < 0.22) {
          d[idx(x, y, z)] = y < 7 ? B.LAVA : B.AIR;
        }
      }
    }
    // Deko (innerhalb des Chunks, damit nichts abgeschnitten wird)
    const set = (x, y, z, id, onlyAir = true) => {
      if (x < 0 || x >= CS || z < 0 || z >= CS || y < 1 || y >= H) return;
      const i = idx(x, y, z);
      if (onlyAir && d[i] !== B.AIR) return;
      d[i] = id; if (y > maxY) maxY = y;
    };
    const get = (x, y, z) => d[idx(x, y, z)];
    const tree = (x, y, z, kind) => {
      if (kind === 'pine') {
        const th = 6 + (rnd() * 4 | 0);
        for (let k = 0; k < th; k++) set(x, y + k, z, B.LOG, false);
        for (let k = 2; k <= th + 1; k++) {
          const r = Math.max(0, Math.round((th + 1 - k) / 2.4));
          for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++)
            if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > th)) set(x + dx, y + k, z + dz, B.PINE_LEAVES);
        }
        return;
      }
      const log = kind === 'birch' ? B.BIRCH_LOG : B.LOG;
      const th = (kind === 'big' ? 6 : 4) + (rnd() * 3 | 0);
      for (let k = 0; k < th; k++) set(x, y + k, z, log, false);
      const r = kind === 'big' ? 3 : 2;
      for (let dy = -2; dy <= 1; dy++) {
        const rr = dy === 1 ? r - 1 : r;
        for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) {
          if (dx * dx + dz * dz + dy * dy * 0.8 > rr * rr + 1) continue;
          if (Math.abs(dx) === rr && Math.abs(dz) === rr && rnd() < 0.6) continue;
          set(x + dx, y + th + dy, z + dz, B.LEAVES);
        }
      }
    };
    const forestDensity = t === 'forest' ? 0.05 + Math.max(0, this.n3.noise2(x0 / 60, z0 / 60)) * 0.07 : 0;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const h = heights[z * CS + x];
      const top = get(x, h, z);
      const inner = x >= 3 && x <= 12 && z >= 3 && z <= 12;
      const r = rnd();
      if (top === B.WATER || h < SEA) {
        if (top !== B.WATER && get(x, h + 1, z) === B.WATER && r < 0.12 && t !== 'ice') set(x, h + 1, z, B.SEAGRASS, false);
        continue;
      }
      if (t === 'forest') {
        if (inner && r < forestDensity) tree(x, h + 1, z, rnd() < 0.25 ? 'birch' : rnd() < 0.2 ? 'big' : 'oak');
        else if (r < 0.2) set(x, h + 1, z, B.TALL_GRASS);
        else if (r < 0.215) set(x, h + 1, z, B.MUSHROOM);
        else if (r < 0.23) set(x, h + 1, z, B.FLOWER_RED);
      } else if (t === 'meadow') {
        const fl = this.n3.noise2((x0 + x) / 14, (z0 + z) / 14);
        if (inner && r < 0.004) tree(x, h + 1, z, rnd() < 0.5 ? 'birch' : 'oak');
        else if (r < 0.1 + Math.max(0, fl) * 0.25) set(x, h + 1, z, fl > 0.3 ? B.FLOWER_YELLOW : fl < -0.3 ? B.FLOWER_BLUE : B.FLOWER_RED);
        else if (r < 0.42) set(x, h + 1, z, B.TALL_GRASS);
      } else if (t === 'ice') {
        if (inner && r < 0.022 && h < 52) tree(x, h + 1, z, 'pine');
        else if (inner && r < 0.026) {
          const sh = 5 + (rnd() * 12 | 0);
          for (let k = 0; k < sh; k++) {
            const rr = k < sh * 0.35 ? 1 : 0;
            for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) if (!(dx && dz)) set(x + dx, h + 1 + k, z + dz, B.PACKED_ICE);
          }
        }
      }
      if (r > 0.995) set(x, h + 1, z, B.METAL);
    }
    // Hütte mit Dorfbewohnern
    if ((t === 'forest' || t === 'meadow') && rnd() < (t === 'meadow' ? 0.09 : 0.06)) {
      const hx = 5, hz = 5;
      const hs = [heights[hz * CS + hx], heights[hz * CS + hx + 5], heights[(hz + 5) * CS + hx], heights[(hz + 5) * CS + hx + 5]];
      const hmin = Math.min(...hs), hmax = Math.max(...hs);
      if (hmax - hmin <= 2 && hmin > SEA) this.buildHut(ch, hx, hmax + 1, hz, set, rnd);
    }
    // Schatztruhe in Höhle
    if (rnd() < 0.3) {
      for (let tries = 0; tries < 30; tries++) {
        const x = rnd() * CS | 0, z = rnd() * CS | 0, y = 4 + (rnd() * 20 | 0);
        if (get(x, y, z) === B.AIR && BLOCKS[get(x, y - 1, z)].solid) { set(x, y, z, B.CHEST, false); break; }
      }
    }
    // Kristalle in Höhlen (Eiswelt: blau)
    if (t === 'ice' || rnd() < 0.5) {
      for (let k = 0; k < 6; k++) {
        const x = rnd() * CS | 0, z = rnd() * CS | 0;
        for (let y = 5; y < heights[z * CS + x] - 4; y++) {
          if (get(x, y, z) === B.AIR && get(x, y - 1, z) === B.STONE) {
            const len = 1 + (rnd() * 3 | 0);
            for (let q = 0; q < len; q++) set(x, y + q, z, t === 'ice' || rnd() < 0.5 ? B.CRYSTAL_BLUE : B.CRYSTAL);
            break;
          }
        }
      }
    }
    // Münzen
    const nc = rnd() < 0.7 ? 1 + (rnd() < 0.4 ? 1 : 0) : 0;
    for (let i = 0; i < nc; i++) {
      const x = rnd() * CS | 0, z = rnd() * CS | 0;
      const h = heights[z * CS + x];
      let y = h + 1;
      while (y < H - 2 && get(x, y, z) !== B.AIR) y++;
      ch.coins.push({ x: x0 + x + 0.5, y: y + 0.6, z: z0 + z + 0.5, crystal: rnd() < 0.12 });
    }
    // eine Münze tief in einer Höhle
    if (rnd() < 0.35) {
      const x = rnd() * CS | 0, z = rnd() * CS | 0;
      for (let y = 6; y < heights[z * CS + x] - 5; y++) if (get(x, y, z) === B.AIR && BLOCKS[get(x, y - 1, z)].solid) {
        ch.coins.push({ x: x0 + x + 0.5, y: y + 0.6, z: z0 + z + 0.5, crystal: rnd() < 0.3 }); break;
      }
    }
    ch.maxY = Math.min(H - 1, maxY + 1);
  }

  buildHut(ch, x, y, z, set, rnd) {
    const W = 6;
    const wall = rnd() < 0.5 ? B.PLANKS : B.COBBLE;
    for (let dx = 0; dx < W; dx++) for (let dz = 0; dz < W; dz++) {
      for (let k = -3; k < 0; k++) set(x + dx, y + k, z + dz, B.COBBLE, false);
      set(x + dx, y - 1, z + dz, B.PLANKS, false);
      for (let k = 0; k < 4; k++) {
        const edge = dx === 0 || dz === 0 || dx === W - 1 || dz === W - 1;
        const corner = (dx === 0 || dx === W - 1) && (dz === 0 || dz === W - 1);
        let id = B.AIR;
        if (edge) id = corner ? B.LOG : wall;
        if (edge && k === 1 && !corner && (dx === 2 || dz === 2 || dx === 3 || dz === 3)) id = B.GLASS;
        if (dz === 0 && (dx === 2 || dx === 3) && k < 2) id = B.AIR; // Tür
        set(x + dx, y + k, z + dz, id, false);
      }
    }
    for (let dx = -1; dx <= W; dx++) for (let dz = -1; dz <= W; dz++) {
      const lvl = Math.min(dx + 1, dz + 1, W - dx, W - dz);
      if (lvl <= 1) for (let k = 4; k <= 4 + lvl; k++) set(x + dx, y + k, z + dz, B.BRICK, false);
      else set(x + dx, y + 6, z + dz, B.BRICK, false);
    }
    set(x + 1, y + 2, z + W - 2, B.TORCH, false);
    set(x + W - 2, y, z + W - 2, B.CHEST, false);
    ch.huts.push({ x: ch.cx * CS + x + W / 2, y, z: ch.cz * CS + z + W / 2 });
  }

  genCave(ch) {
    const d = ch.data, x0 = ch.cx * CS, z0 = ch.cz * CS, seed = this.seed;
    const rnd = mulberry32(hashInt(seed, ch.cx, ch.cz));
    const TOP = 66;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const wx = x0 + x, wz = z0 + z;
      const region = this.n3.noise2(wx / 60, wz / 60);
      for (let y = 0; y <= TOP; y++) {
        let id;
        if (y === 0 || y === TOP) id = B.BEDROCK;
        else {
          const v = this.n1.noise3(wx / 34, y / 22, wz / 34) + 0.45 * this.n2.noise3(wx / 13, y / 9, wz / 13);
          const b = (y - 34) / 30;
          const tunnel = Math.abs(this.n3.noise3(wx / 40, y / 28, wz / 40)) < 0.045 && y > 6;
          const air = v < 0.12 - b * b * 0.9 || tunnel;
          if (air) {
            id = B.AIR;
            if (y < 9 && region > 0.2) id = B.LAVA;
            else if (y < 13 && region < -0.25) id = B.WATER;
          } else {
            const r = hash3(seed, wx, y, wz);
            id = y < 20 ? B.BASALT : B.STONE;
            if (r < 0.014) id = B.COAL_ORE;
            else if (r < 0.022) id = B.IRON_ORE;
            else if (r < 0.027) id = B.GOLD_ORE;
            else if (r < 0.032) id = B.CRYSTAL_ORE;
          }
        }
        d[idx(x, y, z)] = id;
      }
    }
    const get = (x, y, z) => d[idx(x, y, z)];
    const set = (x, y, z, id) => { if (x >= 0 && x < CS && z >= 0 && z < CS && y > 0 && y < TOP) d[idx(x, y, z)] = id; };
    // Boden-Deko: Moos, Pilze, Kristalle
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      for (let y = 2; y < TOP - 1; y++) {
        const below = get(x, y - 1, z);
        if (get(x, y, z) !== B.AIR || !(below === B.STONE || below === B.BASALT)) continue;
        const moss = this.n2.noise2((x0 + x) / 20, (z0 + z) / 20 + y * 0.1) > 0.25;
        if (moss) set(x, y - 1, z, B.MOSS);
        const r = rnd();
        if (r < 0.018) {
          const len = 1 + (rnd() * 4 | 0);
          const c = this.n3.noise2((x0 + x) / 40, (z0 + z) / 40) > 0 ? B.CRYSTAL : B.CRYSTAL_BLUE;
          for (let q = 0; q < len; q++) if (get(x, y + q, z) === B.AIR) set(x, y + q, z, c);
        } else if (r < 0.05) set(x, y, z, moss ? B.GLOW_MUSHROOM : B.MUSHROOM);
        else if (r < 0.053) set(x, y, z, B.METAL);
      }
      // hängende Kristalle an der Decke
      for (let y = 3; y < TOP - 1; y++) {
        if (get(x, y, z) === B.AIR && (get(x, y + 1, z) === B.STONE || get(x, y + 1, z) === B.BASALT) && rnd() < 0.008) {
          const len = 1 + (rnd() * 3 | 0);
          for (let q = 0; q < len; q++) if (get(x, y - q, z) === B.AIR) set(x, y - q, z, B.CRYSTAL);
        }
      }
    }
    if (rnd() < 0.4) {
      for (let tries = 0; tries < 40; tries++) {
        const x = rnd() * CS | 0, z = rnd() * CS | 0, y = 8 + (rnd() * 50 | 0);
        if (get(x, y, z) === B.AIR && BLOCKS[get(x, y - 1, z)].solid) { set(x, y, z, B.CHEST); break; }
      }
    }
    const nc = 1 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < nc; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = rnd() * CS | 0, z = rnd() * CS | 0, y = 8 + (rnd() * 50 | 0);
        if (get(x, y, z) === B.AIR && get(x, y + 1, z) === B.AIR && BLOCKS[get(x, y - 1, z)].solid) {
          ch.coins.push({ x: x0 + x + 0.5, y: y + 0.6, z: z0 + z + 0.5, crystal: rnd() < 0.25 }); break;
        }
      }
    }
    ch.maxY = TOP;
  }

  // Spawnpunkt suchen ("Spawns an verschiedenen Stellen")
  findSpawn(rnd) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const r = attempt < 40 ? 180 : 40;
      const x = Math.floor((rnd() - 0.5) * 2 * r), z = Math.floor((rnd() - 0.5) * 2 * r);
      this.ensureChunk(Math.floor(x / CS), Math.floor(z / CS));
      if (this.type === 'cave') {
        for (let y = 12; y < 60; y++) {
          if (this.getBlock(x, y, z) === B.AIR && this.getBlock(x, y + 1, z) === B.AIR && this.getBlock(x, y + 2, z) === B.AIR && BLOCKS[this.getBlock(x, y - 1, z)].solid) {
            return { x: x + 0.5, y, z: z + 0.5 };
          }
        }
      } else {
        const y = this.surfaceY(x, z);
        const id = this.getBlock(x, y, z), b = BLOCKS[id];
        const natural = id === B.GRASS || id === B.SNOWGRASS || id === B.SNOW || id === B.SAND || id === B.DIRT;
        if (natural && y > SEA && this.getBlock(x, y + 2, z) === B.AIR) return { x: x + 0.5, y: y + 1, z: z + 0.5 };
      }
    }
    return { x: 0.5, y: this.type === 'cave' ? 40 : this.surfaceY(0, 0) + 1, z: 0.5 };
  }

  ensureChunk(cx, cz) {
    const k = cx + ',' + cz;
    let ch = this.chunks.get(k);
    if (!ch) {
      ch = new Chunk(cx, cz);
      this.generate(ch);
      this.chunks.set(k, ch);
      for (const h of ch.huts) this.huts.push(h);
      // Nachbarn neu meshen (Kanten)
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.getChunk(cx + a, cz + b); if (n) n.dirty = true; }
      if (this.onChunkLoaded) this.onChunkLoaded(ch);
    }
    return ch;
  }

  // ---------- Laden/Entladen pro Frame ----------
  update(px, pz, radius, budgetMs = 6) {
    const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS);
    const t0 = performance.now();
    // fehlende Chunks nach Entfernung sortiert erzeugen
    const need = [];
    for (let dz = -radius - 1; dz <= radius + 1; dz++) for (let dx = -radius - 1; dx <= radius + 1; dx++) {
      if (dx * dx + dz * dz > (radius + 1.5) * (radius + 1.5)) continue;
      if (!this.chunks.has((pcx + dx) + ',' + (pcz + dz))) need.push([dx * dx + dz * dz, pcx + dx, pcz + dz]);
    }
    need.sort((a, b) => a[0] - b[0]);
    for (const [, cx, cz] of need) {
      if (performance.now() - t0 > budgetMs * 0.5) break;
      this.ensureChunk(cx, cz);
    }
    // meshen
    const dirty = [];
    for (const ch of this.chunks.values()) {
      if (!ch.dirty) continue;
      const dx = ch.cx - pcx, dz = ch.cz - pcz;
      if (dx * dx + dz * dz > (radius + 0.5) * (radius + 0.5)) continue;
      if (!this.chunks.has((ch.cx + 1) + ',' + ch.cz) || !this.chunks.has((ch.cx - 1) + ',' + ch.cz) ||
        !this.chunks.has(ch.cx + ',' + (ch.cz + 1)) || !this.chunks.has(ch.cx + ',' + (ch.cz - 1))) continue;
      dirty.push([dx * dx + dz * dz, ch]);
    }
    dirty.sort((a, b) => a[0] - b[0]);
    let built = 0;
    for (const [, ch] of dirty) {
      if (built > 0 && performance.now() - t0 > budgetMs) break;
      this.buildMesh(ch); built++;
    }
    // entladen
    for (const [k, ch] of this.chunks) {
      const dx = ch.cx - pcx, dz = ch.cz - pcz;
      if (dx * dx + dz * dz > (radius + 4) * (radius + 4)) {
        this.disposeMeshes(ch);
        this.chunks.delete(k);
        if (this.onChunkUnloaded) this.onChunkUnloaded(ch);
        this.huts = this.huts.filter((h) => !ch.huts.includes(h));
      } else if (dx * dx + dz * dz > (radius + 1.5) * (radius + 1.5) && ch.meshes.length) {
        this.disposeMeshes(ch); ch.dirty = true;
      }
    }
    return built;
  }

  disposeMeshes(ch) {
    for (const m of ch.meshes) { this.scene.remove(m); m.geometry.dispose(); }
    ch.meshes = [];
  }
  disposeAll() {
    for (const ch of this.chunks.values()) this.disposeMeshes(ch);
    this.chunks.clear();
  }

  // ---------- Meshing ----------
  buildMesh(ch) {
    this.disposeMeshes(ch);
    ch.dirty = false;
    const bufs = { opaque: newBuf(), trans: newBuf(), glow: newBuf() };
    const d = ch.data, ox = ch.cx * CS, oz = ch.cz * CS;
    const W = this;
    const nbr = {};
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) nbr[a + ',' + b] = this.getChunk(ch.cx + a, ch.cz + b);
    const get = (x, y, z) => {
      if (y < 0) return B.BEDROCK;
      if (y >= H) return B.AIR;
      if (x >= 0 && x < CS && z >= 0 && z < CS) return d[idx(x, y, z)];
      const a = x < 0 ? -1 : x >= CS ? 1 : 0, b = z < 0 ? -1 : z >= CS ? 1 : 0;
      const n = nbr[a + ',' + b];
      if (!n) return B.STONE;
      return n.data[idx(x - a * CS, y, z - b * CS)];
    };
    const occ = (x, y, z) => (BLOCKS[get(x, y, z)].occludes ? 1 : 0);
    const maxY = Math.min(H - 1, ch.maxY + 1);
    const uvT = 1 / ATLAS_TILES, inset = 0.25 / ATLAS_PX;

    for (let y = 0; y <= maxY; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const id = d[idx(x, y, z)];
      if (!id) continue;
      const b = BLOCKS[id];
      const buf = bufs[b.group === 'glow' ? 'glow' : b.group === 'trans' ? 'trans' : 'opaque'];
      if (b.cross) { addCross(buf, ox + x, y, oz + z, b.faces[0], uvT, inset, b.group === 'glow'); continue; }
      const topLow = b.liquid && get(x, y + 1, z) !== id;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        const nid = get(x + F.n[0], y + F.n[1], z + F.n[2]);
        const nb = BLOCKS[nid];
        if (nid) {
          if (nb.occludes) continue;
          if (nid === id) continue;
          if (b.liquid && nb.solid) continue;
          if (id === B.LEAVES || id === B.PINE_LEAVES) { if (nid === B.LEAVES || nid === B.PINE_LEAVES) continue; }
        }
        const tile = (F.front && b.front !== undefined) ? b.front : b.faces[F.side];
        const tu = (tile % ATLAS_TILES) * uvT, tv = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * uvT;
        const base = buf.pos.length / 3;
        const ao = [];
        const bx = x + F.n[0], by = y + F.n[1], bz = z + F.n[2];
        for (let v = 0; v < 4; v++) {
          const dr = (v === 1 || v === 2) ? 1 : 0, du = v >= 2 ? 1 : 0;
          let px = F.o[0] + F.r[0] * dr + F.u[0] * du;
          let py = F.o[1] + F.r[1] * dr + F.u[1] * du;
          let pz = F.o[2] + F.r[2] * dr + F.u[2] * du;
          if (topLow && py === 1) py = 0.88;
          buf.pos.push(ox + x + px, y + py, oz + z + pz);
          buf.nor.push(F.n[0], F.n[1], F.n[2]);
          buf.uv.push(tu + (dr ? uvT - inset : inset), tv + (du ? uvT - inset : inset));
          let a = 3;
          if (b.group === 'opaque') {
            const sr = dr ? 1 : -1, su = du ? 1 : -1;
            const s1 = occ(bx + F.r[0] * sr, by + F.r[1] * sr, bz + F.r[2] * sr);
            const s2 = occ(bx + F.u[0] * su, by + F.u[1] * su, bz + F.u[2] * su);
            const c = occ(bx + F.r[0] * sr + F.u[0] * su, by + F.r[1] * sr + F.u[1] * su, bz + F.r[2] * sr + F.u[2] * su);
            a = (s1 && s2) ? 0 : 3 - s1 - s2 - c;
          }
          ao.push(a);
          const cv = AO_CURVE[a];
          buf.col.push(cv, cv, cv);
        }
        if (ao[0] + ao[2] < ao[1] + ao[3]) buf.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        else buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    for (const key of ['opaque', 'trans', 'glow']) {
      const bf = bufs[key];
      if (!bf.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bf.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bf.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bf.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(bf.col, 3));
      g.setIndex(bf.idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.mat[key]);
      m.matrixAutoUpdate = false;
      if (key === 'trans') m.renderOrder = 1;
      this.scene.add(m);
      ch.meshes.push(m);
    }
  }

  // ---------- Raycast (DDA) ----------
  raycast(o, dir, maxDist, hitLiquid = false) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
    const tdx = Math.abs(1 / dir.x), tdy = Math.abs(1 / dir.y), tdz = Math.abs(1 / dir.z);
    let tx = sx > 0 ? (x + 1 - o.x) * tdx : sx < 0 ? (o.x - x) * tdx : Infinity;
    let ty = sy > 0 ? (y + 1 - o.y) * tdy : sy < 0 ? (o.y - y) * tdy : Infinity;
    let tz = sz > 0 ? (z + 1 - o.z) * tdz : sz < 0 ? (o.z - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= maxDist) {
      const id = this.getBlock(x, y, z);
      if (id && (hitLiquid || !BLOCKS[id].liquid)) return { x, y, z, nx, ny, nz, id, dist: t };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
}

function newBuf() { return { pos: [], nor: [], uv: [], col: [], idx: [] }; }

function addCross(buf, x, y, z, tile, uvT, inset, glow) {
  const tu = (tile % ATLAS_TILES) * uvT, tv = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * uvT;
  const quads = [
    [[0.15, 0, 0.15], [0.85, 0, 0.85]],
    [[0.85, 0, 0.15], [0.15, 0, 0.85]],
  ];
  for (const [a, c] of quads) {
    for (const flip of [false, true]) {
      const base = buf.pos.length / 3;
      const p0 = flip ? c : a, p1 = flip ? a : c;
      const verts = [[p0[0], 0, p0[2], 0, 0], [p1[0], 0, p1[2], 1, 0], [p1[0], 1, p1[2], 1, 1], [p0[0], 1, p0[2], 0, 1]];
      for (const v of verts) {
        buf.pos.push(x + v[0], y + v[1], z + v[2]);
        buf.nor.push(0, 1, 0);
        buf.uv.push(tu + (v[3] ? uvT - inset : inset), tv + (v[4] ? uvT - inset : inset));
        const c2 = glow ? 1 : 0.9;
        buf.col.push(c2, c2, c2);
      }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
}
