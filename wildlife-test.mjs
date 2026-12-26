import { coordinate, hunt } from "./src/hunt.js";
import assert from "node:assert/strict";
import { decide, steer } from "./src/wildlifeAI.js";
import { createImpactRig } from "./src/animalImpact.js";
import { Matrix4, Euler } from "three";
const world = { sample: () => ({ h: 20, slope: 0 }), blocked: () => false };
function animal(kind, x, z) {
  const rig = createImpactRig();
  rig.visible = true;
  rig.parts = [
    {
      matrix: new Matrix4().makeTranslation(x, 20.4, z),
      rotation: new Euler(),
      length: 1,
    },
  ];
  return {
    kind,
    x,
    z,
    hx: x,
    hz: z,
    scale: [1, 0.85, 0.51, 0.31, 0.94][kind],
    y: 20,
    phase: 0,
    turn: 0,
    yaw: 0,
    speed: 0,
    rig,
    hp: 1,
    alarm: 0,
    timer: 10,
    random: () => 0.45,
    mode: "watch",
    rest: 0,
    chase: 0,
    scan: 0,
  };
}
const trees = [
  [2, 0, 0.48],
  [2, 1, 0.43],
  [2, -1, 0.43],
  [5, 1.52, 0.62],
  [6, -1.6, 0.75],
  [9, 0, 0.53],
];
for (const fps of [17, 60]) {
  for (const kind of [0, 2, 3, 4]) {
    const a = animal(kind, 0, 0);
    world.blocked = (x, y, z, r) =>
      trees.some(([u, v, w]) => Math.hypot(u - x, v - z) < w + r);
    for (let i = 0; i < fps * 9 && a.x < 12; i++) {
      steer(
        world,
        a,
        [a],
        Math.atan2(-a.z, 13 - a.x),
        kind === 0 ? 6.7 : 4.8,
        1 / fps,
      );
      assert.ok(!world.blocked(a.x, 20, a.z, 0.43 * a.scale + 0.044));
    }
    assert.ok(a.x >= 12, "stuck " + kind + " " + a.x + " " + a.z);
  }
}
const fox = animal(2, 0, 0),
  rabbit = animal(3, 7, 0),
  player = { x: -40, z: 0 };
const all = [fox, rabbit],
  states = new Set();
function tick() {
  for (const a of all)
    if (a.hp) {
      const { goal, speed } = decide(
        a,
        [a],
        all,
        player,
        false,
        1,
        0.03,
        world,
      );
      states.add(a.action);
      steer(world, a, all, goal, speed, 0.03);
    }
}
world.blocked = (x, y, z, r) => Math.hypot(x - 3, z) < 0.8 + r;
tick();
assert.equal(fox.prey, undefined);
world.blocked = () => false;
for (let i = 0; i < 40; i++) tick();
assert.equal(fox.action, "stalk");
world.blocked = (x, y, z, r) => Math.hypot(x - 4, z) < 0.45 + r;
for (let i = 0; i < 11; i++) tick();
assert.equal(fox.action, "track");
world.blocked = () => false;
for (let i = 0; i < 330; i++) tick();

assert.equal(rabbit.hp, 0);
for (const state of ["stalk", "track", "chase", "pounce", "feed", "flee"])
  assert.ok(states.has(state), state);
assert.ok(fox.rest > 0);
console.log(
  "Verified tree avoidance, cover, stalking, evasive hops, chase, pounce, feeding and rest.",
);

function encounter(kind, n, x) {
  const pack = Array.from({ length: n }, (_, i) => ({
    ...animal(kind, -i, i === 1 ? -2 : i === 2 ? 2 : 0),
    scale: kind === 5 ? 0.9 : 1.36,
    hp: 3,
  }));
  const hits = [],
    roles = new Set(),
    attackers = new Set();
  const target = {
    x,
    z: 0,
    y: 20,
    scale: 1,
    hp: 1,
    strike: (damage) => hits.push(damage),
  };
  const prey = [];
  function run(frames) {
    for (let i = 0; i < frames; i++) {
      const all = pack.concat(prey);
      coordinate(pack, all, target, world, 0.03, 1);
      for (const a of pack) {
        const { goal, speed } = hunt(a, pack, target, world, 0.03);
        roles.add(a.action);
        if (a.action === "bite") attackers.add(a);
        steer(world, a, all, goal, speed, 0.03);
      }
    }
  }
  return { run, hits, roles, target, pack, attackers, prey };
}
const wolves = encounter(5, 3, 10);
wolves.run(325);
assert.ok(wolves.roles.has("flank") && wolves.roles.has("bite"));
assert.ok(wolves.attackers.size >= 2);
assert.ok(wolves.hits.length >= 2 && wolves.hits.every((x) => x === 19));
const bear = encounter(6, 1, 8);
bear.run(80);
assert.ok(bear.roles.has("warn") && !bear.hits.length);
bear.target.x = 4;
bear.run(125);
assert.ok(bear.roles.has("swipe") && bear.hits.includes(36));
const dodge = encounter(5, 1, 1.2);
dodge.run(31);
assert.ok(dodge.pack[0].attack);
dodge.target.z = 5;
dodge.run(16);
assert.equal(dodge.hits.length, 0);
const cover = encounter(6, 1, 1.9);
cover.run(53);
assert.ok(cover.pack[0].attack);
world.blocked = (x) => x > 0.72 && x < 1.3;
cover.run(50);
assert.equal(cover.hits.length, 0);
world.blocked = () => false;
const deerHunt = encounter(5, 3, 48);
deerHunt.prey.push({ ...animal(1, 9, 0), hp: 2 });
deerHunt.run(300);
assert.equal(deerHunt.prey[0].hp, 0);
assert.ok(deerHunt.roles.has("feed"));
console.log(
  "Verified coordinated wolf attacks, hunting, bear warnings, damage, cover and dodging.",
);
