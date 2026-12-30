import * as T from "three";
import {snowSurface} from "./snowAccumulation.js";
import {proceduralFinish} from "./proceduralTextures.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const kinds = ["wood", "plaster", "stone", "slate", "plain"];
const surfaces = kinds.map(
  (name) =>
    proceduralFinish(snowSurface(new T.MeshStandardMaterial({ name, vertexColors: true, roughness: 1 })),name),
);
export function setHouseMaps(maps) {
  maps.forEach((set, i) => {
    const m = surfaces[i];
    m.setValues({
      ...set,
      aoMapIntensity: 0.68,
      metalness: 0, roughness: [0.96,1,.98,.94][i],
      normalScale: new T.Vector2().setScalar([0.85, 1, 1, 0.88][i]),
    });
    m.needsUpdate = true;
  });
}
export function houseMaterial() {
  return surfaces;
}
// Batch all boards of the same finish together, including on upgraded cabins.
export function houseGeometry(parts) {
  parts.sort((a, b) => a.userData.finish - b.userData.finish);
  const geo = mergeGeometries(parts);
  let start = 0;
  for (const part of parts) {
    const index = part.userData.finish,
      count = part.index.count,
      last = geo.groups.at(-1);
    if (last?.materialIndex === index) last.count += count;
    else geo.addGroup(start, count, index);
    start += count;
  }
  return geo;
}
export function surfaceUV(g, kind, w, h, d, seed, flip = false) {
  const { uv, normal } = g.attributes;
  // Box clones share userData with their template.
  g.userData = { ...g.userData, finish: kinds.indexOf(kind) };
  if (kind === "plain") return g;
  // Metres per repeat. Align long boards with the oak grain and keep stone courses level.
  const scale = { wood: 3.25, plaster: 2.65, stone: 2.35, slate: 4.7 }[kind];
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i),
      v = uv.getY(i),
      a = Math.abs(normal.getX(i)) > 0.5 ? d : w,
      b = Math.abs(normal.getY(i)) > 0.5 ? d : h;
    if ((kind === "wood" || kind === "slate") && b > a) {
      [a, b] = [b, a];
      [u, v] = [v, 1 - u];
    }
    if (kind === "slate" && flip) v = 1 - v;
    const offset =
      kind === "slate"
        ? ((seed % 12) * 2) / 26
        : kind === "wood"
          ? (seed * 0.381) % 1
          : 0;
    uv.setXY(
      i,
      (u * a) / scale + ((seed * 0.618) % 1),
      (v * b) / scale + offset,
    );
  }
  return g;
}
