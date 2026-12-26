import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {loadDeer, createDeer} from "./src/deer.js";
import {createImpactRig, impact, followShafts} from "./src/animalImpact.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width: 1, height: 1, close() {}});
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (url, ...args) => url === "/deer.glb" ? new Response(readFileSync("public/deer.glb")) : nativeFetch(url, ...args);
const bank = await loadDeer();
assert.equal(bank.clips.size, 2);
const scene = new T.Scene(), world = {sample: () => ({h: 20})};
for (const kind of [0, 1]) {
  const rig = createImpactRig(); rig.visible = true;
  const a = {kind, scale: 1, x:0, z:0, y:20, yaw:0, moved:0, hp:2, phase:2, mode:"watch", rig};
  const deer = createDeer(bank, a, scene);
  for (const speed of [0,2.1,6.8]) {
    a.moved = speed / 60;
    for (let i=0;i<35;i++) deer.update(1/60,world);
    assert.ok(rig.parts[0].matrix.elements.every(Number.isFinite));
  }
  const antlers = [];
  deer.root.traverse(m => {if (m.isMesh && /antler/i.test(m.name)) antlers.push(m);});
  assert.equal(antlers.length,2);
  assert.equal(antlers.every(m => m.visible),kind === 0);
  const center = new T.Vector3().setFromMatrixPosition(rig.parts[0].matrix);
  const ray = new T.Raycaster(center.clone().add(new T.Vector3(0,0,6)),new T.Vector3(0,0,-1));
  const hit = rig.intersect(ray);
  assert.ok(hit,"deer must have working ray hits");
  const shaft = new T.Group(); shaft.position.copy(hit.point);
  impact(a,2,{x:0,z:1},shaft,hit); rig.age = .95;
  deer.update(1/60,world); followShafts(rig,1/60);
  assert.ok(rig.floor && shaft.position.toArray().every(Number.isFinite));
  deer.dispose(); assert.equal(scene.children.length,0);
}
console.log("Verified deer GLB, both variants, idle and locomotion, ray hits, collapse and attached arrows.");
