import assert from "node:assert/strict";
import * as T from "three";
import { fauna } from "./src/fauna.js";
import { height } from "./src/land.js";
import {
  settlements,
  ranges,
  wolfHollow,
  huntingGround,
  forestSite,
  wildlifeAllowed,
} from "./src/valleyMap.js";
import { steer } from "./src/wildlifeAI.js";
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      createImageData: () => ({ data: { set() {} } }),
      putImageData() {},
      stroke() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      fillRect() {},
    }),
  }),
};
T.TextureLoader.prototype.load = () => new T.Texture();
const world = {
  map: new Map(),
  scene: new T.Scene(),
  wildlifeAllowed,
  blocked: () => false,
  storyPack: true,
  sample(x, z) {
    const h = height(x, z);
    return { h, slope: Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h) };
  },
};
for (const [, x, z] of [...ranges, ["pack", ...wolfHollow]])
  assert(forestSite(x, z, height(x, z)));
import { readFileSync } from "node:fs";
import { loadBear } from "./src/bear.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (url) =>
  String(url).startsWith("blob:")
    ? nativeFetch(url)
    : new Response(readFileSync("public" + url));
const f = fauna(world, await loadBear()),
  kinds = new Set();
for (const [x, z] of [
  [0, 0],
  ...settlements.map((s) => s.slice(1, 3)),
  huntingGround,
  wolfHollow,
  ...ranges.map((r) => r.slice(1, 3)),
  [0, 0],
]) {
  const p = new T.Vector3(x, height(x, z), z);
  for (let frame = 0; frame < 5; frame++)
    f.update(p, 0.04, { moving: false }, false, 1);
  const groups = f.snapshot();
  for (const g of groups) {
    assert(wildlifeAllowed(g.den.x, g.den.z));
    for (const a of g.animals) {
      assert(wildlifeAllowed(a.x, a.z));
      kinds.add(a.kind);
    }
  }
  if (x === huntingGround[0])
    assert(groups.some((g) => g.animals.some((a) => a.kind === 0)));
  if (x === wolfHollow[0])
    assert(groups.some((g) => g.animals.some((a) => a.kind === 5)));
}
assert.equal(kinds.size, 7);
console.log(
  "Forest herds and dens stayed outside all village boundaries. Species",
  ...kinds,
);
const flat = { ...world, sample: () => ({ h: 12, slope: 0 }) };
const wolf = {
  x: -70,
  z: 0,
  speed: 5,
  scale: 1,
  yaw: 0,
  kind: 5,
  random: () => 0.5,
};
for (let n = 0; n < 150; n++) {
  steer(flat, wolf, [wolf], Math.atan2(-wolf.z, -wolf.x), 6, 0.05);
  assert(wildlifeAllowed(wolf.x, wolf.z), "Wolf crossed the village boundary");
}

/* Coverage regression: real terrain at previously empty west-jungle cells,
 * and a short return from a treeless alpine trip. The actor snapshot reports
 * the same visibility flag consumed by both instanced and imported models. */
const testPlaces=[[-99,12],[-150,-119],[86,22],[-250,-134],[-342,-204]];
const wildlifeCounts={};
for(const [x,z] of [...testPlaces,[1018,-155],[395,-1210],[-150,-119]]){
  const p=new T.Vector3(x,height(x,z),z);
  for(let frame=0;frame<8;frame++)f.update(p,.04,{moving:false},false,1);
  const animals=f.snapshot().flatMap(g=>g.animals);
  for(const a of animals)assert(wildlifeAllowed(a.x,a.z));
  if(x>300&&z< -85){
    assert.equal(animals.length,0,"Alpine trek must not contain forest wildlife");
  }else{
    const visible=animals.filter(a=>a.visible&&a.hp>0&&a.kind<5);
    assert(visible.length>=2,"No visible prey animals at woodland "+x+","+z);
    wildlifeCounts[x+","+z]=animals.filter(a=>a.visible&&a.hp>0).length;
  }
}
assert(!wildlifeAllowed(1650,-155));
assert(!wildlifeAllowed(240,-960));
console.log("Woodland coverage restored at five real forest sites; no alpine animals:",wildlifeCounts);
