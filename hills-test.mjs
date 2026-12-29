import assert from "node:assert/strict";
import { height, waterLevel } from "./src/land.js";
import { alpineSites, gokyoHeight } from "./src/himalaya.js";
import { mapMarkers } from "./src/trailMap.js";
for (const [x, z] of [
  [655, -155],
  [-745, -600],
])
  assert(height(x, z) < waterLevel(x, z) - 5);
assert(height(50, -1325) > 615);
// The full GLB, including regions beyond the former local patch, drives collision.
for (const x of [-5100, -4100, -2550, 0, 3200, 5100])
  for (const z of [-5100, -3510, 2700, 5100]) {
    assert(Math.abs(height(x, z) - gokyoHeight(x, z)) < 5);
  }
for (let x = 0; x < 655; x += 3)
  for (const side of [-5, 0, 5]) {
    assert(
      height(x, -265 + 12 * Math.sin(x * 0.028) + side) < -2,
      "East passage blocked at " + x,
    );
  }
assert(height(-510, 480) > 0, "Dry shelter site");

assert.equal(mapMarkers({}, alpineSites).length, 2);
// Search for a route from the northern city outskirts, staying below the movement slope cap.
const w = 301,
  h = 211,
  N = w * h,
  heights = new Float32Array(N),
  open = new Uint8Array(N);
for (let k = 0; k < N; k++)
  heights[k] = height(((k % w) - 150) * 5, -700 - Math.floor(k / w) * 5);
for (let k = w; k < N - w; k++)
  open[k] =
    k % w !== 0 &&
    k % w !== w - 1 &&
    heights[k] > 0 &&
    Math.hypot(
      Math.max(
        Math.abs(heights[k + 1] - heights[k]),
        Math.abs(heights[k - 1] - heights[k]),
      ),
      Math.max(
        Math.abs(heights[k + w] - heights[k]),
        Math.abs(heights[k - w] - heights[k]),
      ),
    ) < 5.65;
const queue = [];
for (let x = 90; x < 210; x++) if (open[w + x]) queue.push(w + x);
let top = 0;
for (let i = 0; i < queue.length; i++) {
  const k = queue[i];
  top = Math.max(top, heights[k]);
  for (const n of [k + 1, k - 1, k + w, k - w])
    if (open[n]) {
      open[n] = 0;
      queue.push(n);
    }
}
console.log("Highest connected terrain sample", top);
assert(top > 610);
console.log(
  "Gokyo lake depths, trail map labels and Everest terrain route passed.",
);
