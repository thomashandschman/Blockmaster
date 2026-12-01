import { BLOCKS, B } from './blocks.js';

const EPS = 0.001;

export function isSolid(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  return BLOCKS[id].solid;
}

// Bewegt eine Box (Fußmittelpunkt pos, Breite w, Höhe h) achsenweise durch die Voxelwelt.
export function moveBody(world, e, dt) {
  const res = { onGround: false, hitX: false, hitZ: false, hitCeil: false };
  const w2 = e.w / 2;
  // Y
  e.pos.y += e.vel.y * dt;
  {
    const minX = Math.floor(e.pos.x - w2 + EPS), maxX = Math.floor(e.pos.x + w2 - EPS);
    const minZ = Math.floor(e.pos.z - w2 + EPS), maxZ = Math.floor(e.pos.z + w2 - EPS);
    if (e.vel.y < 0) {
      const y = Math.floor(e.pos.y);
      outer: for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        if (isSolid(world, x, y, z)) { e.pos.y = y + 1; e.vel.y = 0; res.onGround = true; break outer; }
      }
    } else if (e.vel.y > 0) {
      const y = Math.floor(e.pos.y + e.h);
      outer2: for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        if (isSolid(world, x, y, z)) { e.pos.y = y - e.h - EPS; e.vel.y = 0; res.hitCeil = true; break outer2; }
      }
    }
  }
  const minY = Math.floor(e.pos.y + EPS), maxY = Math.floor(e.pos.y + e.h - EPS);
  // X
  e.pos.x += e.vel.x * dt;
  {
    const minZ = Math.floor(e.pos.z - w2 + EPS), maxZ = Math.floor(e.pos.z + w2 - EPS);
    const x = e.vel.x > 0 ? Math.floor(e.pos.x + w2) : Math.floor(e.pos.x - w2);
    if (e.vel.x !== 0) {
      outer3: for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) {
        if (isSolid(world, x, y, z)) {
          e.pos.x = e.vel.x > 0 ? x - w2 - EPS : x + 1 + w2 + EPS;
          e.vel.x = 0; res.hitX = true; break outer3;
        }
      }
    }
  }
  // Z
  e.pos.z += e.vel.z * dt;
  {
    const minX = Math.floor(e.pos.x - w2 + EPS), maxX = Math.floor(e.pos.x + w2 - EPS);
    const z = e.vel.z > 0 ? Math.floor(e.pos.z + w2) : Math.floor(e.pos.z - w2);
    if (e.vel.z !== 0) {
      outer4: for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        if (isSolid(world, x, y, z)) {
          e.pos.z = e.vel.z > 0 ? z - w2 - EPS : z + 1 + w2 + EPS;
          e.vel.z = 0; res.hitZ = true; break outer4;
        }
      }
    }
  }
  // Bodenkontakt prüfen (auch wenn vel.y == 0)
  if (!res.onGround) {
    const y = Math.floor(e.pos.y - 0.01);
    const minX = Math.floor(e.pos.x - w2 + EPS), maxX = Math.floor(e.pos.x + w2 - EPS);
    const minZ = Math.floor(e.pos.z - w2 + EPS), maxZ = Math.floor(e.pos.z + w2 - EPS);
    outer5: for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      if (isSolid(world, x, y, z) && e.pos.y - y - 1 < 0.02) { res.onGround = true; break outer5; }
    }
  }
  return res;
}

export function blockAtBody(world, e, yOff) {
  return world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y + yOff), Math.floor(e.pos.z));
}

export function bodyTouches(world, e, id) {
  const w2 = e.w / 2;
  for (let x = Math.floor(e.pos.x - w2); x <= Math.floor(e.pos.x + w2); x++)
    for (let y = Math.floor(e.pos.y); y <= Math.floor(e.pos.y + e.h); y++)
      for (let z = Math.floor(e.pos.z - w2); z <= Math.floor(e.pos.z + w2); z++)
        if (world.getBlock(x, y, z) === id) return { x, y, z };
  return null;
}

// Strahl gegen AABB (Slab-Test). Gibt Distanz oder -1 zurück.
export function rayAABB(o, d, min, max) {
  let tmin = -Infinity, tmax = Infinity;
  for (const a of ['x', 'y', 'z']) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < min[a] || o[a] > max[a]) return -1; continue; }
    let t1 = (min[a] - o[a]) / d[a], t2 = (max[a] - o[a]) / d[a];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  if (tmax < 0) return -1;
  return Math.max(0, tmin);
}

export { B };
