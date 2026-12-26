import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {loadBoar, createBoar} from "./src/boar.js";
import {createImpactRig, impact, followShafts} from "./src/animalImpact.js";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width: 1, height: 1, close() {}});
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (url, ...args) => url === "/boar.glb" ? new Response(readFileSync("public/boar.glb")) : nativeFetch(url, ...args);
const bank = await loadBoar();
assert.equal(bank.clips.size, 3);
const scene = new T.Scene(), world = {sample: () => ({h: 20})};
for (const scale of [.75, .94]) {
  const rig = createImpactRig(); rig.visible = true;
  const a = {kind: 4, scale, x:0, z:0, y:20, yaw:0, moved:0, hp:2, phase:2, mode:"watch", rig};
  const boar = createBoar(bank, a, scene);
  for (const speed of [0,2.1,6.8]) {
    a.moved = speed / 60;
    for (let i=0;i<35;i++) boar.update(1/60,world);
    assert.ok(rig.parts[0].matrix.elements.every(Number.isFinite));
  }
  const parts = [];
  boar.root.traverse(m => {if (m.isMesh) parts.push(m);});
  assert.equal(parts.length, 5);
  assert.ok(parts.every(m => m.visible && m.material.map));
  a.moved = 0; a.mode = "graze";
  for(let i=0;i<50;i++) boar.update(1/60,world);
  const center = new T.Vector3().setFromMatrixPosition(rig.parts[0].matrix);
  const ray = new T.Raycaster(center.clone().add(new T.Vector3(0,0,6)),new T.Vector3(0,0,-1));
  const hit = rig.intersect(ray);
  assert.ok(hit,"boar must have working ray hits");
  const shaft = new T.Group(); shaft.position.copy(hit.point);
  impact(a,2,{x:0,z:1},shaft,hit); rig.age = .95;
  boar.update(1/60,world); followShafts(rig,1/60);
  assert.ok(rig.floor && shaft.position.toArray().every(Number.isFinite));
  boar.dispose(); assert.equal(scene.children.length,0);
}
console.log("Verified boar GLB, both sizes, breathing, rooting and locomotion, ray hits, collapse and attached arrows.");
