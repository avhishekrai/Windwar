import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {height} from "./src/land.js";
import {plantFeet,clearFooting} from "./src/footing.js";
import {vesselHandle} from "./src/waterFetchPose.js";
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
// Real terrain and visible imported Mixamo hands, not only placeholder prop.
// One measured fill per accessible side at every source; backstone side is
// deliberately not a legal approach, and inventory cannot double-award.
const terrainScene=new T.Scene();terrainScene.add(hero.root);
const terrainWorld={scene:terrainScene,landmarks:[],heightAt:height,sample(x,z){return {h:height(x,z),slope:Math.hypot(height(x+.3,z)-height(x,z),height(x,z+.3)-height(x,z))/.3};},blocked(x,y,z,r,h){return this.landmarks.some(([a,b,c,rad,size])=>Math.hypot(x-a,z-c)<r+rad&&y+h>b&&y<b+size);}};
const terrainUi={equip:0},terrainStore={water:0},terrainGame=woodWater(terrainWorld,hero,terrainUi,terrainStore,()=>{},()=>{});
const actualVessel=terrainScene.getObjectByName("Water collection vessel");
let maxHand=0,maxShoe=0,maxMotion=0,minDepth=Infinity,sourceCount=0;
for(const source of terrainGame.stations.filter(s=>s.kind==="water")){
 for(const angle of [0,Math.PI/2,-Math.PI/2]){
  terrainStore.water=0;
  p.set(source.p.x+Math.sin(angle)*1.65,0,source.p.z+Math.cos(angle)*1.65);p.y=height(p.x,p.z);
  terrainGame.update(.01,true);assert(terrainGame.begin("Digit5"));
  const job=terrainUi.chore;assert(job,"Open-side path to "+source.id);
  p.copy(job.goal);hero.root.rotation.y=job.yaw;clearFooting(hero);let prev=null;
  for(let i=0;i<95;i++){
   terrainUi.restorePose();hero.animate("idle",.05);hero.root.updateWorldMatrix(true,true);
   plantFeet(hero,terrainWorld,{dt:.05,clip:"idle",moving:false});
   terrainGame.update(.05,true);hero.root.updateWorldMatrix(true,true);hero.syncVisual();
   if(!terrainUi.chore)break;
   assert(!job.crouch,"Never use a frozen walking clip while scooping");
   if(job.t>.4&&job.t<4.03){
    for(const side of ["r","l"])maxHand=Math.max(maxHand,actualVessel.worldToLocal(hero.visual.palm(side)).distanceTo(vesselHandle(side).anchor));
    if(prev)maxMotion=Math.max(maxMotion,actualVessel.position.distanceTo(prev));
    prev=actualVessel.position.clone();
   }
   if(job.t>.7&&job.t<3.8){
    for(const side of ["r","l"])maxShoe=Math.max(maxShoe,hero.boneByName["foot_"+side].getWorldPosition(new T.Vector3()).distanceTo(job.feet[side].ankle));
   }
   if(job.t>1.80&&job.t<2.35){
    minDepth=Math.min(minDepth,source.p.y+.482-(actualVessel.position.y+.25));
    assert(Math.hypot(actualVessel.position.x-source.p.x,actualVessel.position.z-source.p.z)<.285,"Vessel enters circular basin");
    assert(source.ripple.visible,"Ripples follow real vessel contact");
   }
  }
  assert.equal(terrainStore.water,waterFill,"Successful physical immersion yields water");assert.equal(terrainUi.chore,null);assert(!actualVessel.visible);
  sourceCount++;
 }
 terrainStore.water=0;p.set(source.p.x,height(source.p.x,source.p.z-1.65),source.p.z-1.65);
 terrainGame.update(.01,true);terrainGame.begin("Digit5");assert.equal(terrainUi.chore,null,"No vessel clipping through bronze spout/backstone");
}
assert.equal(sourceCount,9);
assert(maxHand<.004,"Visible palms stay on the curved handle, got "+maxHand);
assert(maxShoe<.045,"Planted shoes stay on sloped ground, got "+maxShoe);
assert(maxMotion<.065,"No vessel teleport between frames, got "+maxMotion);
assert(minDepth>.01,"Rim must be underwater at all three sources, got "+minDepth);
console.log("Water fetch physical contact:",{sourceCount,maxHand,maxShoe,maxMotion,minDepth});
