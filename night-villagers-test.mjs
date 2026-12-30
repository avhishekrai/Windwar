import assert from "node:assert/strict";
import * as T from "three";
import {height} from "./src/land.js";
import {valley} from "./src/valley.js";
import {shelteredByRoof} from "./src/roofWeather.js";
const world={scene:new T.Scene(),heightAt:height,landmarks:[],blocked(x,y,z,r,h){return this.houseBlock?.(x,y,z,r,h)||this.familyRoofBlock?.(x,y,z,r,h)||this.landmarks.some(([a,b,c,d,e])=>y+h>b&&y<b+e&&Math.hypot(x-a,z-c)<r+d)}};
const ui={},tick=valley(world,ui,{drum:()=>true});
const p=new T.Vector3(-1.3,height(-1.3,-38),-38),story={stage:0,step:"bag"};
const npc=n=>world.scene.getObjectByName(n);
function sim(n,hour,weather=0){for(let i=0;i<n;i++)tick(.05,p,story,{},weather,hour);}
sim(600,16);assert(!npc("Dipa").userData.sleeping);
sim(700,18.5);
for(const n of ["Dipa","Kaji","Lakpa","Nawang"]){
 const a=npc(n);assert(a.userData.sleeping,n+" is resting before dark");
 assert.equal(a.userData.brain.goal,"sleep");
 assert(shelteredByRoof(world,a.position.x,a.position.y+.2,a.position.z),n+" sheltered");
}
sim(650,22);
for(const n of ["Dipa","Kaji","Lakpa","Nawang"])assert(npc(n).userData.sleeping);
sim(850,8);
assert(!npc("Dipa").userData.sleeping&&!npc("Kaji").userData.sleeping);
assert(!npc("Lakpa").userData.sleeping&&!npc("Nawang").userData.sleeping);
console.log("Both shrine attendants in beds by dusk and both repair workers resting on sheltered veranda seats. Night and next-morning wake schedules verified.");
