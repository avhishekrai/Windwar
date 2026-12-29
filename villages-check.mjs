import { identity } from "./src/wardrobe.js";
import { height, trail, benches } from "./src/land.js";
import assert from "node:assert/strict";
const people = Array.from({ length: 21 }, (_, i) => identity(i)).filter(
  (p) => !p.spirit,
);
assert.equal(new Set(people.map((p) => p.id)).size, 20);
assert(people.every((p) => p.age > 18 && p.tint));
assert.equal(trail(-11), 2);
assert.equal(trail(-36), 18);
for (const [x, z, y] of [
  [2, -11, 30.5],
  [18, -36, 30.5],
  [-5, -15, 30.5],
  [8, -25, 30.5],
  [22.5, -20, 30.5],
  ...benches,
]) {
  for (const dx of [-3, 0, 3])
    for (const dz of [-2, 0, 2])
      assert(
        Math.abs(height(x + dx, z + dz) - y) < 0.02,
        "uneven footprint " + [x, z, dx, dz],
      );
}
for (let z = 0; z >= -40; z -= 0.25) {
  const x = trail(z);
  assert(Math.abs(height(x, z) - height(x, z - 0.25)) < 0.26);
  for (const [a, b] of [
    [-5, -15],
    [8, -25],
    [22.5, -20],
  ])
    assert(Math.abs(x - a) > 2.55 || Math.abs(z - b) > 2.25);
}
console.log(
  "Level village footprints, approach, gateways and 20 unique cast profiles passed.",
);
