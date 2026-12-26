import {district,oldTown} from "./district.js";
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
  return (
    1.08 +
    2.9 * Math.sin(-z * 0.21) +
    6 * Math.sin(-z * 0.064) +
    smooth(40, 170, -z) * 230
  );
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
export function height(x, z) {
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
  let tarn = Math.hypot(x - 380, z - 120) + noise(x, z, 38) * 11;
  h = mix(-9 + tarn * 0.11, h, smooth(45, 113, tarn));
  const coast = smooth(3550, 4380, Math.hypot(x, z) + noise(x, z, 490) * 480);
  h = mix(h, -28 + noise(x, z, 249) * 74 + noise(x, z, 70) * 9, coast);
  // Keep the lake bed below the approach, then grade the beach into town.
  const dx=Math.abs(x-district.x), dz=z-district.z;
  const grade=smooth(95,59,dx)*smooth(-105,-59,dz)*smooth(101,82,dz);
  const quay=district.y-7*smooth(59,84,dz);
  const west=smooth(-129,-88,x-oldTown.x)*smooth(99,60,x-oldTown.x)
    *smooth(-154,-114,z-oldTown.z)*smooth(103,86,z-oldTown.z);
  const landing=oldTown.y-7*smooth(65,89,z-oldTown.z);
  return mix(mix(
    h + (noise(x, z, 9) * 0.88 + noise(x, z, 3) * 0.29) * (0.6 + outer * 5), quay, grade
  ),landing,west);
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
  let stone = smooth(0.31, 0.71, slope + noise(x, z, 16) * 0.21),
    snow = smooth(0.38, 0.04, temp + Math.min(1, slope) * 0.19);

  return { wet, temp, path, stone, snow };
}
