import * as THREE from 'three';
import { B, BLOCKS, atlasTileColor } from './blocks.js';
import { rayAABB } from './physics.js';
import { sfx } from './audio.js';

// ---------- Münzen ----------
const coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.07, 16);
coinGeo.rotateX(Math.PI / 2);
const coinEdgeGeo = new THREE.TorusGeometry(0.26, 0.03, 6, 20);
const crystalGeo = new THREE.OctahedronGeometry(0.3, 0);
const goldMat = new THREE.MeshLambertMaterial({ color: 0xffc83a, emissive: 0x7a4f00 });
const goldEdgeMat = new THREE.MeshLambertMaterial({ color: 0xffe68a, emissive: 0x806020 });
const crystalCoinMat = new THREE.MeshLambertMaterial({ color: 0xc58cff, emissive: 0x6a20c0, transparent: true, opacity: 0.92 });

export class Coins {
  constructor(game) { this.game = game; this.list = []; }
  spawn(x, y, z, crystal, key = null, vel = null) {
    const g = new THREE.Group();
    if (crystal) { g.add(new THREE.Mesh(crystalGeo, crystalCoinMat)); g.scale.set(0.9, 1.3, 0.9); }
    else { g.add(new THREE.Mesh(coinGeo, goldMat)); g.add(new THREE.Mesh(coinEdgeGeo, goldEdgeMat)); }
    g.position.set(x, y, z);
    this.game.scene.add(g);
    const c = { mesh: g, pos: g.position, crystal, key, baseY: y, t: Math.random() * 6, vel: vel ? vel.clone() : null, age: 0 };
    this.list.push(c);
    return c;
  }
  removeWhere(fn) {
    this.list = this.list.filter((c) => { if (fn(c)) { this.game.scene.remove(c.mesh); return false; } return true; });
  }
  update(dt, player) {
    const pp = player.pos;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      c.t += dt; c.age += dt;
      if (c.vel) {
        c.vel.y -= 18 * dt;
        c.pos.addScaledVector(c.vel, dt);
        const below = this.game.world.getBlock(Math.floor(c.pos.x), Math.floor(c.pos.y - 0.3), Math.floor(c.pos.z));
        if (BLOCKS[below].solid) { c.pos.y = Math.floor(c.pos.y - 0.3) + 1.3; c.vel = null; c.baseY = c.pos.y; }
      } else c.pos.y = c.baseY + Math.sin(c.t * 2.5) * 0.12;
      c.mesh.rotation.y += dt * 2.5;
      if (!player.alive) continue;
      const dx = pp.x - c.pos.x, dy = (pp.y + 0.9) - c.pos.y, dz = pp.z - c.pos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 7 && c.age > 0.4) { // Magnet
        const d = Math.sqrt(d2) || 1;
        c.pos.x += dx / d * dt * 7; c.pos.z += dz / d * dt * 7; c.baseY += dy / d * dt * 7; c.pos.y += dy / d * dt * 7;
      }
      if (d2 < 1.1 && c.age > 0.4) {
        this.game.scene.remove(c.mesh);
        this.list.splice(i, 1);
        this.game.collectCoin(c);
      }
    }
  }
  clear() { for (const c of this.list) this.game.scene.remove(c.mesh); this.list = []; }
}

// ---------- Partikel ----------
const pGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
export class Particles {
  constructor(scene) { this.scene = scene; this.list = []; this.pool = []; }
  emit(x, y, z, color, n = 10, speed = 3, life = 0.7, glow = false) {
    for (let i = 0; i < n; i++) {
      let m = this.pool.pop();
      if (!m) m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial());
      m.material.color.setRGB(color[0] / 255, color[1] / 255, color[2] / 255);
      m.material.transparent = glow; m.material.opacity = 1;
      m.position.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6);
      const s = 0.6 + Math.random() * 0.8; m.scale.set(s, s, s);
      this.scene.add(m);
      this.list.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed), life, max: life, grav: glow ? -1 : 12 });
    }
  }
  blockBreak(x, y, z, id) {
    const b = BLOCKS[id];
    const c = atlasTileColor[b.faces[2]] || [200, 200, 200];
    this.emit(x + 0.5, y + 0.5, z + 0.5, c, 14, 3.5, 0.6);
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.v.y -= p.grav * dt;
      p.m.position.addScaledVector(p.v, dt);
      const k = Math.max(0, p.life / p.max);
      p.m.scale.setScalar(k * 0.9 + 0.1);
      if (p.life <= 0) { this.scene.remove(p.m); this.pool.push(p.m); this.list.splice(i, 1); }
    }
  }
  clear() { for (const p of this.list) { this.scene.remove(p.m); this.pool.push(p.m); } this.list = []; }
}

// ---------- Projektile (Pfeile, Dreizack) & Schussspuren ----------
const arrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.7);
const arrowMat = new THREE.MeshLambertMaterial({ color: 0x8a6a40 });
const tridentMat = new THREE.MeshLambertMaterial({ color: 0x4fd6d6, emissive: 0x0a4a4a });

function tridentMesh() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.3), tridentMat); g.add(shaft);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.06), tridentMat); bar.position.z = 0.62; g.add(bar);
  for (const x of [-0.16, 0, 0.16]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, x ? 0.25 : 0.32), tridentMat); p.position.set(x, 0, 0.75 + (x ? 0 : 0.04)); g.add(p); }
  return g;
}

export class Projectiles {
  constructor(game) { this.game = game; this.list = []; this.tracers = []; }
  arrow(from, dir, owner) {
    const m = new THREE.Mesh(arrowGeo, arrowMat);
    m.position.copy(from);
    this.game.scene.add(m);
    this.list.push({ kind: 'arrow', m, vel: dir.clone().multiplyScalar(22), life: 4, owner });
  }
  trident(from, dir) {
    const m = tridentMesh();
    m.position.copy(from);
    this.game.scene.add(m);
    this.list.push({ kind: 'trident', m, vel: dir.clone().multiplyScalar(26), life: 3.0, returning: false, stuck: 0, hitSet: new Set() });
    sfx.throw();
  }
  tracer(from, to) {
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.9 }));
    this.game.scene.add(l);
    this.tracers.push({ l, life: 0.08 });
  }
  hasTridentInFlight() { return this.list.some((p) => p.kind === 'trident'); }
  update(dt) {
    const game = this.game, world = game.world, player = game.player;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i]; t.life -= dt;
      if (t.life <= 0) { game.scene.remove(t.l); t.l.geometry.dispose(); this.tracers.splice(i, 1); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      const pos = p.m.position;
      let remove = p.life <= 0;
      if (p.kind === 'arrow') {
        p.vel.y -= 9 * dt;
        pos.addScaledVector(p.vel, dt);
        p.m.lookAt(pos.clone().add(p.vel));
        if (BLOCKS[world.getBlock(Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z))].solid) remove = true;
        const pp = player.pos;
        if (player.alive && Math.abs(pos.x - pp.x) < 0.45 && Math.abs(pos.z - pp.z) < 0.45 && pos.y > pp.y && pos.y < pp.y + 1.8) {
          game.damagePlayer(3, p.owner, 'Pfeil'); remove = true;
        }
      } else if (p.kind === 'trident') {
        const eye = player.eyePos();
        if (!p.returning) {
          const inWater = BLOCKS[world.getBlock(Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z))].liquid;
          p.vel.y -= (inWater ? 2 : 6) * dt;
          const step = p.vel.clone().multiplyScalar(dt);
          const len = step.length();
          const dir = step.clone().normalize();
          // Treffer bei Gegnern
          for (const mob of game.mobs.list) {
            if (mob.dead || p.hitSet.has(mob)) continue;
            const t = rayAABB(pos, dir, mob.min(), mob.max());
            if (t >= 0 && t <= len + 0.3) {
              mob.damage(inWater ? 12 : 9, p.vel.clone().normalize(), 'trident');
              p.hitSet.add(mob);
              sfx.hit();
            }
          }
          pos.add(step);
          if (BLOCKS[world.getBlock(Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z))].solid || p.life < 1.6) p.returning = true;
          p.m.lookAt(pos.clone().add(p.vel));
        } else {
          const to = eye.clone().sub(pos);
          const d = to.length();
          to.normalize();
          pos.addScaledVector(to, Math.min(d, dt * 30));
          p.m.lookAt(eye);
          p.m.rotateY(Math.PI);
          if (d < 1.0) remove = true;
          p.life = Math.max(p.life, 0.5);
        }
      }
      if (remove) { game.scene.remove(p.m); this.list.splice(i, 1); }
    }
  }
  clear() {
    for (const p of this.list) this.game.scene.remove(p.m);
    for (const t of this.tracers) this.game.scene.remove(t.l);
    this.list = []; this.tracers = [];
  }
}
