import * as T from "three";
import { waterLevel, trail, noise, hash } from "./land.js";
import { cityLot } from "./district.js";
import { wind, windDirection, rainStrength } from "./weatherUniforms.js";
import { step, paintScars } from "./burnMap.js";
import { makeFlames } from "./campFlames.js";
import { createCampSmoke } from "./campSmoke.js";

const key = (i, j) => i * 65536 + j,
  tick = 0.2,
  limit = 112;
const dirs = [];
for (let x = -1; x <= 1; x++)
  for (let z = -1; z <= 1; z++) if (x || z) dirs.push([x, z, Math.hypot(x, z)]);

export function createSpread(world) {
  const active = new Map(),
    marks = new Map(),
    warming = new Map();
  let time = 0,
    acc = 0,
    damp = 0;
  function sample(i, j) {
    const x = (i + 0.5) * step,
      z = (j + 0.5) * step;
    if (cityLot(x, z) || world.campClear?.(x, z)) return null;
    const { h: y, slope } = world.sample(x, z);
    if (y < waterLevel(x, z) + 0.25 || y > 380 || world.campCovered?.(x, z, y))
      return null;
    // The spatial index stores tree trunks and rocks in eight-metre bins.
    const bucket = world.obstacles?.get(
      Math.floor(x / 8) * 4096 + Math.floor(z / 8),
    );
    let tree;
    for (const row of bucket || []) {
      const [tx, , tz, r, height] = row;
      if (
        height >= 4 &&
        Math.floor(tx / step) === i &&
        Math.floor(tz / step) === j
      )
        tree = row;
      else if (height < 4 && Math.hypot(tx - x, tz - z) < r) return null;
    }
    if (
      !tree &&
      (slope > 0.83 ||
        y < 1 ||
        Math.abs(x - trail(z)) + noise(x, z, 3) * 0.73 < 0.99)
    )
      return null;
    const seed = hash(i, j);
    return {
      i,
      j,
      x,
      y,
      z,
      seed,
      tree,
      age: 0,
      char: 0,
      heat: 0,quench:0,
      life: tree ? 13 + 5 * seed : 5.5 + 2 * seed,
    };
  }
  function light(a, hops) {
    const id = key(a.i, a.j);
    if (active.size >= limit || marks.has(id)) return;
    // Place each tongue on the actual slope so the flames hug uneven ground.
    a.base=Array.from({length:4},(_,k)=>{
      const angle=a.seed*13+k*2.4;
      return world.sample(a.x+.41*Math.cos(angle),a.z+.41*Math.sin(angle)).h;
    });
    a.hops = hops;
    a.expire = time + 145;
    active.set(id, a);
    marks.set(id, a);
    warming.delete(id);
  }
  function ignite(p) {
    if (damp > 0 || rainStrength.value > 0.002 || cityLot(p.x, p.z)) return;
    const i = Math.floor(p.x / step),
      j = Math.floor(p.z / step);
    let best,
      dist = 1.32;
    for (let u = i - 1; u <= i + 1; u++)
      for (let v = j - 1; v <= j + 1; v++) {
        const a = sample(u, v);
        if (!a) continue;
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (d < dist && Math.abs(a.y - p.y) < 1.1) {
          dist = d;
          best = a;
        }
      }
    if (best) light(best, 0);
  }
  function advance() {
    const rain = rainStrength.value,
      air = windDirection.value;
    const raining = rain > 0.002;
    damp = raining ? 5 : Math.max(0, damp - tick);
    if (raining) warming.clear();
    const pending = [];
    for (const [id, a] of active) {
      a.age += tick;
      a.life -= tick;
      a.quench = (a.quench || 0) + (raining ? tick * (0.19 + rain * 1.3) : 0);
      a.char = Math.min(1, a.char + tick * (a.tree ? 0.22 : 0.52));
      if (a.life <= 0 || a.quench >= 1) {
        active.delete(id);
        continue;
      }
      if (damp > 0 || a.age < 0.45 || a.hops >= 26 || a.life < 0.6) continue;
      for (const [dx, dz, length] of dirs) {
        const i = a.i + dx,
          j = a.j + dz,
          k = key(i, j);
        if (marks.has(k)) continue;
        const along = (dx * air.x + dz * air.y) / length;
        const speed = Math.max(
          0.03,
          0.45 + wind.value * (0.92 * along + 0.47 * Math.max(0, along)),
        );
        if (speed < 0.09) continue;
        let b = warming.get(k);
        if (!b) {
          b = sample(i, j);
          if (!b) continue;
          warming.set(k, b);
        }
        const slope = (b.y - a.y) / (length * step);
        if (Math.abs(slope) > 0.92) continue;
        if (length > 1 && (!sample(a.i + dx, a.j) || !sample(a.i, a.j + dz)))
          continue;
        // Use the strongest incoming front so crowded cells do not ignite instantly.
        const rate =
          (speed * (1 + 0.3 * slope)) / (length * (0.73 + 0.56 * b.seed));
        if (rate > (b.rate || 0)) {
          b.rate = rate;
          b.hops = a.hops + 1;
        }
      }
    }
    for (const [id, b] of warming) {
      if (!b.rate) {
        warming.delete(id);
        continue;
      }
      b.heat += tick * b.rate;
      b.rate = 0;
      if (b.heat >= 1) pending.push(b);
    }
    for (const a of pending) light(a, a.hops);
    for (const [id, a] of marks) {
      if (a.expire <= time) marks.delete(id);
      else if (a.expire - time < 20)
        a.char = Math.min(a.char, (a.expire - time) / 20);
    }
  }
  function update(dt, p) {
    acc += dt;
    while (acc >= tick) {
      acc -= tick;
      time += tick;
      const dirty = marks.size > 0;
      advance();
      if (dirty) paintScars(marks.values(), p);
    }
  }
  return { active, marks, ignite, update };
}

// Use a single flame batch and a single smoke batch for the whole moving front.
export function wildfire(world) {
  const sim = createSpread(world);
  world.burningCells = sim.active;
  const renderer = effects(world);
  let time = 0;
  function update(dt, p) {
    time += dt;
    sim.update(dt, p);
    renderer(sim.active.values(), time, p);
  }
  return { ignite: sim.ignite, update };
}

function effects(world) {
  const {scene} = world;
  const root = new T.Group();
  root.name = "Wildfire";
  scene.add(root);
  const { flames, sparks } = makeFlames(root);
  sparks.visible = false;
  const smoke = createCampSmoke(scene, root).object;
  smoke.frustumCulled = flames.frustumCulled = false;
  const buffer = (mesh, name, n, count) => {
    const attr = new T.InstancedBufferAttribute(
      new Float32Array(count * n),
      n,
    ).setUsage(T.DynamicDrawUsage);
    mesh.geometry.setAttribute(name, attr);
    return attr;
  };
  const centers = buffer(flames, "flameCenter", 3, limit * 20),
    sizes = buffer(flames, "flameShape", 3, limit * 20);
  const clouds = buffer(smoke, "puffCenter", 3, limit * 4),
    looks = buffer(smoke, "puffLook", 4, limit * 4),
    ages = buffer(smoke, "puffAge", 1, limit * 4);
  const uniforms = flames.material.uniforms;
  const glow = new T.PointLight(0xff822b, 0, 12, 1.85);
  // Three specializes every lit shader for the number of visible lights.
  scene.add(glow);
  root.visible = false;
  world.warmFire = () => {
    root.visible = smoke.visible = flames.visible = sparks.visible = true;
    sparks.frustumCulled = false;
    sparks.geometry.setDrawRange(0, 0);
    flames.geometry.instanceCount = smoke.geometry.instanceCount = 0;
    return () => { root.visible = sparks.visible = false; };
  };
  return (cells, t, player) => {
    let n = 0,
      m = 0,
      power = 0;
    glow.position.setScalar(0);
    const air = windDirection.value;
    for (const a of cells) {
      const heat = Math.min(1, a.age * 2, a.life * 0.7, 1 - a.quench);
      if (!heat || Math.hypot(a.x - player.x, a.z - player.z) > 120) continue;
      const seed = a.seed * 13;
      for (let k = 0; k < 4; k++) {
        const angle = seed + k * 2.4;
        centers.setXYZ(
          n,
          a.x + 0.41 * Math.cos(angle),
          a.base[k] - 0.045,
          a.z + 0.41 * Math.sin(angle),
        );
        sizes.setXYZ(
          n++,
          0.69 * heat,
          (0.78 + 0.48 * Math.sin(angle) * 0.5) * heat,
          angle,
        );
      }
      let height = 0;
      if (a.tree) {
        const [x, y, z, r, h] = a.tree;
        height = Math.min(h * 0.89, a.age * 2.2);
        for (let k = 0; k < 16; k++) {
          const f = k / 16,
            angle = k * 2.4 + seed;
          const radius =
            r +
            0.06 +
            Math.min(1, (height / h) * 1.6) * Math.sin(f * Math.PI) * h * 0.066;
          centers.setXYZ(
            n,
            x + Math.sin(angle) * radius,
            y + height * f,
            z + Math.cos(angle) * radius,
          );
          sizes.setXYZ(
            n++,
            (1.2 + f * 0.65) * heat,
            (1.6 + f * 1.8) * heat,
            angle,
          );
        }
      }
      const weight =
        (heat * (a.tree ? 3 : 1)) /
        (1 + 0.07 * ((player.x - a.x) ** 2 + (player.z - a.z) ** 2));
      power += weight;
      glow.position.x += a.x * weight;
      glow.position.z += a.z * weight;
      glow.position.y += (a.y + 0.64 + height * 0.19) * weight;
      for (let k = 0; k < 4; k++) {
        const age = (t * 0.31 + a.seed + k / 4) % 1;
        if (age * 3 > a.age) continue;
        const drift = age * age * wind.value * 5;
        clouds.setXYZ(
          m,
          a.x + air.x * drift,
          a.y + height * 0.83 + 0.49 + age * (3.5 + height * 0.36),
          a.z + air.y * drift,
        );
        looks.setXYZW(
          m,
          (0.4 + age * 1.3) * (a.tree ? 1.65 : 1),
          heat * Math.sin(age * Math.PI) * (a.tree ? 0.42 : 0.21),
          age + seed,
          k,
        );
        ages.setX(m++, age);
      }
    }
    glow.intensity = 0;
    root.visible = n > 0;
    if (!n) return;
    glow.position.divideScalar(power);
    glow.intensity = Math.min(48, 13 * power) * (1 + 0.09 * Math.sin(t * 12));
    uniforms.fireTime.value = t;
    uniforms.air.value = wind.value * 2.5;
    smoke.material.uniforms.lightLevel.value = 0.53;
    flames.geometry.instanceCount = n;
    smoke.geometry.instanceCount = m;
    smoke.visible = m > 0;
    for (const a of [centers, sizes, clouds, looks, ages]) a.needsUpdate = true;
  };
}
