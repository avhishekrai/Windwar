import assert from "node:assert/strict";
import * as T from "three";
import {height} from "./src/land.js";
import {gokyoSpawn,trekPath,viewpointPath,trekWaypoints,summitApproachPath} from "./src/gokyoRoute.js";
import {gokyoVillage,gokyoLodges} from "./src/gokyoVillage.js";
const world={scene:new T.Scene(),heightAt:height};
const update=gokyoVillage(world,3);
assert.equal(gokyoLodges.length,4);
assert.equal(update.groups.length,8); // village, camp, 5 trail signs, Kala Patthar.
assert(update.mesh.geometry.index.count/3 < 22000,"bounded village geometry budget");
assert(update.mesh.geometry.groups.length<=5,"batch by shared PBR material");
for(const {group} of update.groups){
 group.traverse(m=>{if(m.isMesh){
   m.geometry.computeBoundingBox();
   assert(m.geometry.boundingBox.min.toArray().every(Number.isFinite));
   assert(m.geometry.boundingBox.max.toArray().every(Number.isFinite));
 }});
}
for(const h of gokyoLodges){
 assert.equal(height(h.x,h.z),12);
 assert(world.gokyoBlock(h.x,12.1,h.z,.34,1.72),"inside lodge is solid");
 assert(!world.gokyoBlock(h.x,21,h.z,.3,1.2),"above roof is clear");
}
for(let a=0;a<gokyoLodges.length;a++)for(let b=a+1;b<gokyoLodges.length;b++){
 let i=gokyoLodges[a],j=gokyoLodges[b];
 assert(Math.abs(i.x-j.x)>(i.w+j.w)/2+3 || Math.abs(i.z-j.z)>(i.d+j.d)/2+3,"lodge roof clearance");
}
for(const [x,z,y] of [...trekPath,...viewpointPath,...summitApproachPath]){
 assert(!world.gokyoBlock(x,y,z,.43,1.8),"all named trek and viewpoint paths pass village and EBC solids");
}
assert(!world.gokyoBlock(gokyoSpawn.x,12,gokyoSpawn.z,.45,1.8),"spawn is open");
update(gokyoSpawn);
assert(update.groups[0].group.visible && !update.groups[1].group.visible,"distant campsite culled");
const [,x,z]=trekWaypoints.at(-1);
update({x,z});
assert(!update.groups[0].group.visible && update.groups[1].group.visible,"distant village culled");
assert.equal(update.boxes.length,14); // four lodges, walls, four tents; no pickups.
for(const b of update.boxes.slice(-4))assert(world.gokyoBlock((b[0]+b[3])/2,b[1]+.3,(b[2]+b[5])/2,.2,1),"tent collision");
console.log("Gokyo village: 4 original PBR stone lodges; all world trail samples clear; EBC tents, stopovers, viewpoint and distance culling verified.");