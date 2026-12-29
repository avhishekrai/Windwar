import assert from "node:assert/strict";
import * as T from "three";
import {loadOldTown} from "./src/oldTown.js";
import {rooms,takeSupplies} from "./src/interiors.js";
import {oldTown} from "./src/district.js";
import {weatherRoofField} from "./src/roofWeather.js";
globalThis.document={createElement(){return {width:0,height:0,getContext(){return {fillStyle:"",font:"",textAlign:"",fillText(){}}}}}};
const world={scene:new T.Scene()};
const {root,mesh,structures}=await loadOldTown(world);
assert.equal(root.userData.originalQuarter,true);
assert.equal(structures.filter(s=>s.type==="shop").length,11);
assert(structures.filter(s=>s.type==="building").length>=18);
assert(mesh.geometry.attributes.position.count>10000);
assert(mesh.geometry.groups.every(g=>g.count>0));assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
assert(!world.oldTownBlock(oldTown.x-19,oldTown.y+.09,oldTown.z+32,.28,1.65),"existing district spawn clear");
const store={wood:0,stone:0,cooked:0,arrows:0,bow:0,meat:0,hides:0,used:{}};
for(const r of rooms){
 for(let d=-1.2;d<=4.55;d+=.2){
  const x=r.x+d*r.s;
  assert(!world.oldTownBlock(x,oldTown.y+.11,r.z,.26,1.62),r.name+" walkway blocked depth "+d);
 }
 assert(world.oldTownBlock(r.x+r.s*3.9,oldTown.y+.12,r.z+3.72,.26,1.62),r.name+" wall collision");
 const spot={x:r.x+r.s*4.5,y:oldTown.y+.1,z:r.z};
 const at=world.shopAt(spot,store);assert(at?.near&&at.available&&at.room.id===r.id);
 assert(weatherRoofField(world,spot.x,spot.z).below(spot.x,spot.y,spot.z),"shop roof");
 const now=Date.now();assert(takeSupplies(r,store,now));assert.equal(takeSupplies(r,store,now+1),"");
 assert(!world.shopAt(spot,store).available);
}
assert(store.wood>0&&store.arrows>0&&store.cooked>0);
console.log("Original architecture:",structures.length,"distinct structures,",mesh.geometry.attributes.position.count,"vertices; all 11 original doorways, room walls, loot IDs, cooldowns, weather roofs and spawn verified.");
