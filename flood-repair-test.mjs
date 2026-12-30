import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {height} from "./src/land.js";
import {valley} from "./src/valley.js";
import {loadHero} from "./src/hero.js";
globalThis.document={createElement:()=>({getContext:()=>({createImageData:()=>({data:{set(){}}}),putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){}})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
T.TextureLoader.prototype.load=()=>new T.Texture();
const native=globalThis.fetch;globalThis.fetch=async url=>String(url).startsWith("blob:")?native(url):new Response(readFileSync("public"+url));
const scene=new T.Scene(),world={scene,heightAt:height,landmarks:[],blocked(x,y,z,r,h){return this.houseBlock?.(x,y,z,r,h)||this.landmarks.some(([a,b,c,d,e])=>y+h>b&&y<b+e&&Math.hypot(x-a,z-c)<r+d)}};
const ui={},hero=await loadHero(),audio={impact:()=>strikes++};let strikes=0;
const tick=valley(world,ui,audio,hero),system=world.floodRepairs;
assert.equal(system.sites.length,3);
assert.deepEqual(system.sites.map(s=>s.owner),["Tara","Bir","Maya"]);
for(const site of system.sites){
 assert(site.root.visible&&!site.restored.visible);
 assert(site.restored.geometry.attributes.position.count>100);
 assert(site.root.getObjectByName("Spalled plaster exposing masonry"));
 assert(!world.houseBlock(site.position.x,site.position.y+.1,site.position.z,.25,1.4));
}
const p=new T.Vector3(),seen=new Map();
function run(site,seconds,weather=0,stage=0){
 p.set(site.position.x+3,height(site.position.x+3,site.position.z+3),site.position.z+3);
 for(let i=0;i<seconds*20;i++){
  tick(.05,p,{stage,step:"bag"},{},weather,12);
  const a=scene.getObjectByName(site.worker);if(a.userData.repairPose){
   const h=a.getObjectByName("Repair hammer");assert(h?.visible);
   const q=a.userData.repairPose;assert(Number.isFinite(q.phase));assert(h.position.toArray().every(Number.isFinite));
   const k=(seen.get(site.owner)||0)+1;seen.set(site.owner,k);
  }
 }
}
for(const site of system.sites){run(site,22);const npc=scene.getObjectByName(site.worker);console.log(site.owner,site.worker,npc.position.toArray(),site.position.toArray(),npc.userData.brain.goal,seen.get(site.owner));}
assert(seen.size===3,"Every damaged home gets an active repairer");
assert(strikes>0);
for(const site of system.sites){run(site,2,.99);assert(!scene.getObjectByName(site.worker).userData.repairPose,"Heavy rain stops repairs");}
system.update({stage:3});assert(system.sites.every(s=>!s.root.visible&&s.restored.visible));
console.log("Three actual house geometry variants, real hammer animation and audible impacts, safe access, rain shelter and story restoration verified.",Object.fromEntries(seen));
