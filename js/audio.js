// Kleine synthetische Soundeffekte über WebAudio (keine Dateien nötig).
let ctx = null, master = null;
let volume = 0.5;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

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
  dig: () => noise({ d: 0.08, v: 0.25, f: 900 }),
  break: () => { noise({ d: 0.18, v: 0.35, f: 700 }); tone({ f: 180, f2: 90, d: 0.1, type: 'triangle', v: 0.15 }); },
  place: () => { noise({ d: 0.06, v: 0.3, f: 500 }); tone({ f: 220, f2: 160, d: 0.06, type: 'triangle', v: 0.15 }); },
  coin: () => { tone({ f: 988, d: 0.08, type: 'square', v: 0.12 }); tone({ f: 1319, d: 0.25, type: 'square', v: 0.12, delay: 0.08 }); },
  crystal: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, d: 0.18, type: 'sine', v: 0.15, delay: i * 0.06 })); },
  swing: () => noise({ d: 0.12, v: 0.15, f: 2500, type: 'bandpass', q: 0.7 }),
  hit: () => { tone({ f: 160, f2: 60, d: 0.12, type: 'sawtooth', v: 0.2 }); noise({ d: 0.08, v: 0.25, f: 1500 }); },
  shoot: () => { noise({ d: 0.22, v: 0.6, f: 2600 }); tone({ f: 120, f2: 40, d: 0.18, type: 'square', v: 0.25 }); },
  empty: () => tone({ f: 900, d: 0.04, type: 'square', v: 0.1 }),
  throw: () => noise({ d: 0.3, v: 0.2, f: 1800, type: 'bandpass', q: 1.5 }),
  hurt: () => { tone({ f: 330, f2: 180, d: 0.18, type: 'square', v: 0.2 }); },
  splash: () => noise({ d: 0.35, v: 0.3, f: 1600 }),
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
