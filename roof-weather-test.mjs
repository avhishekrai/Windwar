import assert from "node:assert/strict";
import * as T from "three";
import {height} from "./src/land.js";
import {valley} from "./src/valley.js";
import {weatherRoofField,registerCampWeatherRoof,shelteredByRoof} from "./src/roofWeather.js";
globalThis.document={getElementById:()=>null};T.TextureLoader.prototype.load=function(u,onLoad){const t=new T.Texture();onLoad?.(t);return t;};
const {precipitation}=await import("./src/weatherEffects.js");
const {clock}=await import("./src/material.js");
import {createSnow} from "./src/alpineSnow.js";
const scene=new T.Scene(),world={scene,heightAt:height,sample:(x,z)=>({h:height(x,z)}),landmarks:[]};
valley(world,{}, {drum(){}});
assert.equal(world.household.doors.length,12);
for(const d of world.household.doors){
 const y=d.house.position.y;
 const f=weatherRoofField(world,d.x,d.z,24);
 for(const [x,z] of [[0,0],[-4.2,0.2],[-3.95,2.6]])assert(f.below(d.x+x,y+.9,d.z+z),d.owner+" room or veranda");
 for(const bed of d.beds)assert(f.below(d.x+bed.x,y+.85,d.z+bed.z),d.owner+" bedroom");
 assert(!f.below(d.x,y+4.5,d.z),"Above roof must receive weather");
}
const pavilion=scene.getObjectByName("Family courtyard shelter");
assert(shelteredByRoof(world,pavilion.position.x,pavilion.position.y+.4,pavilion.position.z));
const camp=new T.Object3D();camp.position.set(80,12,30);camp.rotation.y=Math.PI/3;
let current=null;registerCampWeatherRoof(world,()=>current);
assert(!shelteredByRoof(world,80,13,30));current=camp;
const local=(x,y,z)=>camp.localToWorld(new T.Vector3(x,y,z));
camp.updateMatrixWorld(true);
const inCamp=local(2.15,1.1,1.9),outCamp=local(3.6,1.1,0);
assert(shelteredByRoof(world,inCamp.x,inCamp.y,inCamp.z));assert(!shelteredByRoof(world,outCamp.x,outCamp.y,outCamp.z));
camp.position.x=92;assert(!shelteredByRoof(world,80,13,30));assert(shelteredByRoof(world,92,13,30));
let wet=0;
const hero={visual:{setWetness:(body)=>wet=body},boneByName:{}};
const update=precipitation(world,hero,3),door=world.household.doors[0],p=new T.Vector3(door.x-3.8,door.house.position.y+.16,door.z+.2);
for(let j=0;j<60;j++){clock.value+=.03;const data=update(p,{swim:false},1,.03,false);assert(data.covered);assert.equal(wet,0);}
const rain=scene.getObjectByName("Soft tapered rain particles"),drops=rain.geometry;
const roof=weatherRoofField(world,p.x,p.z,24),a=drops.attributes.dropStart,b=drops.attributes.dropTail;
assert(drops.instanceCount>1000&&drops.instanceCount<4800);
for(let i=0;i<drops.instanceCount;i++)assert(!roof.streak(a.getX(i),a.getY(i),a.getZ(i),b.getX(i),b.getY(i),b.getZ(i)),"rain streak clipping roof");
const splash=scene.getObjectByName("Rain impact crowns and expanding rings");
for(let i=0;i<splash.geometry.drawRange.count;i++){const a=splash.geometry.attributes.position;assert(!roof.below(a.getX(i),a.getY(i),a.getZ(i)),"ground splash inside");}
let outside=new T.Vector3(70,height(70,8),8);
for(let j=0;j<120;j++){clock.value+=.03;assert(!update(outside,{swim:false},1,.03,false).covered);}
assert(wet>.75);let before=wet;
for(let j=0;j<60;j++){clock.value+=.03;update(p,{swim:false},1,.03,false);}
assert(wet<before);
const snowUpdate=createSnow(scene,world);snowUpdate(p,1,1,.05,true,true);
const snow=scene.getObjectByName("World anchored alpine snow flurries"),sp=snow.geometry.attributes.position,sa=snow.geometry.attributes.flakeAlpha;
let covered=0,open=0;for(let i=0;i<snow.geometry.drawRange.count;i++){if(roof.below(sp.getX(i),sp.getY(i),sp.getZ(i))){assert.equal(sa.getX(i),0);covered++;}else if(sa.getX(i)>0)open++;}
assert(covered>0&&open>0);
console.log("12 actual village homes, all bedroom roofs, verandas, pavilion, rotated/dynamic cabin, no indoor rain streaks/splashes, outdoor rain/wetting and snow occlusion passed.",{covered,open,rainDrops:drops.instanceCount});
