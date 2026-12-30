import {nearHouse} from "./houseSites.js";
import {inTrekRegion,trekTrailDistance} from "./gokyoRoute.js";
import {onRoute} from "./summitRoute.js";
import { jungle, clearing } from "./valleyMap.js";
import { cityLot } from "./district.js";
import {
  height,
  tile,
  surface,
  random,
  hash,
  smooth,
  noise,
  trail,
} from "./land.js";
import {displaceHeightField} from "./terrainDisplacement.js";
self.onmessage = ({ data: { i, j, l, id, q=1 } }) => {
  const n = 128 >> l,
    step = tile / n,
    m = n + 11,
    ox = i * tile,
    oz = j * tile;
  const field = new Float32Array(m * m);
  for (let z = -5; z <= n + 5; z++)
    for (let x = -5; x <= n + 5; x++)
      field[(z + 5) * m + x + 5] = height(ox + x * step, oz + z * step);
  // Two conservative sediment transport steps with a halo across tile borders.
  if (l < 2) {
    let water = new Float32Array(m * m).fill(0.08);
    for (let pass = 0; pass < 2; pass++) {
      const delta = new Float32Array(m * m),
        next = new Float32Array(m * m);
      for (let k = m + 1; k < field.length - m - 1; k++) {
        let b = k;
        for (const a of [k + 1, k - 1, k + m, k - m])
          if (field[a] < field[b]) b = a;
        let drop = field[k] - field[b],
          flux = Math.min(water[k], drop * 0.15);
        let sediment = 0.07 * Math.max(0, drop - step * 0.75) + flux * 0.14;
        delta[k] -= sediment;
        delta[b] += sediment;
        next[b] += flux * 0.85;
      }
      for (let k = 0; k < field.length; k++) field[k] += delta[k];
      water = next;
    }
  }
  const displaced=displaceHeightField(field,m,ox,oz,step,q);
  let pos = [],
    norm = [],
    layers = [],
    indices = [],
    trees = [],
    rocks = [];
  const stride = n + 1;
  for (let z = 0; z <= n; z++)
    for (let x = 0; x <= n; x++) {
      const X = ox + x * step,
        Z = oz + z * step,
        k = (z + 5) * m + x + 5,
        h = field[k],
        a = (field[k - 1] - field[k + 1]) / (2 * step),
        b = (field[k - m] - field[k + m]) / (2 * step),
        s = Math.hypot(a, b);
      let { path, stone, snow, wet } = surface(X, Z, h, s);
      pos.push(X, displaced[k], Z);
      norm.push((displaced[k-1]-displaced[k+1])/(2*step),1,(displaced[k-m]-displaced[k+m])/(2*step));
      layers.push(wet, path, stone, snow);
      let p = z * stride + x;
      if (x < n && z < n)
        indices.push(p, p + stride, p + 1, p + 1, p + stride, p + stride + 1);
    }
  // Skirts hide cracks across resolution transitions.
  for (const [start, d] of [
    [0, 1],
    [n, stride],
    [stride * stride - 1, -1],
    [n * stride, -stride],
  ]) {
    for (let t = 0; t <= n; t++) {
      let k = start + t * d,
        p = pos.length / 3;
      pos.push(pos[k * 3], pos[k * 3 + 1] - step * 2.6, pos[k * 3 + 2]);
      norm.push(...norm.slice(k * 3, k * 3 + 3));
      layers.push(...layers.slice(k * 4, k * 4 + 4));
      if (t) indices.push(k - d, k, p, p, p - 1, k - d);
    }
  }
  const rand = random(Math.floor(hash(i, j) * 1e8));
  for (let q = 0; q < (l > 3 ? 0 : 1150); q++) {
    let a = rand() * n,
      b = rand() * n,
      x = ox + a * step,
      z = oz + b * step,
      r = rand(),
      u = rand(),
      v = rand(),
      w = rand();
    let k = Math.floor(b) * stride + Math.floor(a),
      f = a % 1,
      g = b % 1;
    const get = (k) => pos[3 * k + 1];
    const h =
      f + g <= 1
        ? get(k) * (1 - f - g) + get(k + 1) * f + get(k + stride) * g
        : get(k + stride + 1) * (f + g - 1) +
          get(k + 1) * (1 - g) +
          get(k + stride) * (1 - f);
    const slope = Math.hypot(norm[k * 3], norm[k * 3 + 2]);
    const alpine=inTrekRegion(x,z);
    if (
      (alpine&&(trekTrailDistance(x,z)<6||Math.abs(x-1040)<45&&Math.abs(z+155)<42))||onRoute(x,z) || cityLot(x, z) ||
      clearing(x, z) ||
      (Math.abs(z+82)<4 && Math.abs(x-49)<20) || (z< -39&&z> -82&&Math.abs(x-(20+(-z-39)*.25))<4) ||
      h < 1 ||
      h > 415 ||
      Math.hypot(x, z) < 9 ||
      Math.abs(x - trail(z)) < 2.2 ||
      Math.hypot(x - 18, z + 36) < 10 ||
      Math.hypot(x + 64, z + 63) < 10 ||
      Math.hypot(x - 154, z + 110) < 10
    )
      continue;
    if (q < 95) {
      if (l < 2 && slope < 1 && u < 0.27 + slope * 0.44)
        rocks.push([x, h, z, 0.18 + v ** 4 * (1.47 + 1.35 * slope), r * 6]);
      continue;
    }
    // Gokyo and the Khumbu are above the Himalayan treeline, including distant slopes.
    if(alpine||(x>320&&x<3000&&z>-2300&&z<250)||(x>175&&x<320&&z<-190&&z>-1900)||(x>-400&&x<=175&&z<-680&&z>-1850))continue;
    const canopy = jungle(x, z);
    if (
      slope > 0.92 ||
      r >
        Math.max(
          0.94 * canopy,
          0.64 * smooth(0.17, 0.63, layers[k * 4] + noise(x, z, 41) * 0.6),
        ) *
          smooth(409, 245, h) ||
      (Math.abs(x) < 27 && z > -73 && z < 9)
    )
      continue;
    trees.push([
      x,
      h,
      z,
      4 + u * 11 + v * 2 + canopy * 4,
      v * 6,
      canopy > 0.5 && w < 0.73
        ? w < 0.37
          ? 2
          : 3
        : w < 0.035
          ? 4
          : w < 0.16 && h < 130
            ? 2
            : w < 0.31 && h < 155
              ? 3
              : v > 0.5
                ? 1
                : 0,
    ]);
  }
  if (l === 0)
    for (const [x, z, h, a, t] of [
      [-7.95, -6, 14, 1.3, 0],
      [-21, -20, 13, 2, 1],
      [12, -5, 17, 0.25, 1],
      [29, -6, 14, 2, 0],
      [-16, -21, 12, 0.54, 0],
      [32, -25, 11, 1.6, 1],
      [-21, -12, 9, 1, 3],
    ])
      if (Math.floor(x / tile) === i && Math.floor(z / tile) === j)
        trees.push([x, height(x, z), z, h, a, t, true]);
  let result = {
    pos: new Float32Array(pos),
    norm: new Float32Array(norm),
    layers: new Float32Array(layers),
    indices: new Uint16Array(indices),
  };
  postMessage(
    { ...result,
      trees:trees.filter(([x,,z,h])=>!nearHouse(x,z,Math.max(2.4,h*.29))),
      rocks:rocks.filter(([x,,z,r])=>!nearHouse(x,z,r+.3)), id, i, j, l },
    Object.values(result).map((a) => a.buffer),
  );
};
