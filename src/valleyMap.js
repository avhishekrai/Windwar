import {inTrekRegion} from "./gokyoRoute.js";
import {baseZ,topZ,lineX} from "./summitRoute.js";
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
  ["Village millet plots",12.5,-23.86,3],
  ["Communal water stand",6,-14.5,3],
  ["Maya's water stand",-9,-99,3],
  ["Far shore water stand",-213,-227,3],
  ["Deadwood chopping station",9.5,-7.5,3],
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
  if(inTrekRegion(x,z)||(x>320&&x<3000&&z>-2300&&z<250)||(x>175&&x<320&&z<-190&&z>-1900)||(x>-400&&x<=175&&z<-680&&z>-1850))return false;
  // Keep dens, patrols and encounters outside the signed climbing corridor.
  if(z<=baseZ+52+pad&&z>=topZ-52-pad&&Math.abs(x-lineX(z))<52+pad)return false;
  if (cityLot(x, z)) return false;
  if (x < -310 || x > 110 || z > 110 || z < -330) return true;
  for (const [, cx, cz, , r] of refuges)
    if ((x - cx) ** 2 + (z - cz) ** 2 < (r + pad) ** 2) return false;
  return true;
}
// Keep meadow blades and shrubs out of the paved ritual courtyard and approach.
export function shrineClear(x,z){ return x > -7.5 && x < 5.1 && z > -43.2 && z < -34.1; }
// Keep wild grass off the cultivated plots and out of the woven baskets.
const milletPlots=[[12.5,-25],[27,-20],[-211.5,-236],[-219.5,-269],[-242.5,-236],[-214.5,-191],[-178.5,-154]];
export function harvestClear(x,z){for(const [cx,cz] of milletPlots)if(Math.abs(x-cx)<1.87&&z>cz-.56&&z<cz+2.84)return true;for(const cx of [11,12,13])if((x-cx)**2+(z+22)**2<.46**2)return true;for(const cx of [-63,-62,-61])if((x-cx)**2+(z+64)**2<.46**2)return true;return false;}
export function clearing(x, z) {
  if (x < -270 || x > 75 || z > 10 || z < -320) return false;
  if(x>-10&&x<31&&z>-39&&z< -6)return true;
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
    // The terrain worker grows trees in fairly open woodland too. Do not
    // exclude those woods merely because their noise value is below a dense grove.
    jungle(x, z) > 0.32 || climate(x, z, h)[0] + noise(x, z, 41) * 0.6 > 0.44
  );
}
export const ranges = [
  ["ridge", -110, 12, false, 10],
  ["east-edge", 86, 22, false, 151],
  ["timber-grove", -190, -95, false, 2401],
  ["west-woodland", -250, -134, 4, 2419],
  ["brush", -123, 41, true, 18],
  ["warren", -104, 36, 3, 58],
  ["oak", -144, -16, 4, 104],
  ["pine-pack", 130, 45, 5, 827],
  ["honey", -155, 47, 6, 135],
];
