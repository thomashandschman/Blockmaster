import * as THREE from 'three';
import { moveBody, bodyTouches } from './physics.js';
import { B, BLOCKS } from './blocks.js';
import { SEA, H } from './world.js';
import { sfx } from './audio.js';

const geoCache = new Map();
function boxGeo(w, h, d) {
  const k = w + ',' + h + ',' + d;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(k);
}

class ModelBuilder {
  constructor() { this.mats = []; }
  mat(color, emissive = 0, opacity = 1) {
    const m = new THREE.MeshLambertMaterial({ color, emissive, transparent: opacity < 1, opacity });
    m.userData.baseEmissive = new THREE.Color(emissive);
    this.mats.push(m);
    return m;
  }
  part(w, h, d, color, x = 0, y = 0, z = 0, emissive = 0, opacity = 1) {
    const m = new THREE.Mesh(boxGeo(w, h, d), this.mat(color, emissive, opacity));
    m.position.set(x, y, z);
    return m;
  }
  // Glied mit Gelenk oben
  limb(w, h, d, color, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    g.add(this.part(w, h, d, color, 0, -h / 2, 0));
    return g;
  }
}

function buildZombie(mb) {
  const g = new THREE.Group();
  const skin = 0x6e9a62, shirt = 0x6e5a44, pants = 0x3c4256;
  const legL = mb.limb(0.25, 0.75, 0.25, pants, -0.13, 0.75, 0), legR = mb.limb(0.25, 0.75, 0.25, pants, 0.13, 0.75, 0);
  g.add(legL, legR);
  g.add(mb.part(0.56, 0.7, 0.3, shirt, 0, 1.1, 0));
  g.add(mb.part(0.3, 0.2, 0.31, 0x544432, 0.1, 0.85, 0.005));
  g.add(mb.part(0.12, 0.18, 0.31, skin, -0.16, 1.2, 0.01)); // Riss im Hemd
  const armL = mb.limb(0.2, 0.7, 0.2, skin, -0.38, 1.42, 0), armR = mb.limb(0.2, 0.7, 0.2, skin, 0.38, 1.42, 0);
  armL.rotation.x = armR.rotation.x = -1.45;
  g.add(armL, armR);
  const head = new THREE.Group(); head.position.y = 1.7;
  head.add(mb.part(0.48, 0.48, 0.48, skin));
  head.add(mb.part(0.12, 0.07, 0.02, 0x1a1a1a, -0.11, 0.04, 0.245));
  head.add(mb.part(0.12, 0.07, 0.02, 0x1a1a1a, 0.11, 0.04, 0.245));
  head.add(mb.part(0.05, 0.05, 0.02, 0xc02020, -0.11, 0.04, 0.252, 0x600000));
  head.add(mb.part(0.05, 0.05, 0.02, 0xc02020, 0.11, 0.04, 0.252, 0x600000));
  head.add(mb.part(0.22, 0.05, 0.02, 0x2e3a28, 0, -0.12, 0.245));
  head.add(mb.part(0.5, 0.1, 0.5, 0x4a6a40, 0, 0.22, 0)); // Haare
  g.add(head);
  return { g, legL, legR, armL, armR, head };
}

function buildSkeleton(mb) {
  const g = new THREE.Group();
  const bone = 0xdedbd0, dark = 0x8a877c;
  const legL = mb.limb(0.12, 0.8, 0.12, bone, -0.12, 0.8, 0), legR = mb.limb(0.12, 0.8, 0.12, bone, 0.12, 0.8, 0);
  g.add(legL, legR);
  g.add(mb.part(0.1, 0.65, 0.1, bone, 0, 1.12, 0));
  for (let i = 0; i < 3; i++) g.add(mb.part(0.42, 0.06, 0.2, i % 2 ? dark : bone, 0, 1.0 + i * 0.16, 0));
  g.add(mb.part(0.36, 0.08, 0.16, bone, 0, 0.82, 0));
  const armL = mb.limb(0.11, 0.7, 0.11, bone, -0.28, 1.42, 0), armR = mb.limb(0.11, 0.7, 0.11, bone, 0.28, 1.42, 0);
  g.add(armL, armR);
  const bow = new THREE.Group(); bow.position.set(0, -0.62, 0.05);
  bow.add(mb.part(0.05, 0.8, 0.05, 0x6b4a2a, 0, 0, 0.12));
  bow.add(mb.part(0.02, 0.76, 0.02, 0xeeeeee, 0, 0, 0.0));
  armL.add(bow);
  const head = new THREE.Group(); head.position.y = 1.68;
  head.add(mb.part(0.44, 0.44, 0.44, bone));
  head.add(mb.part(0.12, 0.12, 0.02, 0x111111, -0.1, 0.03, 0.225));
  head.add(mb.part(0.12, 0.12, 0.02, 0x111111, 0.1, 0.03, 0.225));
  head.add(mb.part(0.06, 0.06, 0.02, 0x222222, 0, -0.07, 0.225));
  head.add(mb.part(0.28, 0.04, 0.02, 0x333333, 0, -0.15, 0.225));
  g.add(head);
  return { g, legL, legR, armL, armR, head };
}

const ROBES = [0x3f7a4a, 0x35588c, 0x7a4f2e, 0x8a3a3a];
function buildVillager(mb, rnd) {
  const g = new THREE.Group();
  const robe = ROBES[Math.floor(rnd * ROBES.length)], skin = 0xd6a678;
  const legL = mb.limb(0.2, 0.4, 0.2, 0x3a2e24, -0.12, 0.4, 0), legR = mb.limb(0.2, 0.4, 0.2, 0x3a2e24, 0.12, 0.4, 0);
  g.add(legL, legR);
  g.add(mb.part(0.58, 0.95, 0.38, robe, 0, 0.82, 0));
  g.add(mb.part(0.6, 0.08, 0.4, 0x5a3e22, 0, 0.62, 0)); // Gürtel
  g.add(mb.part(0.66, 0.2, 0.26, robe, 0, 1.08, 0.24)); // verschränkte Arme
  g.add(mb.part(0.2, 0.18, 0.2, skin, 0, 1.08, 0.3));
  const head = new THREE.Group(); head.position.y = 1.55;
  head.add(mb.part(0.46, 0.46, 0.46, skin));
  head.add(mb.part(0.1, 0.08, 0.02, 0xffffff, -0.1, 0.04, 0.235));
  head.add(mb.part(0.1, 0.08, 0.02, 0xffffff, 0.1, 0.04, 0.235));
  head.add(mb.part(0.05, 0.08, 0.02, 0x2a4a2a, -0.08, 0.04, 0.24));
  head.add(mb.part(0.05, 0.08, 0.02, 0x2a4a2a, 0.12, 0.04, 0.24));
  head.add(mb.part(0.34, 0.14, 0.04, 0x8a6a50, 0, -0.16, 0.235)); // Bart
  head.add(mb.part(0.74, 0.06, 0.74, 0xd8bc62, 0, 0.26, 0)); // Hut
  head.add(mb.part(0.42, 0.2, 0.42, 0xd8bc62, 0, 0.38, 0));
  head.add(mb.part(0.43, 0.05, 0.43, 0x9a3030, 0, 0.31, 0));
  g.add(head);
  return { g, legL, legR, head };
}

function buildCryer(mb) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const crystal = 0x7ec8ff, deep = 0x3d7fe0, glow = 0x1a4a90;
  body.add(mb.part(0.8, 0.55, 0.85, crystal, 0, 0.62, -0.3, glow));
  body.add(mb.part(0.6, 0.4, 0.6, deep, 0, 0.88, -0.35, glow));
  body.add(mb.part(0.55, 0.42, 0.45, 0xa8dcff, 0, 0.6, 0.3, glow));
  // Augen
  for (const [x, y, s] of [[-0.13, 0.66, 0.14], [0.13, 0.66, 0.14], [-0.2, 0.75, 0.06], [0.2, 0.75, 0.06], [-0.07, 0.78, 0.06], [0.07, 0.78, 0.06]]) {
    body.add(mb.part(s, s, 0.03, 0xe070ff, x, y, 0.53, 0xb030ff));
  }
  // Kristallspitzen
  const spikes = [];
  for (const [x, z, h, r] of [[0, -0.3, 0.5, 0], [-0.22, -0.45, 0.35, 0.35], [0.22, -0.2, 0.4, -0.3], [0.05, -0.62, 0.3, 0.2]]) {
    const s = mb.part(0.13, h, 0.13, 0xc58cff, x, 1.05 + h / 2 - 0.1, z, 0x7a2ad0);
    s.rotation.z = r; s.rotation.x = -0.2;
    body.add(s); spikes.push(s);
  }
  const legs = [];
  const zs = [0.3, 0.08, -0.16, -0.42];
  for (const side of [-1, 1]) {
    zs.forEach((z, i) => {
      const leg = new THREE.Group(); leg.position.set(side * 0.3, 0.62, z);
      const upper = mb.part(0.6, 0.09, 0.09, deep, side * 0.27, 0.13, 0, glow);
      upper.rotation.z = side * 0.45;
      const lower = mb.part(0.09, 0.78, 0.09, 0x2a5fb8, side * 0.58, -0.12, 0, 0x102a60);
      lower.rotation.z = -side * 0.28;
      leg.add(upper, lower);
      leg.userData.phase = i * 1.3 + (side > 0 ? Math.PI : 0);
      leg.rotation.y = side * (i - 1.5) * 0.25;
      leg.userData.baseY = leg.rotation.y;
      g.add(leg); legs.push(leg);
    });
  }
  return { g, legs, body, spikes };
}

const TYPES = {
  zombie: { name: 'Zombie', hp: 20, speed: 2.4, dmg: 3, w: 0.6, h: 1.9, hostile: true, coins: [1, 3] },
  skeleton: { name: 'Skelett', hp: 16, speed: 6.4, dmg: 2, w: 0.5, h: 1.9, hostile: true, coins: [2, 3] },
  villager: { name: 'Dorfbewohner', hp: 20, speed: 1.4, dmg: 0, w: 0.6, h: 2.0, hostile: false, coins: [0, 0] },
  cryer: { name: 'Cryer', hp: 34, speed: 3.3, dmg: 7, w: 1.2, h: 1.1, hostile: true, coins: [0, 0] },
};

const VILLAGER_LINES = [
  'Hallo, Abenteurer!', 'Schönes Wetter heute, oder?', 'Pass nachts auf die Zombies auf!',
  'Ich habe gehört, in den Höhlen gibt es leuchtende Kristalle.', 'Skelette hassen Metall… es fängt sofort Feuer!',
  'Die Cryers sind aus purem Kristall. Gefährlich!', 'Willkommen in unserem Dorf!', 'Hast du schon alle vier Welten besucht?',
  'Unter Wasser lauern auch Zombies.', 'Werde zum Blockmaster!',
];

export class Mob {
  constructor(game, type, x, y, z) {
    this.game = game; this.type = type; this.def = TYPES[type];
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3();
    this.w = this.def.w; this.h = this.def.h;
    this.hp = this.def.hp; this.yaw = Math.random() * Math.PI * 2;
    this.attackCd = 0; this.hurtT = 0; this.anim = Math.random() * 10; this.onGround = false;
    this.wanderT = 0; this.wanderDir = new THREE.Vector3(); this.dead = false; this.deadT = 0;
    this.state = 'idle'; this.stateT = 0; this.shootCd = 2 + Math.random() * 2; this.fireT = 0;
    this.talkCd = 0; this.giftGiven = false;
    const mb = new ModelBuilder();
    const r = Math.random();
    this.model = type === 'zombie' ? buildZombie(mb) : type === 'skeleton' ? buildSkeleton(mb) : type === 'villager' ? buildVillager(mb, r) : buildCryer(mb);
    this.mats = mb.mats;
    this.mesh = this.model.g;
    this.mesh.position.copy(this.pos);
    game.scene.add(this.mesh);
  }
  get hostile() { return this.def.hostile; }
  min() { return new THREE.Vector3(this.pos.x - this.w / 2, this.pos.y, this.pos.z - this.w / 2); }
  max() { return new THREE.Vector3(this.pos.x + this.w / 2, this.pos.y + this.h, this.pos.z + this.w / 2); }
  center() { return new THREE.Vector3(this.pos.x, this.pos.y + this.h / 2, this.pos.z); }

  damage(amount, dir, source) {
    if (this.dead) return;
    this.hp -= amount;
    this.hurtT = 0.3;
    if (dir) { this.vel.x += dir.x * 7; this.vel.z += dir.z * 7; this.vel.y = Math.max(this.vel.y, 4.5); }
    this.game.particles.emit(this.pos.x, this.pos.y + this.h * 0.6, this.pos.z, this.type === 'cryer' ? [150, 200, 255] : this.type === 'skeleton' ? [230, 230, 220] : [170, 40, 40], 6, 2.5, 0.4);
    if (this.type === 'villager') { this.state = 'flee'; this.stateT = 4; }
    if (this.hp <= 0) this.die(source);
  }
  die(source) {
    this.dead = true; this.deadT = 0;
    const g = this.game;
    if (this.type === 'cryer') sfx.shatter(); else sfx.hit();
    const [a, b] = this.def.coins;
    const n = a + Math.floor(Math.random() * (b - a + 1));
    for (let i = 0; i < n; i++) g.coins.spawn(this.pos.x, this.pos.y + 1, this.pos.z, false, null, new THREE.Vector3((Math.random() - 0.5) * 4, 5, (Math.random() - 0.5) * 4));
    if (this.type === 'cryer') {
      g.coins.spawn(this.pos.x, this.pos.y + 1, this.pos.z, true, null, new THREE.Vector3(0, 6, 0));
      g.particles.emit(this.pos.x, this.pos.y + 0.6, this.pos.z, [190, 140, 255], 30, 6, 1.0, true);
    }
    if (this.type === 'skeleton' && Math.random() < 0.4) g.giveItem('ammo', 5, true);
    g.onMobKilled(this);
  }

  update(dt) {
    const game = this.game, world = game.world, player = game.player;
    const m = this.model;
    if (this.dead) {
      this.deadT += dt;
      this.mesh.rotation.z = Math.min(Math.PI / 2, this.deadT * 6);
      this.mesh.position.y = this.pos.y + Math.min(0.3, this.deadT);
      return this.deadT > 0.9;
    }
    this.attackCd -= dt; this.hurtT -= dt; this.stateT -= dt; this.shootCd -= dt; this.talkCd -= dt;
    const feet = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.3), Math.floor(this.pos.z));
    const inWater = feet === B.WATER || world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 1), Math.floor(this.pos.z)) === B.WATER;
    const toP = player.pos.clone().sub(this.pos);
    const distH = Math.hypot(toP.x, toP.z);
    const dist = toP.length();
    let want = new THREE.Vector3();
    let speed = this.def.speed;
    const canSeeTarget = player.alive && dist < (this.type === 'skeleton' ? 30 : 22);

    if (this.hostile && canSeeTarget) {
      if (distH > 0.9) want.set(toP.x, 0, toP.z).normalize();
      else this.yaw = Math.atan2(toP.x, toP.z);
      this.state = this.state === 'charge' ? 'charge' : 'chase';
    } else if (this.type === 'villager' && this.state === 'flee' && this.stateT > 0) {
      want.set(-toP.x, 0, -toP.z).normalize(); speed = 3.5;
    } else {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2 + Math.random() * 4;
        if (Math.random() < 0.4) this.wanderDir.set(0, 0, 0);
        else { const a = Math.random() * Math.PI * 2; this.wanderDir.set(Math.cos(a), 0, Math.sin(a)); }
      }
      want.copy(this.wanderDir); speed *= 0.5;
      if (this.type === 'villager' && distH < 4 && player.alive) { want.set(0, 0, 0); this.yaw = Math.atan2(toP.x, toP.z); }
    }

    // Cryer: Kristall-Schockwelle
    if (this.type === 'cryer') {
      if (this.state === 'charge') {
        want.set(0, 0, 0);
        const k = 1 + Math.sin(performance.now() / 50) * 0.08 * (1.2 - this.stateT);
        m.body.scale.setScalar(k);
        for (const mt of this.mats) mt.emissiveIntensity = 1 + (1.2 - this.stateT) * 3;
        if (this.stateT <= 0) {
          this.state = 'chase'; this.attackCd = 3; m.body.scale.setScalar(1);
          for (const mt of this.mats) mt.emissiveIntensity = 1;
          game.particles.emit(this.pos.x, this.pos.y + 0.7, this.pos.z, [170, 210, 255], 40, 9, 0.6, true);
          sfx.shatter();
          if (dist < 4 && player.alive) game.damagePlayer(this.def.dmg, this, 'Cryer-Schockwelle');
        }
      } else if (dist < 2.8 && this.attackCd <= 0 && player.alive) {
        this.state = 'charge'; this.stateT = 1.2; sfx.cryerCharge();
      }
    }

    // Skelett: Pfeile aus der Distanz
    if (this.type === 'skeleton' && canSeeTarget && dist > 6 && dist < 20 && this.shootCd <= 0) {
      this.shootCd = 2.5 + Math.random() * 1.5;
      const from = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
      const target = player.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
      const dir = target.sub(from).normalize(); dir.y += 0.04 * dist / 10;
      game.projectiles.arrow(from.add(dir.clone().multiplyScalar(0.6)), dir.normalize(), this);
      sfx.rattle();
    }

    // Bewegung
    if (want.lengthSq() > 0) this.yaw = Math.atan2(want.x, want.z);
    if (inWater) speed *= 0.65;
    const accel = this.onGround || inWater ? 12 : 3;
    this.vel.x += (want.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (want.z * speed - this.vel.z) * Math.min(1, accel * dt);
    if (inWater) {
      // schwimmen bzw. zum Spieler auf/ab tauchen
      const targetY = this.hostile && canSeeTarget ? player.pos.y : this.pos.y + 0.5;
      this.vel.y += ((targetY - this.pos.y) * 2.5 - this.vel.y) * Math.min(1, 3 * dt);
      this.vel.y -= 2 * dt;
    } else this.vel.y -= 28 * dt;
    this.vel.y = Math.max(-40, this.vel.y);
    const steps = Math.max(1, Math.ceil(Math.abs(this.vel.y * dt) / 0.4));
    let res;
    for (let s = 0; s < steps; s++) res = moveBody(world, this, dt / steps);
    this.onGround = res.onGround;
    if ((res.hitX || res.hitZ) && (this.onGround || inWater) && want.lengthSq() > 0) this.vel.y = inWater ? 5 : 8.4;
    if (this.pos.y < -10) return true;

    // Angriff
    if (this.hostile && this.type !== 'cryer' && player.alive && distH < 1.25 && Math.abs(toP.y) < 1.7 && this.attackCd <= 0) {
      this.attackCd = this.type === 'skeleton' ? 0.8 : 1.0;
      game.damagePlayer(this.def.dmg, this, this.def.name);
    }

    // Skelett trifft Metall -> Feuer!
    if (this.type === 'skeleton') {
      const hit = bodyTouches(world, this, B.METAL);
      if (hit) game.igniteMetal(hit.x, hit.y, hit.z, this);
    }
    // Feuer & Lava
    if (bodyTouches(world, this, B.FIRE) || bodyTouches(world, this, B.LAVA)) {
      this.fireT -= dt;
      if (this.fireT <= 0) { this.fireT = 0.6; this.damage(3, null, 'fire'); }
    }

    // Animation
    const moving = Math.hypot(this.vel.x, this.vel.z);
    this.anim += dt * (2 + moving * 2.2);
    const sw = Math.sin(this.anim) * Math.min(1, moving / 2) * 0.8;
    if (m.legL) { m.legL.rotation.x = sw; m.legR.rotation.x = -sw; }
    if (m.armL && this.type === 'skeleton') { m.armL.rotation.x = -sw * 0.8 - (this.state === 'chase' ? 0.8 : 0); m.armR.rotation.x = sw * 0.8; }
    if (m.armL && this.type === 'zombie') { m.armL.rotation.x = -1.45 + sw * 0.15; m.armR.rotation.x = -1.45 - sw * 0.15; }
    if (m.legs) for (const leg of m.legs) leg.rotation.y = leg.userData.baseY + Math.sin(this.anim * 1.6 + leg.userData.phase) * 0.35 * Math.min(1, moving / 1.5 + 0.1);
    if (m.head && this.type !== 'cryer') m.head.rotation.y = 0;
    const flash = this.hurtT > 0;
    for (const mt of this.mats) mt.emissive.copy(flash ? new THREE.Color(0x902020) : mt.userData.baseEmissive);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    return false;
  }

  talk() {
    if (this.talkCd > 0) return;
    this.talkCd = 1.5;
    sfx.villager();
    const line = VILLAGER_LINES[Math.floor(Math.random() * VILLAGER_LINES.length)];
    this.game.ui.toast('🧑‍🌾 Dorfbewohner: „' + line + '“');
    if (!this.giftGiven && Math.random() < 0.35) {
      this.giftGiven = true;
      this.game.coins.spawn(this.pos.x, this.pos.y + 1.6, this.pos.z, false, null, new THREE.Vector3(0, 4, 0));
    }
  }

  remove() {
    this.game.scene.remove(this.mesh);
    for (const m of this.mats) m.dispose();
  }
}

export class MobManager {
  constructor(game) { this.game = game; this.list = []; this.spawnT = 2; this.groanT = 5; }
  clear() { for (const m of this.list) m.remove(); this.list = []; }
  spawn(type, x, y, z) { const m = new Mob(this.game, type, x, y, z); this.list.push(m); return m; }
  count(fn) { return this.list.filter(fn).length; }

  update(dt) {
    const game = this.game, p = game.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      const far = m.pos.distanceTo(p.pos) > 80;
      const remove = m.update(dt) || far || !game.world.isLoaded(m.pos.x, m.pos.z);
      if (remove) { m.remove(); this.list.splice(i, 1); }
    }
    this.groanT -= dt;
    if (this.groanT <= 0) {
      this.groanT = 4 + Math.random() * 6;
      const near = this.list.find((m) => !m.dead && m.type === 'zombie' && m.pos.distanceTo(p.pos) < 14);
      if (near) sfx.groan();
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 1.2; this.trySpawn(); }
  }

  trySpawn() {
    const game = this.game, world = game.world, p = game.player;
    if (!p.alive) return;
    const night = game.isNight();
    const hostiles = this.count((m) => m.hostile && !m.dead);
    const villagers = this.count((m) => m.type === 'villager');
    const cap = game.settings.difficulty === 'leicht' ? 6 : game.settings.difficulty === 'schwer' ? 18 : 12;

    // Dorfbewohner bei Hütten
    if (villagers < 6) {
      for (const h of world.huts) {
        const d = Math.hypot(h.x - p.pos.x, h.z - p.pos.z);
        if (d < 50 && d > 6 && !this.list.some((m) => m.type === 'villager' && Math.hypot(m.pos.x - h.x, m.pos.z - h.z) < 10)) {
          for (let i = 0; i < 2; i++) this.spawn('villager', h.x + (i ? 2.5 : -2.5), h.y + 0.1, h.z - 4.5);
          break;
        }
      }
    }
    if (hostiles >= cap) return;
    const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 18;
    const x = Math.floor(p.pos.x + Math.cos(a) * r), z = Math.floor(p.pos.z + Math.sin(a) * r);
    if (!world.isLoaded(x, z)) return;
    const pick = (opts) => { let s = Math.random() * opts.reduce((a, o) => a + o[1], 0); for (const [t, w] of opts) { s -= w; if (s <= 0) return t; } return opts[0][0]; };
    const underground = world.type === 'cave' || p.pos.y < world.surfaceY(Math.floor(p.pos.x), Math.floor(p.pos.z)) - 8;

    if (underground) {
      // Luft mit festem Boden in der Nähe der Spielerhöhe suchen
      for (let dy = -10; dy <= 10; dy++) {
        const y = Math.floor(p.pos.y) + dy;
        if (y < 2 || y > H - 3) continue;
        if (world.getBlock(x, y, z) === B.AIR && world.getBlock(x, y + 1, z) === B.AIR && BLOCKS[world.getBlock(x, y - 1, z)].solid) {
          const t = pick(world.type === 'cave' ? [['zombie', 4], ['skeleton', 3], ['cryer', 3]] : [['zombie', 5], ['skeleton', 3], ['cryer', 2]]);
          if (t === 'cryer' && (world.getBlock(x + 1, y, z) !== B.AIR || world.getBlock(x - 1, y, z) !== B.AIR)) return;
          this.spawn(t, x + 0.5, y, z + 0.5);
          return;
        }
      }
      return;
    }
    const sy = world.surfaceY(x, z);
    const top = world.getBlock(x, sy, z);
    if (top === B.WATER) {
      // Zombies unter Wasser – auch am Tag
      if (this.count((m) => m.type === 'zombie' && !m.dead) < 4 && Math.random() < 0.5) {
        let y = sy; while (y > 1 && world.getBlock(x, y - 1, z) === B.WATER) y--;
        if (sy - y >= 2) this.spawn('zombie', x + 0.5, y, z + 0.5);
      }
      return;
    }
    if (!night) return;
    if (!BLOCKS[top].solid) return;
    const y = sy + 1;
    if (world.getBlock(x, y, z) !== B.AIR && !BLOCKS[world.getBlock(x, y, z)].cross) return;
    const t = pick(world.type === 'ice' ? [['zombie', 4], ['skeleton', 3], ['cryer', 3]] : [['zombie', 5], ['skeleton', 3], ['cryer', 1.5]]);
    this.spawn(t, x + 0.5, y, z + 0.5);
  }
}
