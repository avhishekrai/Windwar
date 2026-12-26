import * as T from "three";
import { waterLevel } from "./land.js";
import { rainStrength } from "./weatherUniforms.js";
import { impact } from "./animalImpact.js";
import { makeFlames } from "./campFlames.js";

const pace = [7.2, 7, 5.8, 4.9, 5.8, 6.9, 6.2];
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const direction = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const depthFor = (a) => Math.max(0.09, 0.31 * a.scale);

// Search by walking distance, with a penalty for crossing the burning front.
// Yield between rings so a herd looking for water doesn't stall rendering.
export function* findShore(world, a) {
  const start = { x: a.x, z: a.z, i: 0, j: 0, cost: 0 },
    stride = 1.5,
    depth = depthFor(a);
  const bins = [[start]],
    costs = new Map([[0, 0]]),
    cache = new Map();
  function node(i, j) {
    const id = i * 256 + j;
    if (cache.has(id)) return cache.get(id);
    const x = start.x + i * stride,
      z = start.z + j * stride;
    const { h, slope } = world.sample(x, z);
    let point = null;
    if (
      world.wildlifeAllowed?.(x,z)!==false &&
      slope < 0.78 &&
      h < 307 &&
      !world.blocked(x, h + 0.06, z, 0.43 * a.scale + 0.045, 1.48 * a.scale)
    ) {
      const water = waterLevel(x, z) - h;
      const risk = world.fireSources?.some(
        (f) =>
          Math.abs(f.y - h) < 3 &&
          (f.x - x) ** 2 + (f.z - z) ** 2 < (f.radius + 0.35) ** 2,
      );
      point = { i, j, x, z, water, risk: risk ? 4 : 0 };
    }
    cache.set(id, point);
    return point;
  }
  let work = 0;
  for (let k = 0; k < bins.length && k <= 480; k++) {
    for (const p of bins[k] || []) {
      if (costs.get(p.i * 256 + p.j) !== p.cost) continue;
      if (p.water >= depth) {
        const path = [];
        for (let n = p; n.parent; n = n.parent)
          path.unshift({ x: n.x, z: n.z });
        return path;
      }
      if (++work % 92 === 0) yield;
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const i = p.i + di,
            j = p.j + dj,
            id = i * 256 + j;
          const base = p.cost + (di && dj ? 21 : 15);
          if (base > 480 || costs.get(id) <= base) continue;
          const b = node(i, j);
          if (!b) continue;
          const cost = base + b.risk * 10;
          if (costs.get(id) <= cost) continue;
          const mid = node(p.i + di * 0.5, p.j + dj * 0.5);
          if (!mid) continue;
          costs.set(id, cost);
          (bins[cost] ??= []).push({ ...b, cost, parent: p });
        }
    }
  }
  return [];
}

function cancelHunt(a) {
  a.prey = a.attack = null;
  a.feed = a.chase = a.load = a.snap = a.gape = a.rear = a.swipe = 0;
  a.action = "flee";
}
function clearPath(a) {
  a.shoreSearch = null;
  a.shorePath = null;
  a.route = [];
  a.planIn = 0;
}
// Fire is evaluated before the regular hunt/forage decision. Damage is
// fractional because small animals have just one hit point.
export function animalExposure(world, a, dt) {
  const b = (a.burn ??= { time: 0, contact: 0, wet: 0, retry: 0, shake: 0 });
  const depth = waterLevel(a.x, a.z) - a.y;
  b.wet = Math.max(0, b.wet - dt);
  b.retry = Math.max(0, b.retry - dt);
  b.shake = Math.max(0, b.shake - dt);
  if (depth < -0.2) {
    b.bank ??= {};
    b.bank.x = a.x;
    b.bank.z = a.z;
  }
  if (b.time > 0 && depth >= depthFor(a)) {
    b.time = b.contact = 0;
    b.wet = 5;
    b.shake = 0.95;
    b.splash = { x: a.x, z: a.z, y: waterLevel(a.x, a.z) };
    a.escapeTime = 0;
    clearPath(a);
  }
  let heat = 0;
  for (const f of world.fireSources || []) {
    if (a.y > f.y + f.height + 0.12 || a.y + 1.4 * a.scale < f.y) continue;
    const r = f.radius + 0.16 * a.scale;
    if ((a.x - f.x) ** 2 + (a.z - f.z) ** 2 < r * r)
      heat = Math.max(heat, f.heat);
  }
  b.contact =
    heat > 0.36 ? b.contact + dt * heat : Math.max(0, b.contact - 2 * dt);
  const ignite =
    !b.time && b.contact >= 0.38 && !b.wet && rainStrength.value < 0.22;
  if (ignite) {
    b.time = 10;
    b.retry = 0;
    b.fallback = a.yaw;
    clearPath(a);
    if (a.rig.parts.length)
      impact(a, 0, { x: Math.cos(a.yaw), z: Math.sin(a.yaw) });
  }
  if (b.time) {
    b.time = Math.max(0, b.time - dt * (1 + 9 * rainStrength.value));
    if (!b.time) clearPath(a);
  }
  const damage =
    dt *
    (heat * 0.22 + (b.time ? 0.052 : 0)) *
    (a.young ? 1 : [2, 2, 1, 1, 2, 3, 6][a.kind]);
  if (damage >= a.hp) {
    impact(a, a.hp, { x: Math.cos(a.yaw), z: Math.sin(a.yaw) });
    b.time = 0;
    clearPath(a);
    return null;
  }
  a.hp -= damage;
  a.fireRoll = b.shake
    ? 0.17 * Math.sin(29 * b.shake) * Math.sin((Math.PI * b.shake) / 0.95)
    : b.time
      ? 0.052 * Math.sin(a.phase * 1.4)
      : 0;
  if (!b.time && !a.wading && !b.shake) return null;
  cancelHunt(a);
  if (!b.time) {
    if (b.shake > 0.4) return { goal: a.yaw, speed: 0 };
    if (depth < -0.16) {
      a.wading = false;
      clearPath(a);
      return null;
    }
    // Go back up the bank we just crossed. The normal land AI avoids water.
    a.wading = true;
    return {
      goal: b.bank ? direction(a, b.bank) : a.yaw + Math.PI,
      speed: 1.65,
    };
  }
  if (!a.shorePath && !a.shoreSearch && !b.retry)
    a.shoreSearch = findShore(world, a);
  if (a.shoreSearch) {
    const result = a.shoreSearch.next();
    if (result.done) {
      a.shoreSearch = null;
      if (result.value.length) {
        const path = result.value;
        // Join the route at the nearest point after moving during the search.
        let nearest = 0;
        for (let i = 1; i < path.length; i++)
          if (distance(a, path[i]) < distance(a, path[nearest])) nearest = i;
        a.shorePath = path.slice(nearest);
        a.route = [];
        a.planIn = 0;
        a.wading = true;
      } else b.retry = 2;
    }
  }
  const speed = pace[a.kind] * (a.young ? 0.8 : 1);
  if (a.shorePath) {
    const path = a.shorePath;
    while (path.length > 1 && distance(a, path[0]) < 0.49) path.shift();
    const d = distance(a, path[0]);
    if (d < (b.closest ?? Infinity) - 0.08 || b.target !== path[0]) {
      b.target = path[0];
      b.closest = d;
      b.stall = 0;
    } else b.stall += dt;
    if (b.stall > 1.3) {
      clearPath(a);
      b.retry = 0.35;
    } else
      return {
        goal: direction(a, path[0]),
        speed: depth > -0.35 ? Math.min(speed, 2.35) : speed,
      };
  }
  // If a shoreline is out of range, keep escaping the hottest nearby cells.
  return { goal: a.escapeTime ? a.escapeYaw : b.fallback, speed };
}

export function animalFireVisuals(scene) {
  const pool = [];
  let used = 0,
    clock = 0;
  function allocate() {
    const root = new T.Group();
    root.name = "Wildlife fire";
    const flames = makeFlames(root);
    const geo = new T.BufferGeometry(),
      points = new T.Float32BufferAttribute(new Float32Array(54), 3);
    geo.setAttribute("position", points);
    const droplets = new T.Points(
      geo,
      new T.PointsMaterial({
        size: 0.052,
        color: 0xc1edff,
        transparent: true,
        depthWrite: false,
      }),
    );
    droplets.frustumCulled = false;
    const ring = new T.Mesh(
      new T.RingGeometry(0.91, 1, 36),
      new T.MeshBasicMaterial({
        color: 0xb8e0ee,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(root, droplets, ring);
    const fx = { root, flames, droplets, ring, points };
    pool.push(fx);
    return fx;
  }
  return (animals, dt) => {
    clock += dt;
    used = 0;
    for (const a of animals) {
      const b = a.burn;
      if (!a.hp || !a.rig.visible || (!b?.time && !b?.shake)) continue;
      const fx = pool[used++] ?? allocate(),
        { root, flames, droplets, ring, points } = fx;
      root.visible = !!b.time;
      ring.visible = droplets.visible = !!b.shake;
      if (b.time) {
        const part = a.rig.parts[0];
        if (!part) continue;
        root.position.setFromMatrixPosition(part.matrix);
        root.position.y += 0.04 * a.scale;
        const strength = Math.min(1, b.time, Math.max(0.12, (10 - b.time) * 3));
        root.scale.setScalar(a.scale * 0.84 * Math.sqrt(strength));
        flames.update(clock + a.phase * 0.017, true);
        flames.flames.material.uniforms.level.value *= 0.7;
      } else {
        const t = 0.95 - b.shake;
        ring.position.copy(b.splash);
        ring.position.y += 0.065;
        droplets.position.copy(ring.position);
        ring.scale.setScalar((0.28 + t * 1.85) * a.scale);
        ring.material.opacity = b.shake * 0.65;
        droplets.material.opacity = Math.max(0, 1 - t * 1.7);
        for (let i = 0; i < 18; i++) {
          const angle = i * 2.4,
            r = (0.16 + t * (0.9 + (i % 4) * 0.31)) * a.scale;
          points.setXYZ(
            i,
            Math.cos(angle) * r,
            (2 + (i % 5) * 0.38) * t - 4.9 * t * t,
            Math.sin(angle) * r,
          );
        }
        points.needsUpdate = true;
      }
    }
    for (let i = used; i < pool.length; i++)
      pool[i].root.visible =
        pool[i].droplets.visible =
        pool[i].ring.visible =
          false;
  };
}
