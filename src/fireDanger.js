import * as T from "three";
import { waterLevel } from "./land.js";
import { rainStrength, windDirection } from "./weatherUniforms.js";
import { makeFlames } from "./campFlames.js";
import { line } from "./wildlifeAI.js";

// One snapshot per simulation frame, before wildlife chooses its actions.
export function collectFires(world, hearth) {
  const sources = (world.fireSources ??= []);
  let n = 0;
  function add(p, heat, radius, height) {
    if (heat < 0.06) return;
    const entry = (sources[n++] ??= {});
    Object.assign(entry, { x: p.x, y: p.y, z: p.z, heat, radius, height });
  }
  if (hearth) add(hearth, 1, 0.55, 0.85);
  for (const torch of world.droppedTorches || []) {
    if (torch.live && !torch.cold && torch.hit)
      add(
        torch.fire.position,
        T.MathUtils.smoothstep(torch.left, 0, 4),
        0.41,
        0.53,
      );
  }
  if (world.burningCells)
    for (const cell of world.burningCells.values()) {
      const heat = Math.min(1, cell.age * 2, cell.life * 0.7, 1 - cell.quench);
      add(
        cell,
        heat,
        cell.tree ? 1.12 : 0.84,
        cell.tree ? Math.max(1, Math.min(cell.age * 2.2, cell.tree[4])) : 0.91,
      );
    }
  sources.length = n;
  return sources;
}

const ranges = [12, 12, 9, 8, 10, 11, 10],
  speeds = [7, 6.8, 5.5, 4.8, 5.6, 6.8, 6];
export function fleeFire(world, a, dt) {
  const fires = world.fireSources;
  if (!fires?.length && !a.escapeTime) return null;
  a.escapeTime = Math.max(0, (a.escapeTime || 0) - dt);
  a.fireCheck = (a.fireCheck || 0) - dt;
  if (fires?.length && a.fireCheck <= 0) {
    a.fireCheck = 0.16;
    const radius = ranges[a.kind],
      near = [];
    let dx = 0,
      dz = 0,
      min = Infinity;
    for (const f of fires) {
      const x = a.x - f.x,
        z = a.z - f.z,
        d2 = x * x + z * z;
      if (d2 > radius * radius || Math.abs(a.y - f.y) > radius * 0.8) continue;
      near.push(f);
      const strength = ((1 - Math.sqrt(d2) / radius) * f.heat) / (0.18 + d2);
      dx += x * strength;
      dz += z * strength;
      min = Math.min(min, d2);
    }
    if (near.length) {
      const goal = dx || dz ? Math.atan2(dz, dx) : a.yaw;
      let best = -Infinity,
        exit = goal;
      for (const turn of [
        0,
        0.56,
        -0.56,
        1.12,
        -1.12,
        1.7,
        -1.7,
        2.4,
        -2.4,
        Math.PI,
      ]) {
        const angle = goal + turn,
          x = Math.cos(angle),
          z = Math.sin(angle);
        const ahead = { x: a.x + x * 3, z: a.z + z * 3 };
        let gap = 1000,
          close = 1000;
        for (const f of near) {
          gap = Math.min(gap, (ahead.x - f.x) ** 2 + (ahead.z - f.z) ** 2);
          close = Math.min(close, (a.x + x - f.x) ** 2 + (a.z + z - f.z) ** 2);
        }
        let score =
          Math.sqrt(gap) + 0.8 * Math.sqrt(close) + Math.cos(turn) * 0.65;
        if (close < Math.min(min, 1.6)) score -= 6;
        if (a.escapeTime) score += 0.55 * Math.cos(angle - a.escapeYaw);
        // Avoid running along the leading edge of a wind-driven fire.
        score -= 0.36 * (x * windDirection.value.x + z * windDirection.value.y);
        if (score <= best) continue;
        const toe = { x: a.x + x * 0.1, z: a.z + z * 0.1 };
        if (!line(world, a, toe)) continue;
        if (!line(world, a, ahead)) score -= 4;
        if (score > best) {
          best = score;
          exit = angle;
        }
      }
      if (a.stuck > 0 || !a.escapeTime || Math.cos(exit - a.escapeYaw) < 0.4) {
        a.route = [];
        a.planIn = 0;
      }
      a.escapeYaw = exit;
      a.escapeTime = a.young ? 1.75 : 1.15;
    }
  }
  if (!a.escapeTime) return null;
  a.prey = a.attack = null;
  a.feed = a.chase = a.load = a.snap = a.gape = a.rear = a.swipe = 0;
  a.action = "flee";
  return {
    goal: a.escapeYaw + (a.kind === 3 ? 0.27 * Math.sin(a.phase * 0.6) : 0),
    speed: speeds[a.kind] * (a.young ? 0.79 : 1),
  };
}

export function fireExposure() {
  let burning = 0,
    contact = 0,
    damage = 0,
    grace = 0;
  function reset() {
    burning = contact = damage = 0;
    grace = 6;
  }
  function update(p, state, dt, fires, aboard = false) {
    grace = Math.max(0, grace - dt);
    const wet = !aboard && (state.swim || waterLevel(p.x, p.z) - p.y >= 0.52);
    if (wet) {
      const quenched = burning > 0;
      burning = contact = damage = 0;
      return { loss: 0, burning: 0, heat: 0, quenched };
    }
    let heat = 0,
      touch = false;
    if (!grace && !aboard)
      for (const f of fires) {
        if (p.y > f.y + f.height + 0.16 || p.y + 1.65 < f.y) continue;
        const d = Math.hypot(p.x - f.x, p.z - f.z);
        heat = Math.max(
          heat,
          f.heat * T.MathUtils.smoothstep(f.radius + 0.86 - d, 0, 1.03),
        );
        if (d < f.radius + 0.06 && f.heat > 0.42) touch = true;
      }
    contact = touch ? contact + dt : Math.max(0, contact - 3 * dt);
    if (contact >= 0.32 && rainStrength.value < 0.2) burning = 6;
    burning = Math.max(0, burning - dt * (1 + rainStrength.value * 5));
    // Adjacent flame cells overlap. Use peak heat, not a sum over the grid.
    damage += dt * (heat * 13 + (burning ? 6 : 0));
    const loss = Math.floor(damage);
    damage -= loss;
    return { loss, burning, heat, quenched: false };
  }
  return { reset, update };
}

export function playerFire(scene, hero) {
  const exposure = fireExposure();
  let visual,
    clock = 0,
    hitDelay = 0;
  function update(p, state, dt, fires, aboard, combat, say) {
    const result = exposure.update(p, state, dt, fires, aboard);
    const { loss, burning, heat, quenched } = result;
    if (quenched) say("Fire out · Cooled in water");
    clock += dt;
    hitDelay = Math.max(0, hitDelay - dt);
    if (burning && !visual) {
      const group = new T.Group();
      scene.add(group);
      group.name = "Burning clothing";
      const light = new T.PointLight(0xff7024, 0, 4, 1.8);
      group.add(light);
      visual = { group, light, fx: makeFlames(group) };
    }
    if (visual) {
      visual.group.visible = !!burning;
      if (burning) {
        visual.group.position.copy(p);
        visual.group.position.y += 0.44;
        visual.group.scale
          .set(0.86, 0.91, 0.86)
          .multiplyScalar(Math.min(1, 0.45 + burning));
        visual.light.position.y = 0.57;
        visual.light.intensity = 3 + 0.45 * Math.sin(clock * 12);
        visual.fx.update(clock, true);
        visual.fx.flames.material.uniforms.level.value *= 0.56;
        visual.fx.flames.visible = visual.fx.sparks.visible = hero.root.visible;
      }
    }
    if (burning || heat > 0.05) combat.healIn = Math.max(combat.healIn, 7);
    if (loss) {
      combat.health = Math.max(0, combat.health - loss);
      if (!hitDelay) {
        combat.flash = Math.max(combat.flash, 0.22);
        hitDelay = 0.75;
      }
    }
    return burning
      ? "ON FIRE · Get into water!"
      : heat > 0.05
        ? "Too hot · Move away from the flames"
        : "";
  }
  function reset() {
    exposure.reset();
    if (visual) visual.group.visible = false;
  }
  return { update, reset };
}
