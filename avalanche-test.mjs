import assert from "node:assert/strict";
import * as T from "three";
import { avalanche } from "./src/avalanche.js";
for (const guided of [false, true])
  for (const dodge of [false, true]) {
    const keys = new Set(),
      leader = new T.Group(),
      p = new T.Vector3(0, 300, -960);
    leader.position.set(0, 304, -962);
    leader.userData.onIce = guided;
    const world = {
      scene: new T.Scene(),
      sample: (x, z) => ({ h: 300 - (z + 960) * 2 }),
      snowRate: 0.52,
      gust: 0.8,
      leader,
    };
    const slide = avalanche(world, p, keys);
    for (let i = 0; i < 2400; i++) assert.equal(slide.advance(0.05, 2), false);
    world.snowRate = 0.96;
    let started = false,
      dug = false,
      depth = 0;
    for (let i = 0; i < 1000; i++) {
      slide.advance(0.05, 2);
      if (!world.slide) {
        if (started) break;
        continue;
      }
      const e = world.slide;
      started = true;
      if (dodge) keys.add(e.side > 0 ? "KeyD" : "KeyA");
      assert.equal(e.guided, guided);
      depth = Math.max(depth, e.cover);
      if (e.message.includes("Digging you")) dug = true;
    }
    assert.ok(started && !world.slide);
    assert.equal(dug, guided && !dodge);
    assert.equal(depth, dodge ? 0 : 1);
    assert.equal(p.x, 0);
    for (let i = 0; i < 300; i++) assert.equal(slide.advance(0.05, 2), false);
  }
console.log(
  "Avalanche thresholds, shelter, burial, guided and solo recovery, cooldown passed",
);
