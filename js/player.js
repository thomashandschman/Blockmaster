import * as THREE from 'three';
import { moveBody, bodyTouches } from './physics.js';
import { B, BLOCKS } from './blocks.js';

export const MAX_HP = 30, MAX_AIR = 10;

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.w = 0.6; this.h = 1.8; this.eye = 1.62;
    this.yaw = 0; this.pitch = 0;
    this.hp = MAX_HP; this.air = MAX_AIR; this.alive = true;
    this.onGround = false; this.flying = false; this.inWater = false; this.headInWater = false;
    this.fallStart = null; this.airT = 0; this.regenT = 0; this.lastHurt = 0; this.burnT = 0; this.hurtCd = 0;
    this.underwaterTime = 0; this.bob = 0;
  }
  eyePos() { return new THREE.Vector3(this.pos.x, this.pos.y + this.eye, this.pos.z); }
  lookDir() {
    return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  spawnAt(p) { this.pos.set(p.x, p.y + 0.01, p.z); this.vel.set(0, 0, 0); this.fallStart = null; }

  update(dt, input) {
    const game = this.game, world = game.world;
    const creative = game.mode === 'creative';
    if (!creative) this.flying = false;
    const feetId = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.2), Math.floor(this.pos.z));
    const bodyId = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.9), Math.floor(this.pos.z));
    const headId = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + this.eye), Math.floor(this.pos.z));
    const wasInWater = this.inWater;
    this.inWater = BLOCKS[feetId].liquid || BLOCKS[bodyId].liquid;
    this.headInWater = headId === B.WATER;
    const inLava = feetId === B.LAVA || bodyId === B.LAVA;
    if (this.inWater && !wasInWater && this.vel.y < -6) game.sfx.splash();

    // Eingabe -> Wunschrichtung
    const f = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const s = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wish = new THREE.Vector3(-sin * f + cos * s, 0, -cos * f - sin * s);
    if (wish.lengthSq() > 0) wish.normalize();
    let speed = input.sprint ? 6.4 : 4.4;

    if (this.flying) {
      speed = input.sprint ? 18 : 10;
      this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, 10 * dt);
      this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, 10 * dt);
      const vy = (input.jump ? 1 : 0) - (input.down ? 1 : 0);
      this.vel.y += (vy * 9 - this.vel.y) * Math.min(1, 10 * dt);
    } else if (this.inWater) {
      speed = this.headInWater ? 3.0 : 3.4;
      this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, 6 * dt);
      this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, 6 * dt);
      this.vel.y -= 9 * dt;
      if (input.jump) this.vel.y += 22 * dt;
      this.vel.y = Math.max(-3.5, Math.min(4.5, this.vel.y));
      if (inLava) this.vel.multiplyScalar(0.9);
      this.fallStart = null;
    } else {
      const accel = this.onGround ? 14 : 3.5;
      this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);
      this.vel.y -= 28 * dt;
      if (input.jump && this.onGround) { this.vel.y = 8.6; }
      this.vel.y = Math.max(-45, this.vel.y);
    }

    // Wasserrand hochklettern
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(this.vel.y), Math.abs(this.vel.x), Math.abs(this.vel.z)) * dt / 0.4));
    let res;
    for (let i = 0; i < steps; i++) res = moveBody(world, this, dt / steps);
    if (this.inWater && (res.hitX || res.hitZ) && input.jump) this.vel.y = 5.5;
    const landed = !this.onGround && res.onGround;
    this.onGround = res.onGround;
    if (this.flying && this.onGround && !input.jump) this.flying = false;

    // Fallschaden
    if (!this.onGround && !this.inWater && !this.flying) {
      if (this.fallStart === null || this.vel.y > 0) this.fallStart = this.pos.y;
    }
    if (landed && this.fallStart !== null) {
      const dist = this.fallStart - this.pos.y;
      if (dist > 3.6 && !creative) game.damagePlayer(Math.floor(dist - 3), null, 'Sturz');
      this.fallStart = null;
    }
    if (this.onGround || this.inWater) this.fallStart = null;

    // Luft unter Wasser
    if (this.headInWater) {
      this.underwaterTime += dt;
      this.airT += dt;
      if (this.airT >= 1.2) {
        this.airT = 0;
        if (this.air > 0) { this.air--; if (Math.random() < 0.5) game.sfx.bubble(); }
        else game.damagePlayer(1, null, 'Ertrinken');
      }
    } else {
      this.underwaterTime = 0;
      this.airT += dt;
      if (this.airT > 0.25 && this.air < MAX_AIR) { this.air++; this.airT = 0; }
    }

    // Lava & Feuer
    this.burnT -= dt;
    if (inLava && this.burnT <= 0) { this.burnT = 0.5; game.damagePlayer(4, null, 'Lava'); }
    else if (bodyTouches(world, this, B.FIRE) && this.burnT <= 0) { this.burnT = 0.6; game.damagePlayer(2, null, 'Feuer'); }

    // Regeneration (keine Hungerleiste – Leben kommen langsam zurück)
    this.lastHurt += dt;
    if (this.lastHurt > 6 && this.hp < MAX_HP && this.alive) {
      this.regenT += dt;
      if (this.regenT > 2.5) { this.regenT = 0; this.hp = Math.min(MAX_HP, this.hp + 1); }
    }
    if (this.pos.y < -20) game.damagePlayer(100, null, 'Leere');

    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hs > 0.5) this.bob += dt * hs * 2.2; else this.bob *= 0.9;
  }
}
