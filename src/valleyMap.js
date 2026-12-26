import { cityLot } from "./district.js";
import { noise, climate, trail } from "./land.js";

// Shared by the terrain worker, landmark discovery and wildlife simulation.
export const settlements = [
  ["Udhauli Courtyard", 9, -21, 12, 65],
  ["Maya’s Landing", -9, -104, 10, 26],
  ["Far Shore Kitchen", -215, -232, 12, 39],
  ["Sumi’s Hillside Kitchen", -223, -265, 12, 39],
  ["Nima’s Millet Terraces", -246, -232, 12, 39],
  ["Mira’s Maize House", -218, -187, 12, 39],
  ["Arun’s Crossing", -182, -150, 12, 39],
];
export const huntingGround = [-99, 12],
  wolfHollow = [-58, -82];
export const landmarks = [
  ...settlements,
  ["Kirati Than and Ban Jhakri Memorial", -1.3, -38, 10],
  ["The Broken Crossing", 49, -82, 17],
  ["Harka’s Abandoned Hut", -51, -49, 9],
  ["The High Shelter", -72, -48, 9],
  ["Blue Thread Fork", -9, -31, 7],
  ["The Timber Cut", -147, -119, 13],
  ["Alder Spring", -116, -99, 10],
  ["Harka’s Grotto", -155, -298, 10],
  ["Drumwood", ...wolfHollow, 21],
  ["Deep Alder Forest", ...huntingGround, 32],
];
const refuges = [
  ...settlements,
  ["Ridge", 0, 0, 0, 65],
  ["Village edge", 17, -16, 0, 60],
  ["Hut", -51, -49, 0, 19],
  ["Shelter", -72, -48, 0, 22],
  ["Crossing", 49, -82, 0, 18],
];
export function wildlifeAllowed(x, z, pad = 0) {
  if (cityLot(x, z)) return false;
  if (x < -310 || x > 110 || z > 110 || z < -330) return true;
  for (const [, cx, cz, , r] of refuges)
    if ((x - cx) ** 2 + (z - cz) ** 2 < (r + pad) ** 2) return false;
  return true;
}
// Keep meadow blades and shrubs out of the paved ritual courtyard and approach.
export function shrineClear(x,z){ return x > -7.5 && x < 5.1 && z > -43.2 && z < -34.1; }
export function clearing(x, z) {
  if (x < -270 || x > 75 || z > 10 || z < -320) return false;
  if(x>-10&&x<24&&z>-39&&z< -6)return true;
  if(x>-8&&x<5&&z>-43&&z<-31)return true;
  for (const [, cx, cz] of settlements)
    if ((x - cx) ** 2 + (z - cz) ** 2 < 125) return true;
  return (
    (x + 51) ** 2 + (z + 49) ** 2 < 68 ||
    (x + 72) ** 2 + (z + 48) ** 2 < 68 ||
    (x + 150) ** 2 + (z + 119) ** 2 < 100 ||
    (x - 49) ** 2 + (z + 82) ** 2 < 160
  );
}
// Feather dense broadleaf groves into the existing procedural forest.
export function jungle(x, z) {
  const d = Math.min(
    Math.hypot(x + 123, z - 13) - 62,
    Math.hypot(x + 67, z + 91) - 39,
    Math.hypot(x - 125, z - 45) - 58,
    Math.hypot(x + 342, z + 204) - 75,
  );
  return Math.max(0, Math.min(1, -d / 17));
}
export function forestSite(x, z, h) {
  if (
    !wildlifeAllowed(x, z, 8) ||
    clearing(x, z) ||
    h <= 1 ||
    h > 245 ||
    Math.abs(x - trail(z)) < 7
  )
    return false;
  return (
    jungle(x, z) > 0.45 || climate(x, z, h)[0] + noise(x, z, 41) * 0.6 > 0.62
  );
}
export const ranges = [
  ["ridge", -110, 12, false, 10],
  ["brush", -123, 41, true, 18],
  ["warren", -104, 36, 3, 58],
  ["oak", -144, -16, 4, 104],
  ["pine-pack", 130, 45, 5, 827],
  ["honey", -155, 47, 6, 135],
];
