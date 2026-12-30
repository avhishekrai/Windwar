import {nearestSummitRoute} from "./summitRoute.js";
import { inTrekRegion, trekTrailDistance } from "./gokyoRoute.js";
import {alpineHeight,settlementBlend} from "./himalaya.js";
import { district, oldTown } from "./district.js";
export const seed = 47391,
  tile = 160;
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function hash(x, y) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ seed;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function random(n) {
  return () => hash(n++, 89);
}
function grad(i, j, u, v) {
  const h = (hash(i, j) * 8) | 0;
  return (
    (h & 1 ? -u : u) * (h & 4 ? 1 : 0.45) +
    (h & 2 ? -v : v) * (h & 4 ? 0.45 : 1)
  );
}
export function noise(x, z, s = 1) {
  x = x / s + 17.3;
  z = z / s - 7.2;
  let i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    a = smooth(0, 1, u);
  return mix(
    mix(grad(i, j, u, v), grad(i + 1, j, u - 1, v), a),
    mix(grad(i, j + 1, u, v - 1), grad(i + 1, j + 1, u - 1, v - 1), a),
    smooth(0, 1, v),
  );
}
export function trail(z) {
  const original =
    1.08 +
    2.9 * Math.sin(-z * 0.21) +
    6 * Math.sin(-z * 0.064) +
    smooth(40, 170, -z) * 230;
  const route = 2 + 1.5 * smooth(-12, -20, z) + 14.5 * smooth(-26, -35, z);
  return mix(original, route, smooth(1, -8, z) * smooth(-65, -39, z));
}
export function river(z) {
  return (
    42 +
    23 * Math.sin(z * 0.043) +
    12 * Math.sin(z * 0.078) +
    smooth(110, 520, -z) * 40
  );
}
export function waterLevel(x, z) {
  return z <= -312 && z >= -405 && Math.abs(x + 155) < 6.5
    ? 57.6 - (z + 352) * 0.085
    : 0;
}
export const crossingHeight = 16.4;
export function height(x, z) {
  const detail=noise(x,z,9)*.88+noise(x,z,3)*.29;
  if(settlementBlend(x,z)===1)return alpineHeight(x,z,0,detail*3);
  // Local grades for the established quests and structures.

  const u = x + noise(x, z, 340) * 65,
    v = z + noise(z, x, 275) * 51;
  const d = Math.hypot(x * 0.84, z + 318),
    outer = smooth(310, 930, d + noise(x, z, 180) * 148);
  let ridge = 0,
    amp = 1,
    weight = 1;
  for (let s = 335; s > 3; s *= 0.49) {
    let r = (1 - Math.abs(noise(u, v, s))) ** 2;
    ridge += r * amp * weight;
    weight = 0.6 + 0.4 * r;
    amp *= 0.49;
  }
  const hills = 28 + noise(x, z, 140) * 38 + noise(x, z, 52) * 12;
  let h = hills + outer * (-18 + 218 * noise(u, v, 770) + ridge * 164);
  const lake =
    Math.hypot(x * 0.99, (z + 320) * 0.94) +
    noise(x, z, 96) * 42 +
    noise(x, z, 33) * 9;
  h = mix(-25 + 0.19 * (lake - 108), h, smooth(168, 297, lake));
  const near = 1 - smooth(34, 130, Math.abs(x));
  h = mix(
    h,
    36 + 0.26 * z + noise(x, z, 51) * 6 + noise(x, z, 16) * 1.8,
    near * smooth(-165, -85, z) * (1 - smooth(45, 190, z)),
  );
  // Inlet, outflow and the western escarpment
  const bank = Math.abs(x - river(z));
  h = mix(
    h,
    Math.min(h, -2.8 + bank * 0.34),
    smooth(25, 6, bank) * smooth(12, -95, z),
  );
  h = mix(
    h,
    Math.min(h, -4 + bank * 0.27),
    smooth(45, 10, bank) * smooth(-270, -500, z) * smooth(-980, -700, z),
  );
  let cliff =
    smooth(132, 35, Math.abs(x + 166) + noise(x, z, 28) * 24) *
    smooth(-284, -335, z + noise(x, z, 17) * 6) *
    smooth(-548, -380, z);
  h = mix(h, 80 + noise(x, z, 42) * 42 + noise(x, z, 9) * 8, cliff);
  if (Math.abs(x + 155) < 17 && z < -307)
    h = mix(
      h,
      Math.min(h, 53 + (-z - 326) * 0.085),
      smooth(17, 7, Math.abs(x + 155)) * smooth(-460, -390, z),
    );
  // Keep the lake bed below the approach, then grade the beach into town.
  const dx = Math.abs(x - district.x),
    dz = z - district.z;
  const grade =
    smooth(95, 59, dx) * smooth(-105, -59, dz) * smooth(101, 82, dz);
  const quay = district.y - 7 * smooth(59, 84, dz);
  const west =
    smooth(-129, -88, x - oldTown.x) *
    smooth(99, 60, x - oldTown.x) *
    smooth(-154, -114, z - oldTown.z) *
    smooth(103, 86, z - oldTown.z);
  const landing = oldTown.y - 7 * smooth(65, 89, z - oldTown.z);
  const graded = villageGround(
    x,
    z,
    mix(
      mix(
        h + detail * (0.6 + outer * 5),
        quay,
        grade,
      ),
      landing,
      west,
    ),
  );
  const ground=alpineHeight(x,z,graded,detail*3);
  if (x < 10 || x > 111 || z < -127 || z > -36) return ground;
  const along = Math.abs(z + 82);
  // A sheer river-cut spur. A second channel separates the far terrace
  // from the surrounding hillside even at its upstream end.
  const blend =
    smooth(10, 31, x) *
    smooth(111, 96, x) *
    smooth(-127, -112, z) *
    smooth(-41, mix(-66,-55,smooth(29,49,x)),z);
  if (!blend) return ground;
  const rough = noise(x, z, 6) * smooth(4, 17, along);
  const edge = Math.min(x - 58, 86 - x, z + 108, -59 - z) + rough * 2;
  const terrace =
    crossingHeight + smooth(6, 17, along) * (0.8 + noise(x, z, 12) * 1.6);
  const water = -4.8 + rough;
  const east = mix(water, terrace, smooth(-4, 0.2, edge));
  const bankTop = mix(water, crossingHeight, smooth(44, 39, x + rough * 2));
  return mix(ground, Math.max(east, bankTop), blend);
}
// Grade the whole courtyard, including both gates. Feather the outer
// edges into the original hillside beyond the house and field footprints.
export const benches = [
  [-52, -53, 22],
  [-73, -52, 24],
  [-216, -236, 4],
  [-224, -269, 14],
  [-247, -236, 17.5],
  [-219, -191, 12],
  [-183, -154, 10.5],
];
export function villageGround(x, z, base) {
  if (x > 60 || x < -268 || z > 6 || z < -286) return base;
  if (x > -42 && z > -83) {
    const edge =
      smooth(-41, -11, x) *
      smooth(59, 30, x) *
      smooth(-82, -40, z) *
      smooth(6, -7, z);
    base = mix(base, 30.5, edge);
  }
  // The two west houses extend beyond the original village bench.
  if(x< -7 && z> -48)base=mix(base,30.5,smooth(-20,-14.9,x)*smooth(-48,-41.8,z)*smooth(-3,-8,z));
  // Maya's lakeside house stands on a level bank behind the landing.
  if(Math.abs(x+10.7)<9&&Math.abs(z+108)<8)base=mix(base,6.2,smooth(9,5.1,Math.abs(x+10.7))*smooth(8,4.5,Math.abs(z+108)));
  for (const [cx, cz, y] of benches) {
    const dx = Math.abs(x - cx - 1.5),
      dz = Math.abs(z - cz - 1.5);
    if (dx < 15 && dz < 13)
      base = mix(base, y, smooth(15, 8, dx) * smooth(13, 7.5, dz));
  }
  return base;
}
export function climate(x, z, h) {
  return [
    noise(x, z, 124) + 0.35 * noise(z, x, 34) + 0.4,
    1 - h / 315 + noise(x, z, 600) * 0.28,
  ];
}
export function surface(x, z, h, slope) {
  let [wet, temp] = climate(x, z, h),
    path =
      (1 - smooth(0.72, 1.52, Math.abs(x - trail(z)) + noise(x, z, 4) * 0.5)) *
      smooth(-450, -200, z);
  if (x > 36 && x < 97 && z < -54 && z > -115) path = 0;
  let stone = smooth(0.31, 0.71, slope + noise(x, z, 16) * 0.21),
    snow = smooth(0.38, 0.04, temp + Math.min(1, slope) * 0.19);

  if (inTrekRegion(x,z)) {
    const dist = Math.min(trekTrailDistance(x,z),nearestSummitRoute(x,z)?.distance??Infinity);
    const worn = 1-smooth(1.2,2.6,dist+noise(x,z,5)*.48);
    path = Math.max(path,worn);
    // Scree and alpine snow around the upper glacial route, while preserving
    // the grassy village and dry trail itself. The pass and moraine are rocky.
    const alpine=smooth(-900,-1240,z);
    stone=Math.max(stone,Math.max(alpine*(0.50+noise(x,z,28)*0.17),.36+noise(x,z,7)*.25));
    snow=Math.max(snow,alpine*smooth(65,120,h)*(0.72+noise(x,z,32)*0.22));
    snow*=1-worn*.84;
  }
  return { wet, temp, path, stone, snow };
}
