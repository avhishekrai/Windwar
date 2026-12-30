
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { obstacleCache,incrementalDepth,watchScene,resolutionController,resolutionLimits,renderGovernor } from "./src/performance.js";
import { modelBuffer } from "./src/modelBuffer.js";
// Nearby collision index remains cached until one of its source tiles changes.
const obstacle=[2,0,2,.4,2], tiles=new Map([["0,0",{solid:[obstacle]}]]);
const lookup=obstacleCache(), a=lookup(tiles,0,0);
assert.equal(lookup(tiles,0,0),a);assert.ok(a.get(0).includes(obstacle));
tiles.set("0,0",{solid:[]});assert.notEqual(lookup(tiles,0,0),a);assert.equal(lookup(tiles,0,0).size,0);
assert.notEqual(lookup(tiles,1,0),a);
// Depth map is refreshed in bounded chunks and published atomically.
let published, count=0, origin={x:1000,y:1000};
const update=incrementalDepth(8,2);
const sample=(x,z)=>{count++;return -(x+z+8)/26};
const publish=(x,z,bytes)=>{published=bytes;origin={x,y:z}};
assert.equal(update(0,0,origin,sample,publish),false);assert.equal(count,16);assert.equal(published,undefined);
for(let i=0;i<3;i++)update(0,0,origin,sample,publish);
assert.equal(count,64);assert.equal(published.length,64);assert.equal(published[63],14);assert.equal(update(0,0,origin,sample,publish),false);
// Added children (including nested ones) are registered only once.
const scene=new T.Scene(), visited=[];watchScene(scene,o=>visited.push(o));
const group=new T.Group(), mesh=new T.Mesh();group.add(mesh);scene.add(group);
const deep=new T.Group();group.add(deep);assert.equal(visited.length,4);
group.remove(mesh);group.add(mesh);assert.equal(visited.length,4);
const resolution=resolutionController(.9);assert.equal(resolution.sample(30),false);assert.equal(resolution.sample(30),true);
const low=resolution.scale;for(let i=0;i<3;i++)resolution.sample(60);assert.equal(resolution.scale,low);
assert.equal(resolution.sample(60),true);for(let i=0;i<80;i++)resolution.sample(16);assert.equal(resolution.scale,.55);
const large=resolutionLimits(3,2,1920,1080);assert.equal(large.maximum,2);assert.equal(large.minimum,1.56);assert.equal(resolutionLimits(3,2,1920,1080,"native").minimum,2);
const balanced=resolutionLimits(3,1,1920,1080,"balanced");assert.ok(balanced.maximum<1&&balanced.minimum<balanced.maximum);
const locked=resolutionController(large.maximum,large.maximum);for(let i=0;i<12;i++)locked.sample(10);assert.equal(locked.scale,2);
const small=resolutionLimits(3,1,800,600);assert.equal(small.maximum,1);
const governor=renderGovernor();governor.sample(23);assert.equal(governor.sample(23),1);governor.sample(23);assert.equal(governor.sample(23),2);for(let i=0;i<6;i++)governor.sample(50);assert.equal(governor.level,1);
const framePacing=renderGovernor();framePacing.sample(45,.3);assert.equal(framePacing.sample(45,.3),1);framePacing.sample(55,.03);assert.equal(framePacing.level,1);for(let i=0;i<5;i++)framePacing.sample(55,.03);assert.equal(framePacing.level,0);
const raw=Buffer.from("original model bytes");assert.deepEqual(Buffer.from(await modelBuffer(new Response(raw))),raw);
assert.deepEqual(Buffer.from(await modelBuffer(new Response(gzipSync(raw)))),raw);
const source=existsSync("more_realistic_trees_free.glb")?readFileSync("more_realistic_trees_free.glb"):null, out=readFileSync("public/realistic-trees.glb");
const read=b=>JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
const js=read(out), report=JSON.parse(readFileSync("tree-model-report.json"));
assert.equal(js.meshes.length,2);assert.equal(js.nodes.length,2);
const countTriangles=js.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+js.accessors[p.indices].count/3,0);
assert.equal(countTriangles,report.optimizedTriangles);assert.ok(countTriangles<50000);
assert.ok(out.length<(source?.length??report.source)*.15);assert.equal(out.length,report.optimized);
assert.equal(js.materials[1].alphaMode,"MASK");
assert.equal(js.asset.extras.license,(source?read(source).asset.extras:report.attribution).license);
for(const m of js.meshes){assert.equal(m.primitives.length,2);const pos=m.primitives.map(p=>js.accessors[p.attributes.POSITION]);assert.ok(Math.max(...pos.map(a=>a.max[1]))>9.5);assert.ok(Math.min(...pos.map(a=>a.min[1]))<.2);}
console.log("Verified obstacle caching, incremental depth, scene registration, stable resolution, lossless model decoding, two optimized tree meshes and licensing.");


// Only game progress is transferable; invalid input is rejected before writes.
const {exportProgress,importProgress}=await import("./src/saveTransfer.js");
const oldSave=new Map([["windward.camp.1",JSON.stringify({wood:14,stone:6,level:0,bow:1,arrows:12,used:{}})],["windward.expedition.2",JSON.stringify({completed:["wood"]})],["unrelated","private"]]);
const newSave=new Map([["other","keep"]]);const adapter=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
const payload=exportProgress(adapter(oldSave));assert(!payload.includes("unrelated"));assert.equal(importProgress(adapter(newSave),payload),2);assert.equal(newSave.get("other"),"keep");assert.equal(JSON.parse(newSave.get("windward.camp.1")).stone,6);assert.throws(()=>importProgress(adapter(newSave),'{"format":"WindwardSave","version":1,"saves":{"windward.camp.1":{"level":42}}}'));assert.equal(JSON.parse(newSave.get("windward.camp.1")).stone,6);

const {stablePointLights}=await import("./src/lightBudget.js");
const lightScene=new T.Scene(),pool=stablePointLights(lightScene,2),camera=new T.PerspectiveCamera();
const srcRoot=new T.Group(),sourceLight=new T.PointLight(0xff9933,3,8,2);
srcRoot.position.set(2,1,-1);sourceLight.position.set(0,.5,0);srcRoot.add(sourceLight);lightScene.add(srcRoot);
pool.sync(camera);assert.equal(sourceLight.layers.mask,2**31);assert.equal(pool.slots[0].intensity,3);
assert.deepEqual(pool.slots[0].position.toArray(),[2,1.5,-1]);assert.equal(pool.slots[1].intensity,0);
srcRoot.visible=false;pool.sync(camera);assert(pool.slots.every(l=>l.intensity===0));assert.equal(pool.slots.length,2);
srcRoot.visible=true;pool.sync(camera);assert.equal(pool.slots[0].intensity,3);
console.log("Fixed shader light count, accurate sourceLight position, intensity, visibility and local light selection verified.");
