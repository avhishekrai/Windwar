
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import * as T from "three";
import {hikerMaps,refineHikerGeometry,attachReferenceGear} from "./src/hikerAppearance.js";
for(const f of [{"name":"HIKER-backpack.jpeg","size":53440,"sha256":"316cf623d41ac504eaa3e7b5555d3dc3ef69d47b8538be590376a61c19b4c00e"},{"name":"HIKER-body.jpeg","size":106507,"sha256":"1445a4b17a107eb8822eee2af0bd1afd1646447d2b8c55e7efbbd27c375dfe95"},{"name":"HIKER-jacket.jpeg","size":43449,"sha256":"39ea87da32ec636cb3c9d64dc86c3fa61c6e72b45a7bda88b9eb2492d6ddf6ee"},{"name":"HIKER-shoes.jpeg","size":49984,"sha256":"be77cebb1971d67d0217d15ac4eaabeafe6eaa7812b5ac636bd40262aeb5ab88"},{"name":"HIKER-trousers.jpeg","size":48363,"sha256":"4d1a7ee36a14bbff5af2116f01325206bab72982176048bef5ced5d434e8e4be"}]){const b=readFileSync("public/"+f.name);assert.equal(b.length,f.size);assert.equal(createHash("sha256").update(b).digest("hex"),f.sha256);assert.equal(b[0],255);assert.equal(b[1],216);}
assert.equal(Object.keys(hikerMaps).length,5);
const face=new Float32Array([.08,1.68,.1,.08,1.2,.1]);refineHikerGeometry("Body3",face);assert(face[0]>.08&&Math.abs(face[3]-.08)<.0001);
const model=new T.Group(),head=new T.Bone(),spine=new T.Bone();head.position.set(0,1.65,0);spine.position.set(0,1.25,0);model.add(head,spine);model.updateMatrixWorld(true);
const {bun,tie,bottle}=attachReferenceGear(model,{head,spine_04:spine});
assert.equal(bun.parent,head);assert.equal(tie.parent,head);assert.equal(bottle.parent,spine);
const v=new T.Vector3();bun.getWorldPosition(v);assert(Math.abs(v.y-1.803)<.001);
head.position.y+=.1;model.updateMatrixWorld(true);bun.getWorldPosition(v);assert(Math.abs(v.y-1.903)<.001);
assert.equal(bottle.children.length,5);
console.log("Verified photographic skin/clothing material bytes, compatible head geometry and bone-attached hair and bottle.");

