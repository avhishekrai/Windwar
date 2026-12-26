import assert from "node:assert/strict";
import { collectFires, fleeFire, fireExposure } from "./src/fireDanger.js";
import { steer } from "./src/wildlifeAI.js";
const world = {
  sample: () => ({ h: 5, slope: 0 }),
  blocked: (x, y, z) => x > 3.3 && x < 5 && Math.abs(z) < 0.9,
};
const fires = collectFires(world, { x: 0, y: 5, z: 0 });
for (let kind = 0; kind < 7; kind++) {
  const a = {
    kind,
    x: 2,
    y: 5,
    z: 0,
    scale: 1,
    yaw: Math.PI,
    phase: 0,
    speed: 0,
    hp: 1,
    prey: {},
    attack: { t: 0.41 },
    swipe: 1,
  };
  for (let i = 0; i < 180; i++) {
    const intent = fleeFire(world, a, 1 / 60);
    if (!intent) break;
    assert.equal(a.action, "flee");
    assert(!a.attack && !a.prey && !a.swipe);
    steer(world, a, [a], intent.goal, intent.speed, 1 / 60);
    assert(!world.blocked(a.x, a.y, a.z));
  }
  assert(Math.hypot(a.x, a.z) > 8, "failed escape " + kind);
}
const exp = fireExposure(),
  state = {},
  p = { x: 1, y: 5, z: 0 };
let hit = exp.update(p, state, 0.5, fires);
assert(hit.loss > 0 && !hit.burning);
p.x = 0.2;
hit = exp.update(p, state, 0.5, fires);
assert(hit.burning > 0);
p.x = 4;
assert(exp.update(p, state, 1, fires).loss > 0);
p.y = -0.6;
hit = exp.update(p, state, 0.05, fires);
assert(hit.quenched && !hit.burning && !hit.loss);
p.y = 5;
assert.equal(exp.update(p, state, 1, fires).loss, 0);
p.x = 0;
exp.update(p, state, 1, fires);
assert(exp.update(p, { swim: true }, 0.1, fires).quenched);
exp.reset();
assert.equal(exp.update(p, state, 1, fires).loss, 0);
console.log(
  "All seven land animals escaped around an obstacle. Heat, ignition, ongoing burns, water, swimming and respawn passed.",
);
