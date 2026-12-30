import {trailBed} from "./summitRoute.js";
import { trekTerrain } from "./gokyoRoute.js";
import { gokyoData, everestData } from "./himalayaData.js";
// The source models use east/north/elevation. North is negative Z in game.
function decode(data) {
  const bytes = atob(data);
  return Float32Array.from(
    { length: bytes.length / 2 },
    (_, i) =>
      (bytes.charCodeAt(2 * i) + 256 * bytes.charCodeAt(2 * i + 1) - 2000) *
      0.01,
  );
}
const gokyo = decode(gokyoData),
  everest = decode(everestData);
export const alpineSites = [
  ["Gokyo Lakes", 655, -155, 320],
  ["Mount Everest", 50, -1325, 78],
];
function fade(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}
function sample(a, w, h, u, v) {
  const x = Math.max(0, Math.min(1, u)) * (w - 1),
    y = Math.max(0, Math.min(1, v)) * (h - 1),
    i = Math.min(w - 2, Math.floor(x)),
    j = Math.min(h - 2, Math.floor(y)),
    k = i + w * j;
  const south = a[k] + (a[k + 1] - a[k]) * (x - i);
  const north = a[k + w] + (a[k + w + 1] - a[k + w]) * (x - i);
  return south + (north - south) * (y - j);
}
// Map the complete survey onto the existing square save-coordinate system.
// Clamping also makes the extra tile halo safe outside the playable boundary.
export const mapWidth = 10200;
export function gokyoHeight(x, z) {
  return sample(gokyo, 418, 384, 0.5 + x / mapWidth, 0.5 - z / mapWidth);
}
// Only the inhabited shore, the harbour and the foot of the rope need custom grades.
export function settlementBlend(x, z) {
  const valley = fade(
    Math.max(Math.abs(x + 80) - 275, Math.abs(z + 270) - 450) / 145,
  );
  const approach = fade((Math.abs(x) - 95) / 200);
  return Math.min(
    valley,
    Math.max(approach, fade((Math.abs(z + 790) - 30) / 105)),
  );
}
export function peakBlend(x, z) {
  return (
    fade(Math.min(1600 - Math.abs(x), 952 - Math.abs(z + 1295)) / 395) *
    fade((Math.hypot(x, z + 250) - 550) / 315) *
    (1 - fade((Math.abs(x) - 165) / 260) * fade((z + 1520) / 395))
  );
}
export function alpineHeight(x, z, grade, detail) {
  const base = gokyoHeight(x, z),
    weight = settlementBlend(x, z);
  let h = grade + (base + detail * fade((base - 3) / 30) - grade) * weight;
  const peak = peakBlend(x, z);
  if (peak)
    h +=
      (sample(everest, 65, 65, 0.5 + x / 3200, 0.5 - (z + 1295) / 1904) +
        detail -
        h) *
      peak;
  // Preserve a walkable eastern ridge alongside the steeper fixed rope.
  if (x > 65 && x < 400 && z < -670 && z > -1400) {
    const t = (-z - 700) / 650,
      centre = 260 + 60 * Math.sin(Math.PI * t) - 180 * t * t * t;
    const ridge =
      (1 - fade((Math.abs(x - centre) - 12) / 74)) *
      fade((x - 65) / 36) *
      fade((-z - 670) / 30) *
      fade((z + 1400) / 70);
    h += (35 + (-z - 700) * 0.88 + detail * 0.24 - h) * ridge;
  }
  // Open the east passage from the story harbour to the main Gokyo basin.
  if (x > 75 && x < 460 && z > -330 && z < -190) {
    const bank = Math.abs(z + 265 - 12 * Math.sin(x * 0.028));
    const channel =
      fade((x - 75) / 55) * fade((460 - x) / 60) * (1 - fade((bank - 17) / 54));
    h += (Math.min(h, -5 + Math.max(0, bank - 9) * 0.39) - h) * channel;
  }
  return trailBed(x,z,trekTerrain(x, z, h, detail));
}
