import { waterLevel } from "./land.js";
import { impact } from "./animalImpact.js";
import { MathUtils as M } from "three";
import {wantsHunt,familyAction,familyMeal} from "./ecosystem.js";
export const species = [
  "Stag",
  "Deer",
  "Red fox",
  "Rabbit",
  "Wild boar",
  "Gray wolf",
  "Brown bear",
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const offset = (a, t, d) => ({
  x: a.x + Math.cos(t) * d,
  z: a.z + Math.sin(t) * d,
});
function open(world, a, x, z, extra = 0) {
  if(world.wildlifeAllowed?.(x,z,extra)===false)return false;
  const { h, slope } = world.sample(x, z);
  return (
    h > waterLevel(x, z) + (a.wading ? -Math.max(.32,.31*a.scale+.23) : .15) &&
    h < 307 &&
    slope < 0.78 &&
    !world.blocked(
      x,
      h + 0.06,
      z,
      0.43 * a.scale + 0.045 + extra,
      1.48 * a.scale,
    )
  );
}
export function line(world, a, b, sight = false, margin = 0) {
  const count = Math.ceil(dist(a, b) / (sight ? 0.38 : 0.31));
  for (let i = 1; i <= count; i++) {
    const x = M.lerp(a.x, b.x, i / count),
      z = M.lerp(a.z, b.z, i / count);
    if (sight) {
      const y = M.lerp(a.y + 0.94 * a.scale, b.y + 0.74 * b.scale, i / count);
      if (world.sample(x, z).h > y || world.blocked(x, y, z, 0.04, 0.08))
        return false;
    } else if (!open(world, a, x, z, margin)) return false;
  }
  return true;
}
// Search only when straight travel is blocked. Keep the route across frames,
// so a turn around a trunk isn't immediately undone by the pursuit heading.
function detour(world, a, goal) {
  const grid = 0.55,
    end = offset(a, goal, 4.4),
    queue = [],
    visited = new Map();
  let best;
  function push(i, j, parent, cost) {
    const id = i * 100 + j;
    if (visited.has(id) && visited.get(id) <= cost) return;
    const x = a.x + i * grid,
      z = a.z + j * grid;
    if (
      parent &&
      (!open(world, a, x, z, 0.06) ||
        !open(world, a, (parent.x + x) / 2, (parent.z + z) / 2, 0.04))
    )
      return;
    visited.set(id, cost);
    const h = Math.hypot(end.x - x, end.z - z);
    queue.push({ x, z, i, j, parent, cost, h, score: h * 1.35 + cost });
  }
  push(0, 0, null, 0);
  for (let k = 0; k < 74 && queue.length; k++) {
    queue.sort((a, b) => b.score - a.score);
    const n = queue.pop();
    if (!best || n.h < best.h) best = n;
    if (n.h < 0.41) break;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        if (i || j) push(n.i + i, n.j + j, n, n.cost + grid * Math.hypot(i, j));
  }
  const path = [];
  while (best?.parent) {
    path.unshift(best);
    best = best.parent;
  }
  return path;
}
export function steer(world, a, others, goal, speed, dt) {
  if (!dt) return;
  a.planIn = (a.planIn || 0) - dt;
  const fast = speed > 2;
  if (speed > 0) {
    if (a.route?.length && Math.abs(wrap(goal - a.course)) > 1.45) {
      a.route = [];
      a.planIn = 0;
    }
    if (a.planIn <= 0 && !a.route?.length) {
      a.planIn = 0.23;
      a.course = goal;
      if (!line(world, a, offset(a, goal, a.wading ? .28 : Math.max(1.25, speed * 0.42)))) {
        a.route = detour(world, a, goal);
        if (!a.route.length) {
          for (const turn of [1, -1, 1.65, -1.65, 2.25, -2.25, Math.PI]) {
            const exit = offset(a, goal + turn, 1.1);
            if (line(world, a, exit)) {
              a.route = [exit];
              break;
            }
          }
        }
      }
    }
    const path = a.route;
    if (path?.length) {
      while (path.length && dist(a, path[0]) < 0.16) path.shift();
      if (path.length > 1 && line(world, a, path[1], false, 0.1)) path.shift();
      if (path.length) goal = angle(a, path[0]);
    }
    for (const b of others) {
      if (b === a || !b.hp || a.prey === b || b.prey === a) continue;
      const radius = (a.scale + b.scale) * 0.74;
      if (dist(a, b) < radius) {
        const diff = wrap(angle(a, b) - goal);
        if (Math.abs(diff) < 1.45)
          goal += (diff > 0 ? -1 : 1) * (1.55 - Math.abs(diff));
      }
    }
    const limit = dt * (fast ? 6.6 : a.kind === 3 ? 5 : 2.55);
    a.yaw += M.clamp(wrap(goal - a.yaw), -limit, limit);
  }
  const turn =
    a.route?.length && Math.abs(wrap(goal - a.yaw)) > 0.33
      ? 0
      : Math.max(0, Math.cos(wrap(goal - a.yaw)));
  a.speed = M.damp(a.speed, speed, fast ? 7 : 9, dt);
  const step = Math.min(
    dt * a.speed * (speed ? turn : 1),
    a.route?.length ? dist(a, a.route[0]) : Infinity,
  );
  a.moved = 0;
  if (step < 0.0001) return;
  const next = offset(a, a.yaw, step);
  if (open(world, a, next.x, next.z) && line(world, a, next)) {
    a.x = next.x;
    a.z = next.z;
    a.moved = step;
    a.phase += (step * (fast ? 2.25 : 5.6)) / Math.sqrt(a.scale);
    a.stuck = 0;
  } else {
    a.stuck = (a.stuck || 0) + dt;
    a.planIn = 0;
    if (a.stuck > 0.28) {
      a.route = [];
      a.turn = a.yaw + Math.PI * 0.82;
      a.stuck = 0;
    }
  }
}
function closest(a, animals, kind, range, world) {
  let choice;
  for (const b of animals) {
    if (b.kind !== kind || !b.hp || !b.rig.visible) continue;
    const d = dist(a, b);
    if (d < range && line(world, a, b, true)) {
      choice = b;
      range = d;
    }
  }
  return choice;
}
export function decide(a, herd, all, p, alert, day, dt, world) {
  const fox = a.kind === 2,
    rabbit = a.kind === 3,
    boar = a.kind === 4,
    r = a.random;
  a.timer -= dt;
  a.alarm = Math.max(0, a.alarm - dt);
  a.scan -= dt;
  a.rest = Math.max(0, a.rest - dt);
  if (alert) a.alarm = Math.max(a.alarm, 2.85);
  if (a.timer <= 0) {
    a.mode =
      r() < (fox ? 0.61 : boar ? 0.39 : 0.32)
        ? "walk"
        : r() < (boar ? 0.92 : 0.65)
          ? "graze"
          : "watch";
    a.timer = (rabbit ? 0.65 : 1.65) + r() * (rabbit ? 2 : 4.5);
    a.turn = a.yaw + (r() - 0.5) * 3.7;
  }
  if (a.scan <= 0) {
    a.scan = 0.14 + 0.12 * r();
    const wolf = closest(a, all, 5, 9, world);
    if (wolf) {
      a.panic = 2.8;
      a.danger = { x: wolf.x, z: wolf.z };
    }
    if (rabbit) {
      const risk = closest(a, all, 2, 7, world);
      if (risk && dist(a, risk) < (risk.action === "stalk" ? 2.65 : 6.5)) {
        a.danger = { x: risk.x, z: risk.z };
        a.panic = 1.6;
      }
    }
    if (fox && !a.young && wantsHunt(a,herd) && !a.rest && !a.alarm) {
      if (!a.prey) a.prey = closest(a, all, 3, day < 0.35 ? 22 : 17, world);
      if (a.prey?.hp && line(world, a, a.prey, true)) {
        a.trail = { x: a.prey.x, z: a.prey.z };
        a.memory = 2.1;
      }
    }
  }
  if(fox&&herd.family&&!wantsHunt(a,herd))a.prey=null;
  a.panic = Math.max(0, (a.panic || 0) - dt);
  const home = Math.hypot(a.x - a.hx, a.z - a.hz);
  let goal = a.turn,
    speed = a.mode === "walk" ? (fox ? 0.92 : rabbit ? 0.82 : 0.64) : 0;
  a.action = a.mode;
  if (a.alarm || a.panic) {
    const threat =
      a.panic && (!a.alarm || dist(a, a.danger) < dist(a, p)) ? a.danger : p;
    a.prey = null;
    a.feed = 0;
    a.chase = 0;
    a.action = "flee";
    goal = angle(threat, a) + (rabbit ? 0.55 * Math.sin(a.phase * 0.52) : 0);
    speed = fox ? 5.3 : rabbit ? 4.75 : boar ? 5.6 : 6.7;
  } else if (herd.family && (!a.prey||a.young)) {
    const intent=familyAction(a,herd,day,dt);
    if(intent){a.action=intent.action;return {goal:intent.goal,speed:intent.speed};}
    if(home>(rabbit?10:15)){goal=Math.atan2(a.hz-a.z,a.hx-a.x);speed=1.15;a.action="return";}
    else if(!rabbit&&herd[0].hp&&a!==herd[0]&&dist(a,herd[0])>7){goal=angle(a,herd[0]);speed=1.25;a.action="follow";}
    return {goal,speed};
  } else if (fox && a.feed > 0) {
    a.feed -= dt;
    a.action = "feed";
    speed = 0;
  } else if (fox && a.prey) {
    a.memory -= dt;
    const prey = a.prey,
      d = dist(a, prey);
    a.chase += dt;
    if (
      !prey.hp ||
      !all.includes(prey) ||
      a.memory <= 0 ||
      a.chase > 11 ||
      home > 27
    ) {
      a.prey = null;
      a.rest = 4 + r() * 5;
      a.chase = 0;
    } else {
      const visible = a.memory > 1.8;
      const rush = d < 3.3 || prey.panic || a.chase > 5;
      a.action = !visible
        ? "track"
        : d < 1.55
          ? "pounce"
          : rush
            ? "chase"
            : "stalk";
      goal = angle(
        a,
        visible
          ? offset(prey, prey.yaw, Math.min(d * 0.25, prey.speed * 0.13))
          : a.trail,
      );
      speed = !visible ? 2.1 : rush ? 6.15 : 1.32;
      if (
        d < 0.69 &&
        Math.abs(wrap(angle(a, prey) - a.yaw)) < 0.88 &&
        line(world, a, prey, true)
      ) {
        impact(prey, 1, { x: Math.cos(a.yaw), z: Math.sin(a.yaw) });
        if(!familyMeal(herd,a,prey)){prey.harvested=true;prey.consumed=6;}
        a.feed = 4.8;
        a.rest = 34 + r() * 22;
        a.prey = null;
        a.chase = 0;
        a.action = "feed";
        speed = 0;
      }
    }
  } else if (home > (rabbit ? 10 : 15)) {
    goal = Math.atan2(a.hz - a.z, a.hx - a.x);
    speed = 1.15;
    a.action = "return";
  } else if (!rabbit && herd[0].hp && a !== herd[0] && dist(a, herd[0]) > 7) {
    goal = angle(a, herd[0]);
    speed = 1.25;
    a.action = "follow";
  }
  return { goal, speed };
}
