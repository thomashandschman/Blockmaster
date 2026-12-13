import * as THREE from 'three';
import { atlasCanvas, B, BLOCKS, ITEMS, maxStack, itemIconCanvas, itemName, ATLAS_TILES } from './blocks.js';
import { World, WORLD_TYPES, CS, H, SEA } from './world.js';
import { Player, MAX_HP, MAX_AIR } from './player.js';
import { MobManager } from './mobs.js';
import { Coins, Particles, Projectiles } from './entities.js';
import { UI, ACHIEVEMENTS } from './ui.js';
import { Net } from './net.js';
import { initAudio, setVolume, setMusicVolume, sfx } from './audio.js';
import { rayAABB } from './physics.js';
import { mulberry32 } from './noise.js';
import { Tutorial } from './tutorial.js';

// ---------- Speicher (robust gegen blockiertes localStorage) ----------
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};

// iPad / Touch-Geräte: Pointer Lock geht dort nicht zuverlässig → Steuerung ohne Pointer Lock.
// Erzwingen zum Testen: ?look=free (oder ?look=lock für das normale Verhalten).
function detectFreeLook() {
  const q = new URLSearchParams(location.search).get('look');
  if (q === 'free') return true;
  if (q === 'lock') return false;
  const ua = navigator.userAgent || '';
  const iOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  return iOS || coarse || !('requestPointerLock' in HTMLCanvasElement.prototype);
}
const DEFAULT_SETTINGS = { renderDist: 6, sens: 8, fov: 75, volume: 50, music: 40, difficulty: 'normal', dayMinutes: 10 };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

class Game {
  constructor() {
    this.sfx = sfx;
    this.canvas = document.getElementById('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.06, 1200);
    this.scene.add(this.camera);
    this.scene.fog = new THREE.Fog(0x88c0ff, 40, 90);

    const tex = new THREE.CanvasTexture(atlasCanvas);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.atlasTex = tex;
    this.mats = {
      opaque: new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.5 }),
      trans: new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5 }),
    };

    // Licht
    this.hemi = new THREE.HemisphereLight(0xdfefff, 0x6a5a48, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2);
    this.sun.target.position.set(0, 0, 0);
    this.lantern = new THREE.PointLight(0xffc27a, 0, 18, 1.1);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.lantern);
    this.buildSky();

    // Ziel-Markierung
    this.highlight = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    // Waffe/Block in der Hand
    this.viewModel = new THREE.Group();
    this.camera.add(this.viewModel);
    this.vmCache = new Map();
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: 0xffe080, transparent: true, opacity: 0.95, depthTest: false }));
    this.flash.visible = false;

    this.profile = this.loadProfile();
    this.settings = this.profile.settings;
    this.player = new Player(this);
    this.mobs = new MobManager(this);
    this.coins = new Coins(this);
    this.particles = new Particles(this.scene);
    this.projectiles = new Projectiles(this);
    this.ui = new UI(this);
    this.net = new Net(this);
    this.tutorial = new Tutorial(this);
    this.net.onStatus = () => { if (document.querySelector('#multiplayer.show')) this.ui.renderMultiplayer(); };

    this.state = 'menu';
    this.world = null; this.worldType = null; this.mode = 'survival';
    this.time = 0.1; this.inv = []; this.sel = 0;
    this.input = { forward: false, back: false, left: false, right: false, jump: false, sprint: false, down: false, mouseL: false };
    this.stick = { x: 0, y: 0 };
    this.freeLook = detectFreeLook();
    if (this.freeLook) document.body.classList.add('free-look');
    this.mine = { key: null, p: 0 }; this.clickFresh = false; this.actionCd = 0; this.shootCd = 0; this.swingT = 0;
    this.fires = []; this.saveT = 0; this.lastSpace = 0; this.wasNight = false; this.nightFlag = false; this.flashT = 0;
    this.collected = new Set();
    this.menuT = 0;

    this.applySettings();
    this.bindInput();
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('beforeunload', () => this.saveAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.saveAll(); });

    this.loadMenuWorld();
    this.ui.show('menu', 'menu');
    this.ui.setHud(false);
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  audioInit() { initAudio(); setVolume(this.settings.volume / 100); setMusicVolume(this.settings.music / 100); }

  // ---------- Profil ----------
  loadProfile() {
    let p = store.get('bm_profile');
    if (!p || !p.id) {
      const r = () => Math.floor(1000 + Math.random() * 9000);
      p = { id: r() + '-' + r(), name: 'Spieler', coins: 0, totalCoins: 0, ach: {}, stats: {}, visited: {}, friends: [], inv: null, cinv: null, last: null };
    }
    p.settings = Object.assign({}, DEFAULT_SETTINGS, p.settings || {});
    p.stats = Object.assign({ zombies: 0, skeletons: 0, cryers: 0, placed: 0, mined: 0 }, p.stats || {});
    p.ach = p.ach || {}; p.visited = p.visited || {};
    return p;
  }
  saveProfile() { store.set('bm_profile', this.profile); }
  hasSave(type) { return !!store.get('bm_world_' + type); }
  saveWorld() {
    if (!this.world || this.world.remote) return;
    const key = 'bm_world_' + this.worldType;
    const prev = store.get(key) || {};
    const pos = prev.pos || {};
    if (this.state !== 'menu' && this.player.alive) pos[this.mode] = { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.yaw };
    const ok = store.set(key, { seed: this.world.seed, edits: this.world.exportEdits(), collected: [...this.collected], time: this.time, pos });
    if (!ok && !this.warnedStorage) { this.warnedStorage = true; this.ui.toast('⚠ Speichern nicht möglich (Browser-Speicher voll oder gesperrt).'); }
  }
  saveAll() { if (this.state !== 'menu' || this.world) { this.saveWorld(); } this.saveProfile(); }

  applySettings() {
    const s = this.settings;
    this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
    setVolume(s.volume / 100);
    setMusicVolume(s.music / 100);
  }
  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ---------- Himmel ----------
  buildSky() {
    const sky = new THREE.Group();
    this.sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false }));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.25, fog: false, depthWrite: false }));
    halo.position.z = -0.5; this.sunMesh.add(halo);
    this.moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0xe2e8ff, fog: false }));
    const crater = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0xb8c0dc, fog: false }));
    crater.position.set(-5, 4, 0.1); this.moonMesh.add(crater);
    const c2 = crater.clone(); c2.position.set(6, -5, 0.1); c2.scale.setScalar(0.7); this.moonMesh.add(c2);
    const pts = [];
    const r = mulberry32(42);
    for (let i = 0; i < 900; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pts.push(Math.cos(a) * s * 500, Math.abs(u) * 500, Math.sin(a) * s * 500);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    // Wolken
    const cc = document.createElement('canvas'); cc.width = cc.height = 64;
    const cx = cc.getContext('2d');
    const rr = mulberry32(7);
    for (let i = 0; i < 70; i++) {
      const x = rr() * 64 | 0, y = rr() * 64 | 0, w = 2 + (rr() * 7 | 0), h = 1 + (rr() * 4 | 0);
      cx.fillStyle = 'rgba(255,255,255,0.95)'; cx.fillRect(x, y, w, h);
    }
    const ct = new THREE.CanvasTexture(cc); ct.magFilter = THREE.NearestFilter; ct.minFilter = THREE.NearestFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 6);
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.85, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    this.clouds.rotation.x = -Math.PI / 2;
    sky.add(this.sunMesh, this.moonMesh, this.stars, this.clouds);
    this.sky = sky;
    this.scene.add(sky);
  }

  sunHeight() {
    const t = this.time;
    const a = t < 0.62 ? (t / 0.62) * Math.PI : Math.PI + ((t - 0.62) / 0.38) * Math.PI;
    return a;
  }
  isNight() { return Math.sin(this.sunHeight()) < -0.05; }

  updateSky(dt) {
    const cam = this.camera.position;
    const type = this.worldType;
    const fog = this.scene.fog;
    const rd = this.settings.renderDist * CS;
    const p = this.player;
    const a = this.sunHeight();
    const sy = Math.sin(a);
    const dir = new THREE.Vector3(Math.cos(a) * 0.9, sy, 0.35).normalize();
    const dl = smooth(-0.12, 0.25, sy);
    let skyC;
    if (type === 'cave') {
      skyC = [0.05, 0.035, 0.09];
      this.sky.visible = false;
      this.hemi.color.setRGB(0.75, 0.65, 1.0); this.hemi.groundColor.setRGB(0.3, 0.22, 0.35);
      this.hemi.intensity = 1.05;
      this.sun.intensity = 0;
      this.lantern.intensity = 7;
      fog.near = 8; fog.far = Math.min(rd, 60);
    } else {
      this.sky.visible = true;
      const day = type === 'ice' ? [0.62, 0.82, 1.0] : type === 'meadow' ? [0.5, 0.76, 1.0] : [0.48, 0.74, 0.98];
      const night = [0.025, 0.035, 0.09];
      skyC = lerpC(night, day, dl);
      const sunset = Math.max(0, 1 - Math.abs(sy) / 0.28) * (sy > -0.15 ? 1 : 0);
      skyC = lerpC(skyC, type === 'meadow' ? [1.0, 0.55, 0.45] : [1.0, 0.6, 0.35], sunset * 0.55);
      this.hemi.color.setRGB(0.85 + 0.15 * dl, 0.9 + 0.1 * dl, 1.0);
      this.hemi.groundColor.setRGB(0.45, 0.4, 0.35);
      this.hemi.intensity = 0.32 + dl * 1.25;
      const moonDir = dir.clone().negate();
      if (sy > -0.05) { this.sun.position.copy(dir).multiplyScalar(100); this.sun.color.setRGB(1, 0.92 + 0.08 * dl, 0.8 + 0.2 * dl); this.sun.intensity = 0.25 + dl * 2.2; }
      else { this.sun.position.copy(moonDir).multiplyScalar(100); this.sun.color.setRGB(0.6, 0.7, 1.0); this.sun.intensity = 0.45; }
      this.lantern.intensity = (1 - dl) * 5;
      const underground = p && this.state !== 'menu' && p.pos.y < this.world.surfaceY(Math.floor(p.pos.x), Math.floor(p.pos.z)) - 6;
      if (underground) this.lantern.intensity = Math.max(this.lantern.intensity, 4.5);
      fog.near = rd * 0.5; fog.far = rd - 6;
      this.sky.position.copy(cam);
      this.sunMesh.position.copy(dir).multiplyScalar(420); this.sunMesh.lookAt(0, 0, 0);
      this.moonMesh.position.copy(moonDir).multiplyScalar(420); this.moonMesh.lookAt(0, 0, 0);
      this.stars.material.opacity = Math.max(0, 1 - dl * 1.6);
      this.stars.rotation.z = this.time * Math.PI * 2 * 0.2;
      this.clouds.position.set(0, 120 - cam.y + H, 0);
      this.clouds.material.map.offset.set((cam.x / 2400) * 6 + performance.now() / 400000, (-cam.z / 2400) * 6);
      const cb = 0.25 + 0.75 * dl;
      this.clouds.material.color.setRGB(cb, cb, cb * (1 + (1 - dl) * 0.2));
    }
    this.renderer.setClearColor(new THREE.Color(...skyC));
    fog.color.setRGB(...skyC);
    if (p && p.headInWater && this.state !== 'menu') {
      fog.color.setRGB(0.06, 0.24, 0.48); fog.near = 0.5; fog.far = 20;
      this.renderer.setClearColor(fog.color);
    }
    this.lantern.position.copy(cam);
    this.skyColor = skyC;
  }

  // ---------- Welten laden ----------
  cleanupWorld() {
    if (this.world) this.world.disposeAll();
    this.mobs.clear(); this.coins.clear(); this.particles.clear(); this.projectiles.clear();
    this.fires = [];
    this.world = null;
  }

  createWorld(type, seed, edits, collected) {
    const w = new World(type, seed, this.scene, this.mats);
    w.importEdits(edits || []);
    this.collected = new Set(collected || []);
    w.onChunkLoaded = (ch) => {
      ch.coins.forEach((c, i) => {
        const key = ch.cx + ',' + ch.cz + ',' + i;
        if (!this.collected.has(key)) this.coins.spawn(c.x, c.y, c.z, c.crystal, key);
      });
    };
    w.onChunkUnloaded = (ch) => {
      const pre = ch.cx + ',' + ch.cz + ',';
      this.coins.removeWhere((c) => c.key && c.key.startsWith(pre));
    };
    return w;
  }

  pregenerate(x, z, r = 2) {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) this.world.ensureChunk(cx + dx, cz + dz);
    for (let i = 0; i < 40; i++) if (!this.world.update(x, z, r, 1000)) break;
  }

  loadMenuWorld() {
    const last = this.profile.last || { world: 'meadow' };
    const type = last.world || 'meadow';
    let save = store.get('bm_world_' + type);
    const seed = save ? save.seed : Math.floor(Math.random() * 1e9);
    this.cleanupWorld();
    this.worldType = type;
    this.world = this.createWorld(type, seed, save ? save.edits : [], save ? save.collected : []);
    this.time = save && save.time !== undefined ? save.time : 0.12;
    const sp = this.world.findSpawn(mulberry32(seed));
    this.menuCenter = new THREE.Vector3(sp.x, sp.y, sp.z);
    this.pregenerate(sp.x, sp.z, 3);
  }

  continueGame() {
    const last = this.profile.last;
    if (!last) { this.ui.renderWorlds(); this.ui.show('worlds', 'menu'); return; }
    this.startWorld(last.world, last.mode, false);
  }

  startWorld(type, mode, reset) {
    this.audioInit();
    this.ui.setLoading('Die ' + WORLD_TYPES[type].name + ' wird erschaffen…');
    if (this.net.hostConn) this.net.leaveAll();
    setTimeout(() => this.loadWorld(type, mode, reset), 40);
  }

  loadWorld(type, mode, reset, remote = null) {
    if (this.world && this.state !== 'menu') this.saveWorld();
    if (reset) store.del('bm_world_' + type);
    this.cleanupWorld();
    let save = remote ? null : store.get('bm_world_' + type);
    const seed = remote ? remote.seed : save ? save.seed : Math.floor(Math.random() * 1e9);
    this.worldType = type; this.mode = mode;
    this.world = this.createWorld(type, seed, remote ? remote.edits : save ? save.edits : [], save ? save.collected : []);
    this.world.remote = !!remote;
    this.time = remote ? remote.time : save && save.time !== undefined ? save.time : 0.08;
    if (!remote && !save) this.saveWorld();
    // Inventar
    if (mode === 'creative') {
      if (!this.profile.cinv) this.profile.cinv = this.defaultInv(true);
      this.inv = this.profile.cinv;
    } else {
      if (!this.profile.inv) this.profile.inv = this.defaultInv(false);
      this.inv = this.profile.inv;
    }
    // Spawn: gespeicherte Position oder zufälliger Ort
    const savedPos = save && save.pos && save.pos[mode];
    let sp;
    if (savedPos && !remote) sp = savedPos;
    else sp = this.world.findSpawn(Math.random);
    this.pregenerate(sp.x, sp.z, 2);
    if (savedPos && !remote) {
      // sicherstellen, dass man nicht im Block steckt
      let y = Math.floor(sp.y);
      while (y < H - 2 && (BLOCKS[this.world.getBlock(Math.floor(sp.x), y, Math.floor(sp.z))].solid || BLOCKS[this.world.getBlock(Math.floor(sp.x), y + 1, Math.floor(sp.z))].solid)) y++;
      sp = { x: sp.x, y, z: sp.z, yaw: sp.yaw };
    }
    const p = this.player;
    p.spawnAt(sp); p.yaw = sp.yaw || 0; p.pitch = 0;
    p.hp = MAX_HP; p.air = MAX_AIR; p.alive = true; p.flying = false;
    this.profile.last = { world: type, mode };
    this.profile.visited[type] = true;
    if (Object.keys(WORLD_TYPES).every((k) => this.profile.visited[k])) this.achieve('weltenbummler');
    this.saveProfile();
    this.ui.setWorldLabel(WORLD_TYPES[type].icon + ' ' + WORLD_TYPES[type].name + ' · ' + (mode === 'creative' ? 'Kreativmodus' : 'Überlebensmodus'));
    this.ui.lastHp = -1; this.ui.lastAir = -2;
    this.ui.renderHotbar(); this.ui.showItemName(); this.updateViewModel();
    this.wasNight = this.isNight(); this.nightFlag = false;
    this.setState('playing');
    this.ui.hideScreens(); this.ui.setHud(true);
    this.ui.toast(WORLD_TYPES[type].icon + ' Willkommen in der ' + WORLD_TYPES[type].name + '!');
    this.tutorial.start();
    this.lockPointer();
  }

  joinRemoteWorld(d) {
    if (!WORLD_TYPES[d.world]) return;
    this.loadWorld(d.world, d.mode === 'creative' ? 'creative' : 'survival', false, { seed: d.seed | 0, edits: Array.isArray(d.edits) ? d.edits : [], time: +d.time || 0.1 });
  }

  defaultInv(creative) {
    const inv = new Array(36).fill(null);
    const s = (id, n = 1) => ({ id, n });
    if (creative) {
      [s('sword'), s('trident'), s('pistol'), s(B.GRASS, 64), s(B.PLANKS, 64), s(B.STONE_BRICKS, 64), s(B.GLASS, 64), s(B.CRYSTAL, 64), s(B.TORCH, 64)].forEach((x, i) => (inv[i] = x));
      inv[9] = s('ammo', 99);
    } else {
      [s('sword'), s('trident'), s('pistol'), s('pickaxe'), s(B.PLANKS, 24), s(B.TORCH, 8), s('potion', 2), s(B.GLASS, 8), s(B.METAL, 3)].forEach((x, i) => (inv[i] = x));
      inv[9] = s('ammo', 30);
    }
    return inv;
  }

  // ---------- Zustände ----------
  setState(s) {
    this.state = s;
    this.ui.setHint(s === 'playing' && !this.locked);
  }
  lockPointer() {
    // iPad/Touch: kein Pointer Lock – Umschauen per Ziehen/Wischen, Spiel gilt sofort als „aktiv“
    if (this.freeLook) { this.locked = true; this.ui.setHint(false); return; }
    try {
      const r = this.canvas.requestPointerLock();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
  pause() {
    if (this.state !== 'playing') return;
    this.setState('paused');
    this.input.mouseL = false;
    if (this.freeLook) this.locked = false;
    this.ui.show('pause', null);
    this.saveAll();
  }
  resume() {
    if (this.state === 'inventory') { this.ui.closeInventory(); sfx.close(); }
    if (this.state === 'dead' || this.state === 'menu') return;
    this.ui.hideScreens();
    this.setState('playing');
    this.ui.renderHotbar(); this.updateViewModel();
    this.lockPointer();
  }
  quitToMenu() {
    if (this.state === 'inventory') { this.ui.closeInventory(); sfx.close(); }
    this.saveAll();
    if (this.world && this.world.remote) { this.net.leaveAll(); }
    if (document.pointerLockElement) document.exitPointerLock();
    this.setState('menu');
    this.tutorial.render(); this.tutorial.renderGoals();
    this.ui.setHud(false);
    this.ui.show('menu', 'menu');
    if (this.world && this.world.remote) this.loadMenuWorld();
    else { this.menuCenter = this.player.pos.clone(); this.mobs.clear(); }
  }
  respawn() {
    const sp = this.world.findSpawn(Math.random);
    this.pregenerate(sp.x, sp.z, 2);
    const p = this.player;
    p.spawnAt(sp); p.hp = MAX_HP; p.air = MAX_AIR; p.alive = true;
    this.ui.lastHp = -1;
    this.ui.hideScreens();
    this.setState('playing');
    this.ui.toast('Du startest an einer neuen Stelle der Welt.');
    this.lockPointer();
  }

  // ---------- Eingabe ----------
  bindInput() {
    const keyMap = { KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint' };
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked && this.state === 'playing') this.pause();
      this.ui.setHint(this.state === 'playing' && !this.locked);
    });
    document.addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') {
        if (e.target.id === 'chatInput') {
          if (e.code === 'Enter') this.sendChat();
          if (e.code === 'Escape') this.closeChat();
        }
        return;
      }
      const k = keyMap[e.code];
      if (this.state === 'playing') {
        if (this.freeLook && e.code === 'Escape') { this.pause(); return; }
        if (this.freeLook && e.code === 'KeyQ' && !e.repeat) { this.input.mouseL = true; this.clickFresh = true; }
        if (this.freeLook && e.code === 'KeyR' && !e.repeat) this.use();
        if (k) { this.input[k] = true; if (k === 'sprint') this.input.down = true; }
        if (e.code === 'Space') {
          e.preventDefault();
          const now = performance.now();
          if (this.mode === 'creative' && !e.repeat && now - this.lastSpace < 300) { this.player.flying = !this.player.flying; this.player.vel.y = 0; this.ui.toast(this.player.flying ? '🕊 Fliegen an' : 'Fliegen aus'); if (this.player.flying) this.tutorial.event('fly'); }
          if (!e.repeat) this.lastSpace = now;
        }
        if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) this.select(n - 1); }
        if (e.code === 'KeyE') { this.openInventory(); }
        if (e.code === 'KeyF' && this.mode === 'creative') { this.player.flying = !this.player.flying; this.ui.toast(this.player.flying ? '🕊 Fliegen an' : 'Fliegen aus'); if (this.player.flying) this.tutorial.event('fly'); }
        if (e.code === 'KeyT') { e.preventDefault(); this.openChat(); }
        if (e.code === 'KeyH') { this.pause(); this.ui.show('help', 'pause'); }
        if (e.code === 'KeyP') this.pause();
      } else if (this.state === 'inventory') {
        if (e.code === 'KeyE' || e.code === 'Escape') this.resume();
      } else if (this.state === 'paused') {
        if (e.code === 'Escape' && document.querySelector('#pause.show')) this.resume();
      }
    });
    document.addEventListener('keyup', (e) => {
      if (this.freeLook && e.code === 'KeyQ') this.input.mouseL = false;
      const k = keyMap[e.code];
      if (k) { this.input[k] = false; if (k === 'sprint') this.input.down = false; }
    });
    window.addEventListener('blur', () => { for (const k in this.input) this.input[k] = false; });
    this.bindFreeLook();
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.freeLook) return;
      this.audioInit();
      if (this.state !== 'playing') return;
      if (!this.locked) { this.lockPointer(); return; }
      if (e.button === 0) { this.input.mouseL = true; this.clickFresh = true; }
      if (e.button === 2) this.use();
    });
    document.addEventListener('mouseup', (e) => { if (!this.freeLook && e.button === 0) this.input.mouseL = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (this.freeLook || !this.locked || this.state !== 'playing') return;
      const s = this.settings.sens * 0.00022;
      this.player.yaw -= e.movementX * s;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * s));
    });
    document.addEventListener('wheel', (e) => {
      if (this.freeLook || this.state !== 'playing') return;
      this.select((this.sel + (e.deltaY > 0 ? 1 : 8)) % 9);
    }, { passive: true });
  }

  // ---------- iPad / Trackpad / Touch (ohne Pointer Lock) ----------
  // Ziehen = umschauen, kurz tippen/klicken = Angriff, gedrückt halten = abbauen,
  // Zwei-Finger-Klick (Rechtsklick) = Block setzen / benutzen, Zwei-Finger-Wischen = umschauen.
  bindFreeLook() {
    const c = this.canvas;
    const look = (dx, dy, k) => {
      const s = this.settings.sens * k;
      this.player.yaw -= dx * s;
      this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - dy * s));
    };
    let drag = null, lastUse = 0;
    const useNow = () => { const t = performance.now(); if (t - lastUse < 350) return; lastUse = t; this.use(); };
    const startHold = () => { if (drag && !drag.moved) { drag.holding = true; this.input.mouseL = true; this.clickFresh = true; } };
    c.addEventListener('pointerdown', (e) => {
      if (!this.freeLook) return;
      this.audioInit();
      if (this.state !== 'playing') return;
      e.preventDefault();
      if (!this.locked) this.lockPointer();
      if (e.button === 2 || (e.button === 0 && e.ctrlKey)) { useNow(); return; }
      if (drag) {
        // zweiter Finger auf dem Bildschirm = benutzen / Block setzen
        if (e.pointerType === 'touch' && !drag.moved) { clearTimeout(drag.timer); this.input.mouseL = false; drag.moved = true; useNow(); }
        return;
      }
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, holding: false };
      drag.timer = setTimeout(startHold, 180);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.freeLook || !drag || e.pointerId !== drag.id || this.state !== 'playing') return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.moved && !drag.holding && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { drag.moved = true; clearTimeout(drag.timer); }
      if (drag.moved) look(dx, dy, 0.00055);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      clearTimeout(drag.timer);
      const tap = !drag.moved && !drag.holding;
      drag = null;
      if (!this.freeLook || this.state !== 'playing') { this.input.mouseL = false; return; }
      if (tap) { this.input.mouseL = true; this.clickFresh = true; setTimeout(() => { if (!drag) this.input.mouseL = false; }, 90); }
      else this.input.mouseL = false;
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('contextmenu', (e) => { if (this.freeLook && this.state === 'playing') useNow(); });
    c.addEventListener('wheel', (e) => {
      if (!this.freeLook || this.state !== 'playing') return;
      e.preventDefault();
      if (e.ctrlKey) return; // Pinch-Zoom ignorieren
      const m = e.deltaMode === 1 ? 16 : 1;
      look(-e.deltaX * m, -e.deltaY * m, 0.0004);
    }, { passive: false });
    ['gesturestart', 'gesturechange'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
    this.bindStick();
    // Hotbar antippen
    document.getElementById('hotbar').addEventListener('pointerdown', (e) => {
      if (!this.freeLook || this.state !== 'playing') return;
      const el = e.target.closest('.slot');
      if (!el) return;
      e.preventDefault();
      const i = [...el.parentNode.children].indexOf(el);
      if (i >= 0 && i < 9) this.select(i);
    });
  }

  // Bildschirm-Steuerknopf (nur ohne Pointer Lock): ziehen = umschauen, drücken = Angriff,
  // gedrückt halten = abbauen. Daneben ein Knopf zum Setzen/Benutzen.
  buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  bindStick() {
    const base = document.getElementById('stick'), knob = document.getElementById('stickKnob'), useBtn = document.getElementById('useBtn');
    if (!base) return;
    let st = null;
    const R = () => base.clientWidth * 0.42;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
    const hold = () => { if (st && !st.moved) { st.holding = true; base.classList.add('pressed'); this.input.mouseL = true; this.clickFresh = true; this.buzz(15); } };
    base.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.audioInit();
      if (this.state !== 'playing' || st) return;
      try { base.setPointerCapture(e.pointerId); } catch (err) {}
      const r = base.getBoundingClientRect();
      st = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, sx: e.clientX, sy: e.clientY, moved: false, holding: false };
      st.timer = setTimeout(hold, 220);
      base.classList.add('active');
    });
    base.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (!st.moved && Math.hypot(e.clientX - st.sx, e.clientY - st.sy) > 10) {
        st.moved = true; clearTimeout(st.timer);
        if (st.holding) { st.holding = false; this.input.mouseL = false; base.classList.remove('pressed'); }
      }
      if (!st.moved) return;
      let dx = e.clientX - st.sx, dy = e.clientY - st.sy;
      const d = Math.hypot(dx, dy), r = R();
      if (d > r) { dx *= r / d; dy *= r / d; }
      setKnob(dx, dy);
      this.stick.x = dx / r; this.stick.y = dy / r;
    });
    const end = (e) => {
      if (!st || e.pointerId !== st.id) return;
      clearTimeout(st.timer);
      const tap = !st.moved && !st.holding;
      st = null;
      this.stick.x = this.stick.y = 0; setKnob(0, 0);
      base.classList.remove('active', 'pressed');
      if (tap && this.state === 'playing') {
        this.input.mouseL = true; this.clickFresh = true; this.buzz(12);
        base.classList.add('pressed'); setTimeout(() => base.classList.remove('pressed'), 120);
        setTimeout(() => { if (!st) this.input.mouseL = false; }, 90);
      } else this.input.mouseL = false;
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
    base.addEventListener('contextmenu', (e) => e.preventDefault());
    useBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.audioInit();
      if (this.state !== 'playing') return;
      this.use(); this.buzz(20);
      useBtn.classList.add('pressed'); setTimeout(() => useBtn.classList.remove('pressed'), 140);
    });
    useBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  select(i) {
    if (i === this.sel) return;
    this.sel = i; this.mine.p = 0;
    this.ui.renderHotbar(); this.ui.showItemName(); this.updateViewModel();
  }
  openInventory() {
    for (const k in this.input) this.input[k] = false;
    this.state = 'inventory';
    if (document.pointerLockElement) document.exitPointerLock();
    this.ui.openInventory();
    sfx.open();
    this.tutorial.event('inventory');
  }
  openChat() {
    if (!this.net.connected) { this.ui.toast('Chat geht nur, wenn du mit einem Freund verbunden bist.'); return; }
    this.state = 'chat';
    for (const k in this.input) this.input[k] = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const el = document.getElementById('chatInput'); el.classList.remove('hidden'); el.value = ''; setTimeout(() => el.focus(), 30);
  }
  sendChat() {
    const el = document.getElementById('chatInput');
    const t = el.value.trim();
    if (t) { this.net.sendChat(t); this.ui.chat('Du: ' + t); }
    this.closeChat();
  }
  closeChat() {
    const el = document.getElementById('chatInput'); el.blur(); el.classList.add('hidden');
    this.setState('playing'); this.lockPointer();
  }

  // ---------- Inventar ----------
  held() { return this.inv[this.sel]; }
  countItem(id) { return this.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); }
  consumeItem(id, n = 1) {
    for (let i = 0; i < this.inv.length && n > 0; i++) {
      const s = this.inv[i];
      if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.inv[i] = null; }
    }
    this.ui.renderHotbar();
  }
  consumeSelected() {
    if (this.mode === 'creative') return;
    const s = this.inv[this.sel];
    if (!s) return;
    s.n--; if (s.n <= 0) { this.inv[this.sel] = null; this.updateViewModel(); }
    this.ui.renderHotbar();
  }
  giveItem(id, n, toast = false) {
    const max = maxStack(id);
    for (let i = 0; i < 36 && n > 0; i++) { const s = this.inv[i]; if (s && s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
    for (let i = 0; i < 36 && n > 0; i++) { if (!this.inv[i]) { const k = Math.min(n, max); this.inv[i] = { id, n: k }; n -= k; } }
    if (n > 0) this.ui.toast('🎒 Inventar voll!');
    if (toast) this.ui.toast('+ ' + itemName(id));
    this.ui.renderHotbar();
    if (this.inv[this.sel] && this.inv[this.sel].id === id) this.updateViewModel();
  }
  buy(item) {
    if (!item) return;
    if (this.profile.coins < item.cost) { this.ui.toast('Nicht genug Münzen!'); return; }
    this.addCoins(-item.cost, false);
    this.giveItem(item.id, item.n);
    sfx.coin();
    this.ui.toast('Gekauft: ' + (item.n > 1 ? item.n + '× ' : '') + itemName(item.id));
    this.saveProfile();
  }

  // ---------- Münzen & Erfolge ----------
  addCoins(n, count = true) {
    this.profile.coins = Math.max(0, this.profile.coins + n);
    if (n > 0 && count) {
      this.profile.totalCoins = (this.profile.totalCoins || 0) + n;
      this.achieve('erste_muenze');
      if (this.profile.totalCoins >= 100) this.achieve('reich');
    }
  }
  collectCoin(c) {
    this.tutorial.event('coin');
    if (c.key) this.collected.add(c.key);
    if (c.crystal) { this.addCoins(5); sfx.crystal(); this.ui.toast('💎 Kristallmünze! +5'); this.achieve('kristallmuenze'); }
    else { this.addCoins(1); sfx.coin(); }
  }
  achieve(id) {
    if (this.profile.ach[id]) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    this.profile.ach[id] = Date.now();
    this.ui.toast('🏆 Erfolg: ' + a.name + ' – ' + a.desc, 'ach');
    sfx.achievement();
    this.tutorial.event('ach');
    if (ACHIEVEMENTS.filter((x) => x.id !== 'blockmaster').every((x) => this.profile.ach[x.id])) setTimeout(() => this.achieve('blockmaster'), 1500);
    this.saveProfile();
  }
  onMobKilled(m) {
    this.tutorial.event('kill');
    const st = this.profile.stats;
    if (m.type === 'zombie') { st.zombies++; if (st.zombies >= 10) this.achieve('zombiejaeger'); }
    if (m.type === 'skeleton') { st.skeletons++; if (st.skeletons >= 5) this.achieve('knochenbrecher'); }
    if (m.type === 'cryer') { st.cryers++; this.achieve('kristalljaeger'); this.ui.toast('💎 Cryer besiegt!'); }
  }

  // ---------- Kampf & Schaden ----------
  damagePlayer(amount, src, cause) {
    const p = this.player;
    if (!p.alive || this.mode === 'creative' || this.state === 'menu') return;
    p.hp -= amount; p.lastHurt = 0; p.regenT = 0;
    this.ui.hurtFlash(); sfx.hurt();
    if (src && src.pos) {
      const d = p.pos.clone().sub(src.pos); d.y = 0; d.normalize();
      p.vel.x += d.x * 6; p.vel.z += d.z * 6; p.vel.y = Math.max(p.vel.y, 4);
    }
    if (p.hp <= 0) this.die(cause);
  }
  die(cause) {
    const p = this.player;
    p.alive = false; p.hp = 0;
    this.nightFlag = false;
    sfx.death();
    this.input.mouseL = false;
    this.state = 'dead';
    if (document.pointerLockElement) document.exitPointerLock();
    const txt = { Sturz: 'Du bist zu tief gefallen.', Ertrinken: 'Dir ist unter Wasser die Luft ausgegangen.', Lava: 'Du bist in Lava gefallen.', Feuer: 'Du bist verbrannt.', Leere: 'Du bist aus der Welt gefallen.' }[cause] || ('Besiegt von: ' + cause);
    document.getElementById('deathCause').textContent = txt;
    this.ui.show('dead', null);
    this.saveAll();
  }

  pickMob(maxDist, filter = () => true) {
    const eye = this.player.eyePos(), dir = this.player.lookDir();
    let best = null, bd = maxDist;
    for (const m of this.mobs.list) {
      if (m.dead || !filter(m)) continue;
      const t = rayAABB(eye, dir, m.min(), m.max());
      if (t >= 0 && t < bd) { bd = t; best = m; }
    }
    return best ? { mob: best, dist: bd } : null;
  }

  attack(mob, item) {
    const p = this.player;
    let dmg = item ? (item.damage || 1) : 1;
    if (item && item.type === 'trident' && p.inWater) dmg += 4;
    if (!p.onGround && p.vel.y < -1 && !p.inWater) { dmg = Math.round(dmg * 1.5); this.particles.emit(mob.pos.x, mob.pos.y + mob.h, mob.pos.z, [255, 240, 120], 8, 3, 0.4, true); }
    const d = mob.pos.clone().sub(p.pos); d.y = 0; d.normalize();
    mob.damage(dmg, d, 'player');
    sfx.hit();
  }

  shoot() {
    if (this.shootCd > 0) return;
    this.shootCd = 0.32;
    if (this.mode !== 'creative' && this.countItem('ammo') <= 0) {
      sfx.empty(); this.shootCd = 0.5;
      if (!this.noAmmoHint || performance.now() - this.noAmmoHint > 4000) { this.noAmmoHint = performance.now(); this.ui.toast('Keine Munition! Kaufe welche im Shop (Taste E).'); }
      return;
    }
    if (this.mode !== 'creative') this.consumeItem('ammo', 1);
    sfx.shoot();
    this.swingT = 0.15; this.flashT = 0.06;
    const eye = this.player.eyePos(), dir = this.player.lookDir();
    const hitBlock = this.world.raycast(eye, dir, 60);
    const maxD = hitBlock ? hitBlock.dist : 60;
    const hit = this.pickMob(maxD);
    const endD = hit ? hit.dist : maxD;
    const muzzle = new THREE.Vector3(0.28, -0.22, -0.9).applyMatrix4(this.camera.matrixWorld);
    this.projectiles.tracer(muzzle, eye.clone().addScaledVector(dir, endD));
    if (hit) { hit.mob.damage(ITEMS.pistol.damage, dir.clone().setY(0).normalize(), 'pistol'); sfx.hit(); }
    else if (hitBlock) this.particles.emit(eye.x + dir.x * endD, eye.y + dir.y * endD, eye.z + dir.z * endD, [80, 80, 80], 5, 2, 0.4);
    if (this.state === 'playing') this.ui.showItemName();
  }

  use() {
    const p = this.player;
    if (!p.alive || this.actionCd > 0) return;
    this.actionCd = 0.22;
    const s = this.held();
    const item = s && typeof s.id === 'string' ? ITEMS[s.id] : null;
    const eye = p.eyePos(), dir = p.lookDir();
    const target = this.world.raycast(eye, dir, this.mode === 'creative' ? 8 : 5.5);
    const vill = this.pickMob(4.5, (m) => m.type === 'villager');
    if (vill && (!target || vill.dist < target.dist)) { vill.mob.talk(); return; }
    if (target && target.id === B.CHEST) { this.openChest(target.x, target.y, target.z); return; }
    if (item) {
      if (item.type === 'potion') {
        if (p.hp >= MAX_HP) { this.ui.toast('Du hast schon volle Leben.'); return; }
        p.hp = Math.min(MAX_HP, p.hp + 10); sfx.drink(); this.consumeSelected(); this.ui.toast('❤ +10 Leben');
        this.particles.emit(p.pos.x, p.pos.y + 1, p.pos.z, [255, 90, 120], 12, 2, 0.8, true);
        return;
      }
      if (item.type === 'trident') {
        if (this.projectiles.hasTridentInFlight()) return;
        this.projectiles.trident(eye.clone().addScaledVector(dir, 0.6), dir);
        this.swingT = 0.3;
        return;
      }
      return;
    }
    if (s && typeof s.id === 'number' && target) {
      const replace = BLOCKS[target.id].cross && target.id !== B.TORCH;
      const x = replace ? target.x : target.x + target.nx, y = replace ? target.y : target.y + target.ny, z = replace ? target.z : target.z + target.nz;
      if (y < 1 || y >= H - 1) return;
      const cur = this.world.getBlock(x, y, z);
      const cb = BLOCKS[cur];
      if (cur && !(cb.liquid || cb.cross) ) return;
      const nb = BLOCKS[s.id];
      if (nb.solid) {
        const pw = p.w / 2;
        if (x + 1 > p.pos.x - pw && x < p.pos.x + pw && z + 1 > p.pos.z - pw && z < p.pos.z + pw && y + 1 > p.pos.y && y < p.pos.y + p.h) return;
        for (const m of this.mobs.list) {
          const mw = m.w / 2;
          if (!m.dead && x + 1 > m.pos.x - mw && x < m.pos.x + mw && z + 1 > m.pos.z - mw && z < m.pos.z + mw && y + 1 > m.pos.y && y < m.pos.y + m.h) return;
        }
      }
      if (nb.cross && !BLOCKS[this.world.getBlock(x, y - 1, z)].solid) return;
      this.world.setBlock(x, y, z, s.id);
      this.net.sendBlock(x, y, z, s.id);
      sfx.place(s.id); this.swingT = 0.2;
      this.consumeSelected();
      this.tutorial.event('placed');
      const st = this.profile.stats; st.placed++; if (st.placed >= 100) this.achieve('baumeister');
    }
  }

  breakTime(id, item) {
    const b = BLOCKS[id];
    if (b.hardness < 0) return Infinity;
    if (b.hardness === 0) return 0.05;
    let t = b.hardness * 0.9;
    const type = item ? item.type : null;
    if (b.tool === 'pick') t *= type === 'pick' ? 0.35 : 1.8;
    else if (type === 'pick') t *= 0.6;
    else if (type === 'sword' && (id === B.LEAVES || id === B.PINE_LEAVES)) t *= 0.3;
    return t;
  }

  breakBlock(x, y, z, id) {
    const w = this.world;
    let fill = B.AIR;
    if (y <= SEA) {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) if (w.getBlock(x + dx, y + dy, z + dz) === B.WATER) { fill = B.WATER; break; }
    }
    if (id === B.CHEST) { this.openChest(x, y, z); return; }
    w.setBlock(x, y, z, fill);
    this.net.sendBlock(x, y, z, fill);
    this.particles.blockBreak(x, y, z, id);
    sfx.break(id);
    this.tutorial.event('mined');
    if (this.mode !== 'creative') {
      const drop = BLOCKS[id].drop;
      if (drop && id !== B.TALL_GRASS && id !== B.SEAGRASS) this.giveItem(drop, 1);
      const st = this.profile.stats; st.mined++; if (st.mined >= 100) this.achieve('bergmann');
    }
    const above = w.getBlock(x, y + 1, z);
    if (BLOCKS[above].cross) { w.setBlock(x, y + 1, z, B.AIR); this.net.sendBlock(x, y + 1, z, B.AIR); }
  }

  openChest(x, y, z) {
    this.world.setBlock(x, y, z, B.CHEST_OPEN);
    this.net.sendBlock(x, y, z, B.CHEST_OPEN);
    sfx.chest();
    const n = 5 + Math.floor(Math.random() * 8);
    for (let i = 0; i < n; i++) this.coins.spawn(x + 0.5, y + 1.2, z + 0.5, false, null, new THREE.Vector3((Math.random() - 0.5) * 4, 5 + Math.random() * 3, (Math.random() - 0.5) * 4));
    if (Math.random() < 0.35) this.coins.spawn(x + 0.5, y + 1.2, z + 0.5, true, null, new THREE.Vector3(0, 7, 0));
    const loot = [['potion', 1], ['ammo', 15], [B.METAL, 2], [B.CRYSTAL, 3], ['potion', 2]];
    const l = Math.random() < 0.06 ? ['crystal_sword', 1] : loot[Math.floor(Math.random() * loot.length)];
    this.giveItem(l[0], l[1]);
    this.ui.toast('🧰 Schatz gefunden! + ' + (l[1] > 1 ? l[1] + '× ' : '') + itemName(l[0]));
    this.particles.emit(x + 0.5, y + 1, z + 0.5, [255, 220, 80], 20, 4, 0.8, true);
    this.achieve('schatz');
  }

  igniteMetal(x, y, z, mob) {
    const w = this.world;
    w.setBlock(x, y, z, B.FIRE);
    this.fires.push({ x, y, z, t: 8 + Math.random() * 4 });
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      if (Math.random() < 0.5) continue;
      const cur = w.getBlock(x + dx, y, z + dz);
      if ((cur === B.AIR || BLOCKS[cur].cross) && BLOCKS[w.getBlock(x + dx, y - 1, z + dz)].solid) {
        w.setBlock(x + dx, y, z + dz, B.FIRE);
        this.fires.push({ x: x + dx, y, z: z + dz, t: 5 + Math.random() * 5 });
      }
    }
    sfx.fire();
    this.particles.emit(x + 0.5, y + 0.6, z + 0.5, [255, 160, 40], 24, 4, 0.9, true);
    mob.damage(6, null, 'fire');
    if (mob.pos.distanceTo(this.player.pos) < 40) { this.achieve('feuerfalle'); this.ui.toast('🔥 Ein Skelett ist gegen Metall gestoßen – Feuer!'); }
  }

  // ---------- Hand / Waffe ----------
  updateViewModel() {
    const vm = this.viewModel;
    while (vm.children.length) vm.remove(vm.children[0]);
    const s = this.held();
    const id = s ? s.id : 'hand';
    let m = this.vmCache.get(id);
    if (!m) {
      m = new THREE.Group();
      if (id === 'hand') {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.6), new THREE.MeshLambertMaterial({ color: 0xd8a77c }));
        arm.position.set(0.35, -0.35, -0.5); arm.rotation.set(0.3, -0.2, 0);
        m.add(arm);
      } else if (typeof id === 'number' && !BLOCKS[id].cross) {
        const g = new THREE.BoxGeometry(0.32, 0.32, 0.32);
        const b = BLOCKS[id], uvT = 1 / ATLAS_TILES;
        const order = [2, 2, 0, 1, 2, 2]; // +x -x +y -y +z -z
        const uv = g.attributes.uv;
        for (let f = 0; f < 6; f++) {
          const tile = b.faces[order[f]];
          const tu = (tile % ATLAS_TILES) * uvT, tv = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * uvT;
          for (let v = 0; v < 4; v++) {
            const i = f * 4 + v;
            uv.setXY(i, tu + uv.getX(i) * uvT, tv + uv.getY(i) * uvT);
          }
        }
        const mat = b.group === 'glow' ? this.mats.glow : b.group === 'trans' ? new THREE.MeshLambertMaterial({ map: this.atlasTex, transparent: true }) : new THREE.MeshLambertMaterial({ map: this.atlasTex, alphaTest: 0.5 });
        const cube = new THREE.Mesh(g, mat);
        cube.position.set(0.42, -0.38, -0.62); cube.rotation.set(0.1, 0.7, 0);
        m.add(cube);
      } else {
        const c = itemIconCanvas(id);
        const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
        if (id === 'pistol') { plane.position.set(0.3, -0.26, -0.6); plane.rotation.set(0, 0.25, 0); }
        else { plane.position.set(0.36, -0.28, -0.6); plane.rotation.set(0.1, -0.5, 0.1); }
        m.add(plane);
      }
      this.vmCache.set(id, m);
    }
    vm.add(m);
    if (id === 'pistol') { this.flash.position.set(0.3, -0.22, -0.95); vm.add(this.flash); }
  }
  animateViewModel(dt) {
    const p = this.player;
    this.swingT = Math.max(0, this.swingT - dt);
    const bob = Math.sin(p.bob) * 0.025, bob2 = Math.abs(Math.cos(p.bob)) * 0.02;
    const sw = this.swingT > 0 ? Math.sin((this.swingT / 0.3) * Math.PI) : 0;
    const mining = this.input.mouseL && this.mine.p > 0 ? Math.sin(performance.now() / 70) * 0.3 : 0;
    this.viewModel.position.set(bob, bob2 - sw * 0.1, sw * 0.05);
    this.viewModel.rotation.set(-sw * 0.9 - Math.abs(mining), 0, sw * 0.3);
    this.flashT -= dt;
    this.flash.visible = this.flashT > 0;
  }

  // ---------- Spielschleife ----------
  loop(now) {
    requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.05) dt = 0.05;
    try { this.update(dt); } catch (err) { console.error(err); }
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    const p = this.player, cam = this.camera;
    if (!this.world) return;
    if (this.state === 'menu') {
      this.menuT += dt;
      this.time = (this.time + dt / (this.settings.dayMinutes * 60) * 0.5) % 1;
      const c = this.menuCenter;
      const r = 22, a = this.menuT * 0.06;
      cam.position.set(c.x + Math.cos(a) * r, c.y + (this.worldType === 'cave' ? 3 : 12), c.z + Math.sin(a) * r);
      cam.lookAt(c.x, c.y + (this.worldType === 'cave' ? 1 : 3), c.z);
      this.world.update(cam.position.x, cam.position.z, Math.min(this.settings.renderDist, 6), 6);
      this.viewModel.visible = false; this.highlight.visible = false;
      this.updateSky(dt);
      return;
    }
    this.viewModel.visible = true;
    this.world.update(p.pos.x, p.pos.z, this.settings.renderDist, 7);
    this.net.update(dt);
    if (this.state === 'playing') this.updatePlaying(dt);
    // Kamera
    const eye = p.eyePos();
    cam.position.set(eye.x, eye.y + Math.abs(Math.sin(p.bob)) * 0.04, eye.z);
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    this.animateViewModel(dt);
    this.updateSky(dt);
    this.ui.updateHUD(dt);
    // Uhr
    const t = this.time;
    const hours = t < 0.62 ? 6 + (t / 0.62) * 13 : (19 + ((t - 0.62) / 0.38) * 11) % 24;
    const hh = Math.floor(hours), mm = Math.floor((hours - hh) * 60 / 10) * 10;
    this.ui.setClock((this.isNight() ? '🌙 ' : '☀ ') + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'));
    this.ui.setNetLabel(this.net.connected ? '🌐 ' + (this.net.conns.length + 1) + ' Spieler' : '');
  }

  updatePlaying(dt) {
    const p = this.player, world = this.world;
    this.time = (this.time + dt / (this.settings.dayMinutes * 60)) % 1;
    const night = this.isNight();
    if (night && !this.wasNight && this.mode === 'survival' && p.alive) { this.nightFlag = true; this.ui.toast('🌙 Die Nacht bricht herein – Gegner kommen heraus!'); }
    if (!night && this.wasNight) { if (this.nightFlag && p.alive) this.achieve('nachtwache'); this.nightFlag = false; this.ui.toast('☀ Ein neuer Morgen!'); }
    this.wasNight = night;

    if (world.isLoaded(p.pos.x, p.pos.z)) {
      const px = p.pos.x, pz = p.pos.z;
      p.update(dt, this.input);
      // Schritte: alle ~1,8 Blöcke Laufstrecke ein Geräusch je nach Untergrund
      if (p.onGround && !p.inWater && !p.flying) {
        this.stepDist = (this.stepDist || 0) + Math.hypot(p.pos.x - px, p.pos.z - pz);
        if (this.stepDist > 1.8) {
          this.stepDist = 0;
          const under = world.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.2), Math.floor(p.pos.z));
          if (under) sfx.step(under);
        }
      } else this.stepDist = 1.2;
    }
    if (p.underwaterTime > 20) this.achieve('taucher');
    if (this.freeLook) {
      // Bildschirm-Knopf: wie ein Controller-Stick, je weiter ausgelenkt, desto schneller drehen
      const { x, y } = this.stick;
      const m = Math.hypot(x, y);
      if (m > 0.12) {
        const k = ((m - 0.12) / 0.88) ** 1.6 / m * 3.2 * dt * (this.settings.sens / 8);
        p.yaw -= x * k;
        p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch - y * k * 0.75));
      }
    }
    this.tutorial.update(dt);
    this.actionCd -= dt; this.shootCd -= dt;

    // Ziel & Aktionen
    const s = this.held();
    const item = s && typeof s.id === 'string' ? ITEMS[s.id] : null;
    const eye = p.eyePos(), dir = p.lookDir();
    const reach = this.mode === 'creative' ? 8 : 5.5;
    const target = world.raycast(eye, dir, reach);
    if (target) { this.highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); this.highlight.visible = true; }
    else this.highlight.visible = false;

    if (this.input.mouseL && p.alive) {
      if (item && item.type === 'pistol') { this.shoot(); this.clickFresh = false; }
      else {
        let attacked = false;
        if (this.clickFresh) {
          this.clickFresh = false;
          this.swingT = 0.3; sfx.swing();
          const r = item && item.type === 'trident' ? 4.2 : item && item.type === 'sword' ? 3.8 : 3.0;
          const hit = this.pickMob(r);
          if (hit && (!target || hit.dist < target.dist)) { this.attack(hit.mob, item); attacked = true; this.mine.p = 0; }
        }
        if (!attacked && target) {
          const key = target.x + ',' + target.y + ',' + target.z;
          if (this.mine.key !== key) { this.mine.key = key; this.mine.p = 0; }
          if (this.mode === 'creative') {
            if (this.actionCd <= 0 && target.id !== B.BEDROCK) {
              this.actionCd = 0.2; this.breakBlock(target.x, target.y, target.z, target.id);
            }
          } else {
            const bt = this.breakTime(target.id, item);
            this.mine.p += dt / bt;
            this.mine.digT = (this.mine.digT || 0) - dt;
            if (this.mine.digT <= 0) { this.mine.digT = 0.25; sfx.dig(target.id); }
            if (this.mine.p >= 1) { this.breakBlock(target.x, target.y, target.z, target.id); this.mine.p = 0; this.mine.key = null; }
          }
        } else if (!target) this.mine.p = 0;
      }
    } else { this.mine.p = 0; this.clickFresh = false; }
    this.ui.setMineProgress(this.mode === 'creative' ? 0 : Math.min(1, this.mine.p));

    this.mobs.update(dt);
    this.coins.update(dt, p);
    this.particles.update(dt);
    this.projectiles.update(dt);
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t -= dt;
      if (f.t <= 0) { if (world.getBlock(f.x, f.y, f.z) === B.FIRE) world.setBlock(f.x, f.y, f.z, B.AIR); this.fires.splice(i, 1); }
    }
    this.saveT += dt;
    if (this.saveT > 20) { this.saveT = 0; this.saveAll(); }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.game = new Game();
  } catch (e) {
    console.error(e);
    document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;color:#fff">BLOCKMASTER konnte nicht starten: ' + (e.message || e) + '<br>Bitte einen aktuellen Browser mit WebGL verwenden.</div>';
  }
});
