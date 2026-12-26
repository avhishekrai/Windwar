import { swipeSeconds, contactPhase } from "./bear.js";
import { impact } from "./animalImpact.js";
import { line } from "./wildlifeAI.js";
import { MathUtils as M } from "three";
import {acceptablePrey,wantsHunt,familyMeal,familyAction} from "./ecosystem.js";
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const ease = M.smoothstep;
// One shared sighting per pack. Hunters can continue to the last known spot
// but must see the target again before striking.
export function coordinate(group, animals, player, world, dt, day) {
  const pack = group.filter((a) => a.hp && !a.young && (!a.visitor||a.provoked>0) && dist(a, player) < 65);
  if (!pack.length || !dt) return;
  const bear = pack[0].kind === 6;
  const h = (group.hunt ??= {
    scan: 0,
    rest: 0,
    feed: 0,
    delay: 0,
    turn: 0,
    age: 0,
  });
  for (const k of ["scan", "rest", "feed", "delay"])
    h[k] = Math.max(0, h[k] - dt);
  h.age += dt;
  if (
    h.target &&
    (!h.target.hp ||
      (h.target !== player && !animals.includes(h.target)) ||
      (h.target !== player && group.family && !pack.some(a=>wantsHunt(a,group))) ||
      h.age > 18 ||
      pack.every((a) => Math.hypot(a.x - a.hx, a.z - a.hz) > 39))
  ) {
    h.target = null;
    h.rest = 6;
    h.feed = 0;
    h.scan = 0;
  }
  if (h.scan <= 0) {
    h.scan = 0.17;
    const angry = pack.some((a) => a.provoked > 0);
    const sees = (b, r) =>
      pack.some((a) => dist(a, b) < r && line(world, a, b, true));
    let target = h.target;
    const defending=group.family&&(group.some(a=>a.hp&&a.young)&&dist(group.family.den,player)<5.2);
    const directThreat=!group.family||angry||defending||pack.some(a=>dist(a,player)<(bear?6.5:2.8));
    const notice = angry
      ? 31
      : bear
        ? 10
        : player.quiet
          ? 7
          : player.fast
            ? 19
            : day < 0.35
              ? 17
              : 14;
    if (
      player.hp && directThreat &&
      sees(player, notice) &&
      (!h.rest || angry || sees(player, 5)) &&
      (!target || angry || sees(player, 8))
    )
      target = player;
    if (!target && (!bear||group.family) && !h.rest && pack.some(a=>wantsHunt(a,group))) {
      let range = 22;
      for (const b of animals) {
        if (!acceptablePrey(pack[0], b, pack.length)) continue;
        const score = dist(pack[0], b) + (b.kind === 3 ? 6 : 0);
        if (score < range && sees(b, 22)) {
          target = b;
          range = score;
        }
      }
    }
    if (target !== h.target) {
      h.age = 0;
      h.target = target;
      h.feed = 0;
      h.delay = angry ? 0.24 : bear ? 1.45 : 0.77;
      h.turn = 0;
      h.base = angle(pack[0], target);
    }
    if (target && sees(target, 34)) {
      h.last = { x: target.x, z: target.z };
      h.seen = h.age;
      h.visible = true;
    } else if (target) {
      h.visible = false;
      if (h.age - h.seen > 2.8) {
        h.target = null;
        h.rest = 3;
      }
    }
  }
  pack.forEach((a, i) => {
    a.slot = i;
    a.count = pack.length;
    a.provoked = Math.max(0, (a.provoked || 0) - dt);
    a.prey = h.target;
    if (!h.target || a.attack?.target !== h.target || a.rig.age < 0.24)
      a.attack = null;
  });
}
export function hunt(a, group, player, world, dt, day=1) {
  const h = group.hunt,
    bear = a.kind === 6,
    b = h?.target;
  a.load = a.snap = a.gape = a.swipe = a.rear = 0;
  const act = (action, goal, speed) => {
    a.action = action;
    return { goal, speed };
  };
  if(a.young){
    a.attack=null;a.prey=null;const intent=familyAction(a,group,day,dt);
    return intent?act(intent.action,intent.goal,intent.speed):act("den",a.yaw,0);
  }
  if(a.visitor&&!a.provoked){a.prey=null;a.attack=null;const intent=familyAction(a,group,day,dt);if(intent)return act(intent.action,intent.goal,intent.speed);if(Math.hypot(a.x-a.hx,a.z-a.hz)>5)return act('return',angle(a,{x:a.hx,z:a.hz}),.95);return act('forage',a.yaw,0);}
  if (!h || !b) {
    a.attack = null;
    a.prey = null;
    a.timer -= dt;
    if (a.timer <= 0) {
      a.timer = 2 + a.random() * 4;
      a.turn = a.yaw + (a.random() - 0.5) * 3;
      a.mode = a.random() < 0.55 ? "walk" : "graze";
      if (bear && a.mode === "graze") {
        a.mode = a.random() < 0.68 ? "graze" : "watch";
        a.timer = 7.5;
      }
    }
    const intent=familyAction(a,group,day,dt);
    if(intent)return act(intent.action,intent.goal,intent.speed);
    if (h?.feed) return act("feed", a.yaw, 0);
    if (Math.hypot(a.x - a.hx, a.z - a.hz) > 10)
      return act("return", Math.atan2(a.hz - a.z, a.hx - a.x), 1.9);
    if (!bear && a.slot && group[0].hp && dist(a, group[0]) > 5)
      return act("follow", angle(a, group[0]), 1.85);
    return act(a.mode, a.turn, a.mode === "walk" ? (bear ? 0.81 : 1.27) : 0);
  }
  const mark = h.visible ? b : h.last,
    d = dist(a, mark),
    goal = angle(a, mark),
    diff = Math.abs(wrap(goal - a.yaw));
  const pivot = diff > 0.2 ? 0.03 : 0;
  if (!h.visible && !a.attack)
    return act("track", goal, d > 0.7 ? 2.35 : pivot);
  if (b === player)
    player.threat = bear
      ? "Bear nearby · Back away"
      : "Wolf pack · Keep moving";
  const reach = bear ? 2.12 : 1.46;
  if (a.attack) {
    const attack = a.attack;
    attack.t += dt / (bear ? swipeSeconds : 0.84);
    const t = attack.t;
    a.load = ease(t, 0, 0.29) * (1 - ease(t, 0.29, 0.5));
    a.snap = ease(t, 0.28, 0.55) * (1 - ease(t, 0.56, 0.94));
    a.gape = ease(t, 0.06, 0.39) * (1 - ease(t, 0.47, 0.61));
    if (bear) {
      a.rear = ease(t, 0, 0.33) * (1 - ease(t, 0.41, 0.73));
      a.swipe = ease(t, 0.17, 0.42) * (1 - ease(t, 0.49, 0.72));
    }
    if (!attack.resolved && t >= (bear ? contactPhase : 0.54)) {
      attack.resolved = true;
      if (
        b.hp &&
        dist(a, b) < reach &&
        Math.abs(wrap(angle(a, b) - a.yaw)) < 0.88 &&
        Math.abs(a.y - b.y) < 1.32 &&
        line(world, a, b, true)
      ) {
        if (b === player)
          player.strike(bear ? 36 : 19, bear ? "Bear" : "Wolf", a.yaw);
        else {
          impact(b, 1, { x: Math.cos(a.yaw), z: Math.sin(a.yaw) });
          b.danger = { x: a.x, z: a.z };
          b.panic = 3.2;
          if (!b.hp) {
            if(!familyMeal(group,a,b)){b.consumed = 8;b.harvested = true;}
            h.target = null;
            h.feed = 6.5;
            h.rest = group.family?18:26;
          }
        }
      }
    }
    if (t >= 1) a.attack = null;
    return act(
      bear ? "swipe" : "bite",
      attack.yaw,
      !bear && t > 0.31 && t < 0.54 && d > reach * 0.66 ? 3.6 : 0,
    );
  }
  if (bear && b === player && d > 6.7 && !a.provoked) {
    a.rear = 0.28 + 0.15 * Math.sin(h.age * 3);
    return act("warn", goal, pivot);
  }
  const turn = h.turn % a.count === a.slot;
  if (!turn && d < 8) {
    const side = a.slot % 2 ? 1 : -1;
    const dir =
      h.base +
      side * (1.3 + 0.33 * Math.sin(h.age * 1.6)) +
      (h.turn % a.count === 0 ? 0 : 0.53);
    const flank = {
      x: b.x + Math.cos(dir) * 2.65,
      z: b.z + Math.sin(dir) * 2.65,
    };
    return act(
      "flank",
      dist(a, flank) > 0.52 ? angle(a, flank) : goal,
      dist(a, flank) > 0.52 ? 4.75 : pivot,
    );
  }
  if (h.delay > 0 && d < reach + 0.8) {
    if (bear) a.rear = 0.32;
    return act("warn", goal, pivot);
  }
  if (
    turn &&
    h.delay <= 0 &&
    d < reach + 0.31 &&
    diff < 0.56 &&
    a.rig.age > (bear ? 1.12 : 0.35)
  ) {
    a.attack = { target: b, t: 0, yaw: a.yaw };
    h.delay = bear ? swipeSeconds + 0.56 : 1.34;
    h.turn++;
    return act("windup", goal, 0);
  }
  // A blocked pack member yields its attack to a closer packmate.
  if (
    turn &&
    h.delay <= 0 &&
    d > reach + 0.3 &&
    group.some((c) => c.hp && dist(c, b) < reach)
  ) {
    h.turn++;
    h.delay = 0.22;
  }
  if (!turn && d >= 8) {
    const side = a.slot % 2 ? 1 : -1;
    return act("flank", goal + side * 0.32, 6.75);
  }
  const stalk = !bear && d > 9 && h.age < 2.35;
  return act(
    stalk ? "stalk" : "chase",
    goal,
    d < reach * 0.7 ? pivot : stalk ? 1.5 : bear ? 5.95 : 7.35,
  );
}
