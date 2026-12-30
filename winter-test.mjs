import assert from "node:assert/strict";
import * as T from "three";
import { safety, mountainWeather } from "./src/mountainSafety.js";
import { snowCoat } from "./src/snowCoat.js";
import {lineX,sectionAt} from "./src/summitRoute.js";
const pitchZ=-985;assert(sectionAt(pitchZ).rope);
const p = new T.Vector3(lineX(pitchZ), 300, pitchZ),
  leader = new T.Group();
leader.position.set(lineX(pitchZ-2),304,pitchZ-2);
leader.userData.onIce = true;
const world = {
  leader,
  gust: 1,
  sample: (x, z) => ({ h: 300 - (z-pitchZ) * 2 }),
};
const rope = safety(world, p);
for (let i = 0; i < 700 && !world.haul; i++) rope.advance(0.05, 1, 2, 56, 1);
assert.ok(world.haul);
let low=pitchZ;
for (let i = 0; i < 140; i++) {
  rope.advance(0.05, 1, 2, 56, 1);
  low = Math.max(p.z, low);
}
assert.ok(low>pitchZ+1);
assert.equal(p.z,pitchZ);
assert.ok(!world.haul);
assert.ok(rope.advance(0.05, 0, 2, 56, 1, true));
for (let i = 0; i < 135; i++) rope.advance(0.05, 0, 2, 56, 1);
assert.ok(p.z<pitchZ);
assert.ok(!world.haul);
leader.visible = false;
assert.ok(!rope.advance(0.05, 1, 2, 56, 1, true));
const scene = new T.Scene(),
  root = new T.Group();
scene.add(root);
const arms = [-1, 1].map((sign) => {
  const bones = [new T.Bone(), new T.Bone(), new T.Bone()];
  root.add(bones[0]);
  bones[0].position.set(sign * 0.2, 1.45, 0);
  bones[0].add(bones[1]);
  bones[1].add(bones[2]);
  bones[1].position.y = -0.31;
  bones[2].position.y = -0.29;
  return bones;
});
const coat = snowCoat(scene, root, arms);
let brushed = false,
  wind = 0,
  min = 1;
for (let i = 0; i < 500; i++) {
  coat.undo();
  coat.update(0.05, 1, true);
  brushed ||= coat.brushing;
  const w = mountainWeather(p, i * 0.15, 0.8, true, 0.1, false);
  wind = Math.max(wind, w.wind);
  min = Math.min(min, w.wind);
}
assert.ok(brushed && coat.depth < 0.25);
assert.ok(wind > 0.7 && min < 0.2);
assert.equal(mountainWeather(p, 0, 1, true, 1, true).snow, 0);
console.log(
  "Slip, fall, belay recovery, guide proximity, gusts and snow clearing passed",
);
