import assert from "node:assert/strict";
import * as T from "three";
import {valley} from "./src/valley.js";
import {height} from "./src/land.js";
import {houseVegetationClear,pavilionVegetationClear,cabinVegetationClear} from "./src/vegetationFootprints.js";
const world={scene:new T.Scene(),heightAt:height,landmarks:[]};
valley(world,{},{});
const doors=world.household.doors;
assert.equal(doors.length,12);
// Compare the exact live collision/walking footprint with the vegetation mask.
for(const d of doors){
  for(let x=d.x-7;x<d.x+4;x+=.12)for(let z=d.z-6;z<d.z+4;z+=.12){
    if(world.houseFloor(x,z,-1000)>-1000)assert(houseVegetationClear(doors,x,z,0),"Any walkable house floor must exclude vegetation.");
  }
}
assert(!houseVegetationClear(doors,15.4,-24),"Outdoor lane remains open");
assert(pavilionVegetationClear(19,-9.2));
assert(!pavilionVegetationClear(25,-9.2));
for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5,.713]){
 const site={x:100,z:20,angle:a},xy=(u,v)=>[site.x+Math.cos(a)*u+Math.sin(a)*v,site.z-Math.sin(a)*u+Math.cos(a)*v];
 for(const [u,v] of [[0,0],[2.3,2.12],[-2.32,-2.11],[.8,3.67]])assert(cabinVegetationClear(site,...xy(u,v),0),"Rotated house/floor/stairs");
 assert(!cabinVegetationClear(site,...xy(4,0)),"Outside cabin untouched");
 assert(!cabinVegetationClear(site,...xy(2,3.6),0),"Avoid a rectangular mask over the outdoor yard");
}
assert(!cabinVegetationClear(null,0,0));
// Generate the actual instanced meadow at each site (without a GPU); inspect
// all instance centers, not just the predicate in isolation.
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
 beginPath(){},moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){},translate(){},scale(){},
})})};
T.TextureLoader.prototype.load=function(_,onLoad){let t=new T.Texture();queueMicrotask(()=>onLoad?.(t));return t};
const {meadow,remove}=await import("./src/flora.js");
let total=0;
const M=new T.Matrix4(),v=new T.Vector3(),scene=new T.Scene();
function inspect(x,z,exclude){
 const g=meadow(scene,x,z,()=>({h:30,slope:0}),2,exclude);
 let count=0;
 g.traverse(m=>{if(m.isInstancedMesh)for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,M);v.setFromMatrixPosition(M);
    assert(!exclude(v.x,v.z,.42),"Vegetation remains inside real footprint");
    count++;
 }});
 assert(count>1800,"Outdoor vegetation retained");
 total+=count;remove(g);
}
const exclude=(x,z,pad)=>houseVegetationClear(doors,x,z,pad)||pavilionVegetationClear(x,z,pad);
for(const d of doors)inspect(d.x,d.z,exclude);
const site={x:40,z:55,angle:Math.PI/2};
inspect(site.x,site.z,(x,z,pad)=>cabinVegetationClear(site,x,z,pad));
console.log("12 village homes, bedrooms, verandas, steps, pavilion, rotated cabin and",total,"real outdoor meadow instances verified.");