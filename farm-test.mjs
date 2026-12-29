import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import { loadFarm } from "./src/farmRig.js";
import { farm } from "./src/farm.js";
import { height } from "./src/land.js";
import { valley } from "./src/valley.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
const native = fetch;
globalThis.fetch = async (url) =>
  String(url).startsWith("blob:")
    ? native(url)
    : new Response(fs.readFileSync("public" + url));
const bank = await loadFarm();
assert.equal(bank.length, 6);
const world = {
  scene: new T.Scene(),
  heightAt: height,
  landmarks: [],
  blocked(x, y, z, r, h) {
    return this.houseBlock?.(x,y,z,r,h)||this.landmarks.some(
      ([a, b, c, d, e]) =>
        y + h > b && y < b + e && (x - a) ** 2 + (z - c) ** 2 < (r + d) ** 2,
    );
  },
};
const farmyard = (world.farm = farm(world, bank));
const ui = {},
  tick = valley(world, ui, {}),
  p = new T.Vector3(0, 34, 0);
const seen = farmyard.herd.map(() => new Set());
function run(frames, hour, weather) {
  for (let i = 0; i < frames; i++) {
    tick(0.05, p, { stage: 0, step: "bag" }, {}, weather, hour);
    farmyard.herd.forEach((a, j) => seen[j].add(a.action));
  }
}
run(3100, 12, 0.22);
console.log(
  farmyard.stations.map((a) => a.visits),
  seen.map((s) => [...s].join(" ")),
);
run(600, 21, 0.95);
console.log(
  farmyard.herd.map((a) => [
    a.name,
    a.action,
    a.p.x.toFixed(1),
    a.p.z.toFixed(1),
  ]),
);
assert(seen.every((a) => a.has("feed") && a.has("walk")));
assert(farmyard.stations.every((a) => a.visits > 0));
assert(farmyard.herd.every((a) => a.action === "rest"));

assert(farmyard.herd.every(a=>a.sleeping && a.mesh.userData.settled>.95),"Herd settles for the night");
run(350, 8, 0.18);
assert(farmyard.herd.every(a=>!a.sleeping && !a.mesh.userData.settled),"Herd stands up at dawn");
assert(farmyard.herd.every((a) => a.action !== "rest"));
run(600, 12, 0.97);
assert(
  farmyard.herd.every((a) => a.action === "rest"),
  "Rain shelter",
);
for (const a of farmyard.herd) {
  a.mesh.updateMatrixWorld(true);
  a.mesh.computeBoundingBox();
  assert(Number.isFinite(a.mesh.boundingBox.max.y));
  assert(a.mesh.skeleton.bones.length >= 8);
}
assert(farmyard.herd.every(a=>!a.sleeping),"Taking shelter from rain is not sleep");
console.log("Feed rounds, movement, morning release and rain shelter passed.");
