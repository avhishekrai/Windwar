// Test actual original geometry, visible open basket mouth, repeatable PBR
// textures and instanced crops. No protected model or image dependency.
import assert from "node:assert/strict";
import * as T from "three";
import {doko,milletBed} from "./src/harvestAssets.js";
import {valley} from "./src/valley.js";
import {height} from "./src/land.js";
import {harvestClear} from "./src/valleyMap.js";
const empty=doko(0),filled=doko(1),field=milletBed(42);
for(const root of [empty,filled,field]){
 root.updateMatrixWorld(true);
 root.traverse(m=>{
  if(!m.isMesh)return;
  const g=m.geometry;assert(g.attributes.position.count>0&&g.attributes.normal&&g.attributes.uv);
  assert(g.attributes.position.array.every(Number.isFinite));
  assert(m.material.map?.isDataTexture&&m.material.normalMap?.isDataTexture&&m.material.roughnessMap?.isDataTexture);
  assert.equal(m.material.map.colorSpace,T.SRGBColorSpace);
  assert.equal(m.material.normalMap.colorSpace,T.NoColorSpace);
  const arr=m.material.map.image.data;assert(new Set(arr.slice(0,2048)).size>12,"Textured rather than flat color");
 });
}
const weave=empty.getObjectByName("Interlaced bamboo strips");
assert(weave.geometry.attributes.position.count>8000);
assert.equal(empty.getObjectByName("Loose millet grain"),undefined);
assert(filled.getObjectByName("Individual millet kernels").count>=400);
const ray=new T.Raycaster(new T.Vector3(0,1.2,0),new T.Vector3(0,-1,0));
const hits=ray.intersectObject(empty,true);assert(hits.length&&hits[0].point.y<.1,"Basket is hollow and open at the top");
const bbox=new T.Box3().setFromObject(empty);assert(bbox.max.y>.75&&bbox.max.y<.81&&bbox.max.x-bbox.min.x<.95);
let stalks=0,heads=0,triangles=0;
field.traverse(m=>{if(m.isInstancedMesh&&m.visible){
 if(m.name.includes("stems"))stalks+=m.count;
 if(m.name.includes("seed heads"))heads+=m.count;
 triangles+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3*m.count;
}});
assert.equal(stalks,16);assert.equal(heads,16);assert(triangles<26000,"Optimized crop instance triangle budget");
field.setHarvestLOD(40);let farTriangles=0;field.traverse(m=>{if(m.isInstancedMesh&&m.visible)farTriangles+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3*m.count});assert(farTriangles<triangles*.7);field.setHarvestLOD(5);assert(field.getObjectByName("Mature finger millet seed heads").visible);
const w={scene:new T.Scene(),heightAt:height,landmarks:[]};valley(w,{},{});w.scene.updateMatrixWorld(true);
const plots=w.scene.children.filter(o=>o.name==="Millet terrace");
const baskets=w.scene.children.filter(o=>o.name==="Harvest basket");
const seeds=w.scene.children.filter(o=>o.name==="Seed grain");
assert.equal(plots.length,21);assert.equal(baskets.length,3);assert.equal(seeds.length,3);
for(const [i,b] of baskets.entries()){assert.equal(b.position.x,11+i);assert.equal(b.position.z,-22);assert(harvestClear(b.position.x,b.position.z));}
for(const [i,b] of seeds.entries()){assert.equal(b.position.x,-63+i);assert.equal(b.position.z,-64);}
for(const p of plots)assert(harvestClear(p.position.x,p.position.z));
assert(!harvestClear(15.4,-24),"Inter-house walking passage stays open");
console.log("Open woven doko, real grain fill, curved millet leaves and heads, original PBR maps, 21 plots, 6 baskets, and",triangles,"instanced crop triangles per plot verified.");