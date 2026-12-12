// Sound: Samples aus dem eigenen Soundpaket "Wolkenland" (assets/sfx, assets/music, erzeugt mit
// tools/make_sounds.py) plus kleine synthetische WebAudio-Effekte als Ergänzung und Rückfallebene.
import { B } from './blocks.js';

let ctx = null, master = null, musicGain = null, musicSrc = null;
let volume = 0.5, musicVol = 0.4;
const buffers = {};

const SFX_FILES = [
  'dig_soft', 'dig_stone', 'dig_wood', 'dig_glass', 'dig_plant',
  'break_soft', 'break_stone', 'break_wood', 'break_glass', 'break_plant',
  'place', 'ui_click', 'ui_open', 'ui_close', 'splash',
  ...['grass', 'stone', 'wood', 'snow', 'sand'].flatMap((k) => [1, 2, 3].map((v) => `step_${k}_${v}`)),
];

async function loadBuffer(name, url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return;
    const data = await r.arrayBuffer();
    buffers[name] = await new Promise((res, rej) => ctx.decodeAudioData(data, res, rej));
  } catch (e) { /* fehlende Datei → Synth-Rückfall */ }
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  } catch (e) { ctx = null; return; }
  SFX_FILES.forEach((n) => loadBuffer(n, `assets/sfx/${n}.mp3`));
  loadBuffer('music', 'assets/music/ambient.mp3').then(startMusic);
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
export function setMusicVolume(v) {
  musicVol = v;
  if (musicGain) musicGain.gain.setTargetAtTime(v * 0.6, ctx.currentTime, 0.3);
}

function startMusic() {
  if (!ctx || !buffers.music || musicSrc) return;
  musicSrc = ctx.createBufferSource();
  musicSrc.buffer = buffers.music; musicSrc.loop = true;
  musicSrc.connect(musicGain); musicSrc.start();
  musicGain.gain.setValueAtTime(0, ctx.currentTime);
  musicGain.gain.linearRampToValueAtTime(musicVol * 0.6, ctx.currentTime + 4);
}

// Spielt ein Sample mit leichter Tonhöhen-/Lautstärke-Variation. true, wenn vorhanden.
function play(name, { v = 1, pitch = 0.08 } = {}) {
  if (!ctx || !buffers[name]) return false;
  const s = ctx.createBufferSource(); s.buffer = buffers[name];
  s.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch;
  const g = ctx.createGain(); g.gain.value = v * (0.9 + Math.random() * 0.2);
  s.connect(g); g.connect(master); s.start();
  return true;
}

// ---------- Materialien ----------
const MAT = {};
const setMat = (m, ids) => ids.forEach((id) => { MAT[id] = m; });
setMat('soft', [B.GRASS, B.DIRT, B.SNOWGRASS, B.GRAVEL]);
setMat('sand', [B.SAND]);
setMat('snow', [B.SNOW]);
setMat('stone', [B.STONE, B.COBBLE, B.GOLD_ORE, B.COAL_ORE, B.IRON_ORE, B.BEDROCK, B.BRICK, B.BASALT, B.MOSS, B.STONE_BRICKS, B.CRYSTAL_ORE, B.PACKED_ICE]);
setMat('wood', [B.LOG, B.BIRCH_LOG, B.PLANKS, B.CHEST, B.CHEST_OPEN, B.LAMP]);
setMat('glass', [B.GLASS, B.ICE, B.CRYSTAL, B.CRYSTAL_BLUE]);
setMat('plant', [B.LEAVES, B.PINE_LEAVES, B.FLOWER_RED, B.FLOWER_YELLOW, B.FLOWER_BLUE, B.TALL_GRASS, B.MUSHROOM, B.GLOW_MUSHROOM, B.SEAGRASS, B.TORCH, B.WOOL_WHITE, B.WOOL_RED, B.WOOL_BLUE, B.METAL]);
export const materialOf = (id) => MAT[id] || 'soft';
const DIG = { soft: 'dig_soft', sand: 'dig_soft', snow: 'dig_soft', stone: 'dig_stone', wood: 'dig_wood', glass: 'dig_glass', plant: 'dig_plant' };
const BRK = { soft: 'break_soft', sand: 'break_soft', snow: 'break_soft', stone: 'break_stone', wood: 'break_wood', glass: 'break_glass', plant: 'break_plant' };
const STEP = { soft: 'grass', plant: 'grass', sand: 'sand', snow: 'snow', stone: 'stone', glass: 'stone', wood: 'wood' };
let stepVar = 0;

function tone({ f = 440, f2 = null, d = 0.15, type = 'square', v = 0.3, delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
function noise({ d = 0.2, v = 0.3, f = 1200, q = 1, delay = 0, type = 'lowpass' }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * d);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
}

export const sfx = {
  dig: (id) => play(DIG[materialOf(id)], { v: 0.7 }) || noise({ d: 0.08, v: 0.25, f: 900 }),
  break: (id) => play(BRK[materialOf(id)], { v: 0.9 }) || (noise({ d: 0.18, v: 0.35, f: 700 }), tone({ f: 180, f2: 90, d: 0.1, type: 'triangle', v: 0.15 })),
  place: (id) => play('place', { v: 0.8 }) || (noise({ d: 0.06, v: 0.3, f: 500 }), tone({ f: 220, f2: 160, d: 0.06, type: 'triangle', v: 0.15 })),
  step: (id) => { stepVar = (stepVar + 1 + (Math.random() * 2 | 0)) % 3; play(`step_${STEP[materialOf(id)]}_${stepVar + 1}`, { v: 0.45, pitch: 0.06 }); },
  click: () => play('ui_click', { v: 0.6, pitch: 0.03 }) || tone({ f: 900, d: 0.04, type: 'sine', v: 0.08 }),
  open: () => play('ui_open', { v: 0.55, pitch: 0 }),
  close: () => play('ui_close', { v: 0.45, pitch: 0 }),
  coin: () => { tone({ f: 988, d: 0.08, type: 'square', v: 0.12 }); tone({ f: 1319, d: 0.25, type: 'square', v: 0.12, delay: 0.08 }); },
  crystal: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, d: 0.18, type: 'sine', v: 0.15, delay: i * 0.06 })); },
  swing: () => noise({ d: 0.12, v: 0.15, f: 2500, type: 'bandpass', q: 0.7 }),
  hit: () => { tone({ f: 160, f2: 60, d: 0.12, type: 'sawtooth', v: 0.2 }); noise({ d: 0.08, v: 0.25, f: 1500 }); },
  shoot: () => { noise({ d: 0.22, v: 0.6, f: 2600 }); tone({ f: 120, f2: 40, d: 0.18, type: 'square', v: 0.25 }); },
  empty: () => tone({ f: 900, d: 0.04, type: 'square', v: 0.1 }),
  throw: () => noise({ d: 0.3, v: 0.2, f: 1800, type: 'bandpass', q: 1.5 }),
  hurt: () => { tone({ f: 330, f2: 180, d: 0.18, type: 'square', v: 0.2 }); },
  splash: () => play('splash', { v: 0.7 }) || noise({ d: 0.35, v: 0.3, f: 1600 }),
  bubble: () => tone({ f: 500, f2: 900, d: 0.08, type: 'sine', v: 0.1 }),
  groan: () => tone({ f: 110, f2: 80, d: 0.6, type: 'sawtooth', v: 0.08 }),
  rattle: () => { for (let i = 0; i < 4; i++) noise({ d: 0.04, v: 0.15, f: 3000, delay: i * 0.05, type: 'bandpass', q: 4 }); },
  cryerCharge: () => { tone({ f: 600, f2: 1800, d: 1.0, type: 'sine', v: 0.12 }); tone({ f: 900, f2: 2400, d: 1.0, type: 'triangle', v: 0.06 }); },
  shatter: () => { noise({ d: 0.5, v: 0.4, f: 5000, type: 'highpass' }); [2093, 1760, 2637].forEach((f, i) => tone({ f, d: 0.3, type: 'sine', v: 0.1, delay: i * 0.04 })); },
  fire: () => noise({ d: 0.6, v: 0.25, f: 800 }),
  drink: () => { for (let i = 0; i < 3; i++) tone({ f: 300 + i * 40, d: 0.08, type: 'sine', v: 0.15, delay: i * 0.12 }); },
  achievement: () => { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d: 0.2, type: 'square', v: 0.1, delay: i * 0.1 })); },
  death: () => { [392, 330, 262, 196].forEach((f, i) => tone({ f, d: 0.3, type: 'triangle', v: 0.2, delay: i * 0.18 })); },
  chest: () => { tone({ f: 200, f2: 300, d: 0.2, type: 'triangle', v: 0.2 }); [784, 988, 1175].forEach((f, i) => tone({ f, d: 0.2, type: 'square', v: 0.08, delay: 0.2 + i * 0.08 })); },
  villager: () => { tone({ f: 260, f2: 200, d: 0.15, type: 'triangle', v: 0.15 }); tone({ f: 300, f2: 220, d: 0.2, type: 'triangle', v: 0.15, delay: 0.15 }); },
};
