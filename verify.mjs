import assert from "node:assert/strict";
import { height, tile } from "./src/land.js";
import fs from "node:fs";
for (const [name, key, count] of [
  ["rig", "bones", 25],
  ["rig", "parts", 11],
  ["motion", "clips", 22],
]) {
  const data = fs.readFileSync("public/" + name + ".bin");
  const header = JSON.parse(data.subarray(4, 4 + data.readUInt32LE()));
  assert.equal(header[key].length, count);
}
for (let x = -5100; x <= 5100; x += 50)
  for (let z = -5100; z <= 5100; z += 50) assert(Number.isFinite(height(x, z)));
assert(height(0, 0) > 25 && height(0, -300) < -10);
globalThis.self = {};
let last;
globalThis.postMessage = (data) => (last = data);
await import("./src/terrain.worker.js");
function generate(i, j, l) {
  self.onmessage({ data: { id: i + "," + j, i, j, l } });
  assert(last.pos.every(Number.isFinite));
  assert(last.norm.every(Number.isFinite));
  assert(last.layers.every(Number.isFinite));
  assert(last.indices.every((k) => k < last.pos.length / 3));
  return last;
}
for (let l = 0; l < 5; l++) {
  let n = 128 >> l,
    a = generate(-1, -1, l),
    b = generate(0, -1, l);
  assert.deepEqual(a, generate(-1, -1, l));
  for (let k = 0; k <= n; k++) {
    let p = (k * (n + 1) + n) * 3,
      q = k * (n + 1) * 3;
    assert(Math.abs(a.pos[p + 1] - b.pos[q + 1]) < 0.0001);
    assert.equal(a.pos[p], 0);
    assert.equal(a.pos[p + 2], (k * tile) / n - tile);
  }
}
console.log(
  "Verified 11 parts, 25 bones, 22 clips, 42,025 elevation samples, repeatability, indices and shared edges at five LODs.",
);
