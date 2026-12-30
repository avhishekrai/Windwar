import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {loadHero} from "./src/hero.js";
import {woodWater,woodYield,woodRespawn,waterCapacity,waterFill,workSites} from "./src/woodWater.js";
globalThis.document={createElement:()=>({getContext:()=>({createImageData:()=>({data:{set(){}}}),putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){}})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
T.TextureLoader.prototype.load=()=>new T.Texture();
const fetchNative=globalThis.fetch;
globalThis.fetch=async url=>String(url).startsWith("blob:")?fetchNative(url):new Response(readFileSync("public"+url));
let now=100000;Date.now=()=>now;
const hero=await loadHero(),scene=new T.Scene();scene.add(hero.root);
const world={scene,landmarks:[],heightAt:()=>30.5,sample:()=>({h:30.5,slope:0}),blocked(x,y,z,r,h){return this.landmarks.some(([a,b,c,rad,size])=>Math.hypot(x-a,z-c)<r+rad&&y+h>b&&y<b+size)}};
const p=hero.root.position,ui={equip:0,missionGather(n,k){assert.equal(k,"wood");assert.equal(n,woodYield);gather+=n}};
let gather=0,saves=0,notices=[];
const store={wood:14,axe:true};
const game=woodWater(world,hero,ui,store,()=>saves++,s=>notices.push(s));
assert.equal(store.water,0);assert.equal(game.stations.length,16);assert.equal(world.landmarks.length,16);assert(world.woodWaterClear(9.5,-7.5));assert(!world.woodWaterClear(3,-10));
assert.equal(game.begin("Other"),false);
p.set(0,30.5,0);game.begin("Digit4");assert.equal(ui.chore,undefined);
const east=game.stations.find(s=>s.id==="village-east");
function start(code,site){p.set(site.p.x,30.5,site.p.z+1.8);game.update(.01,true);assert.ok(ui.woodWaterHint.includes(code==="Digit4"?"Chop":"Fetch"));assert.equal(game.begin(code),true);assert.ok(ui.chore?.woodWater);p.copy(ui.chore.goal);hero.root.rotation.y=ui.chore.yaw;}
function frames(n){for(let i=0;i<n;i++){ui.restorePose();hero.animate(ui.chore?.crouch?"crouch_fwd_l":"idle",.05);hero.root.updateWorldMatrix(true,true);game.update(.05,true);hero.root.updateWorldMatrix(true,true);hero.syncVisual();
 const job=ui.chore;
 if(job?.started&&job.kind!=="water"&&job.t>.38&&job.t<job.end-.43){
  const tool=scene.getObjectByName(job.kind==="stone"?"Mining pickaxe":"Woodcutting axe");
  for(const side of ["l","r"]){
   const lookup=hero.visual.lookup,label=side==="l"?"Left":"Right",hand=lookup[label+"Hand"];
   const arm=hand.getWorldPosition(new T.Vector3()).sub(lookup[label+"ForeArm"].getWorldPosition(new T.Vector3()));
   const angle=arm.angleTo(new T.Vector3(0,1,0).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion())));
   assert(angle<.56,"Wrist should follow the forearm during work");
   const palm=tool.worldToLocal(hero.visual.palm(side));
   assert(Math.hypot(palm.x,palm.z)<.013,"Both hands must close on the wooden handle");
   assert(side==="l"?palm.y>.16&&palm.y<.38:Math.abs(palm.y)<.01,"Maintain hand spacing below the blade");
  }
 }
 for(const bone of Object.values(hero.boneByName))assert.ok(bone.quaternion.toArray().every(Number.isFinite));}}
start("Digit4",east);frames(35);assert.ok(scene.getObjectByName("Woodcutting axe").visible);assert.equal(store.wood,14);game.cancel();assert.equal(store.wood,14);assert.equal(ui.chore,null);
start("Digit4",east);frames(120);assert.equal(store.wood,14+woodYield);assert.equal(gather,woodYield);assert.equal(saves,1);assert.ok(east.split.visible);assert.equal(store.woodCutAt[east.id],now+woodRespawn);
game.begin("Digit4");assert.equal(ui.chore,null);assert.equal(store.wood,20);
now+=woodRespawn+1;start("Digit4",east);frames(120);assert.equal(store.wood,26);
const well=game.stations.find(s=>s.id==="village");
start("Digit5",well);frames(45);assert.ok(scene.getObjectByName("Water collection vessel").visible);assert.equal(store.water,0);game.cancel();assert.equal(store.water,0);
start("Digit5",well);frames(100);assert.equal(store.water,waterFill);
start("Digit5",well);frames(100);assert.equal(store.water,waterCapacity);assert.equal(saves,4);
game.begin("Digit5");assert.equal(ui.chore,null);
const stranger={kind:"other"};ui.chore=stranger;game.cancel();assert.equal(ui.chore,stranger);
ui.chore=null;store.water=0;start("Digit5",well);ui.chore=stranger;game.update(.1,true);assert.equal(ui.chore,stranger);assert.equal(store.water,0);
ui.chore=null;ui.missionGather=(n,k)=>assert.equal(n,k==="wood"?6:4);
function work(site){
 p.copy(site.p);p.z+=1.8;game.update(.01,true);game.begin("KeyG");
 assert(ui.chore);p.copy(ui.chore.goal);hero.root.rotation.y=ui.chore.yaw;
}
for(const kind of ["stone","wood"]){
 const key=kind==="wood"?"axe":"pickaxe";
 delete store[key];store[kind]=0;
 const target=game.stations.find(s=>s.kind===kind&&s!==east);
 work(target);frames(20);game.cancel();assert(!store[key]);
 work(target);frames(68);assert(store[key]);assert.equal(store[kind],0);
 work(target);frames(50);game.cancel();assert.equal(store[kind],0);
 work(target);frames(120);assert.equal(store[kind],kind==="stone"?4:6);
 assert(target.split.visible);
}
assert.deepEqual(workSites.wood[0],["village-east",9.5,-7.5]);assert.deepEqual(workSites.water[0],["village",6,-14.5]);
console.log("Woodcutting: three strokes and visible axe, +6 wood, mission tally, cooldown and no duplicate awards; fetching: animated container, +4 units capped at 8; path, cancellation and ownership verified.");