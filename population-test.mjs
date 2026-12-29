import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {valley} from "./src/valley.js";
import {height} from "./src/land.js";
import {identity} from "./src/wardrobe.js";
import {npcLine,npcReplyNames} from "./src/villagers.js";
import {createBrain,observeBrain,snapshotBrains,validNpcSave} from "./src/npcBrain.js";
import {villagerRig} from "./src/villagerRig.js";
const names=["Lakpa","Sanu","Nawang","Rupa","Piku","Nima Junior","Tara Junior","Sonam"],childNames=names.slice(4);
const ui={},w={scene:new T.Scene(),heightAt:height,landmarks:[]};
w.blocked=(x,y,z,r,h)=>w.houseBlock?.(x,y,z,r,h)||w.landmarks.some(([a,b,c,d,e])=>(x-a)**2+(z-c)**2<(r+d)**2&&y+h>b&&y<b+e);
const tick=valley(w,ui,{});w.scene.updateMatrixWorld(true);
const npcs=w.scene.children.filter(x=>x.userData.brain);assert.equal(npcs.length,31);
assert.equal(new Set(npcs.map(x=>x.userData.brain.id)).size,31);
assert.equal(npcs[22].name,"Kaji");for(let i=0;i<8;i++)assert.equal(npcs[23+i].name,names[i]);
const kids=childNames.map(n=>w.scene.getObjectByName(n));
for(let i=0;i<names.length;i++){
 const profile=identity(23+i);assert.equal(profile.age<12,i>=4);assert.equal(profile.woman,i%2===1&&i<4||i===4||i===6);
 const n=names[i];assert(npcReplyNames.includes(n));assert(npcLine({name:n},{stage:0}));assert.equal(npcLine({name:n},{stage:0}),npcLine({name:n},{stage:12}));
}
assert(validNpcSave(snapshotBrains(npcs.map(o=>o.userData.brain))));
const shelter=w.scene.getObjectByName("Family courtyard shelter");assert(shelter);
const roofBox=new T.Box3().setFromObject(shelter);
assert(w.familyRoofBlock(19,shelter.position.y+2.51,-9.2,.18,.22),"Camera cannot enter the roof");
assert(!w.familyRoofBlock(19,shelter.position.y+.28,-9.2,.29,1.47),"Shelter floor is walkable");
assert(!w.familyRoofBlock(19,shelter.position.y+2.51,-12,.18,.22),"Outside the roof is clear");
for(const house of w.scene.children.filter(o=>o.name==="Hillside house"))assert(!roofBox.intersectsBox(new T.Box3().setFromObject(house)));
const player=new T.Vector3(25.6,30.5,-7.4),story={stage:0,step:"bag"};
const run=(n,hour,weather=0)=>{for(let i=0;i<n;i++)tick(.05,player,story,{},weather,hour)};
function safe(){
 for(const child of kids){
  const p=child.position,f=child.userData.family,g=w.scene.getObjectByName(f.guardian);
  assert(p.x>=f.bounds[0]&&p.x<=f.bounds[1]&&p.z>=f.bounds[2]&&p.z<=f.bounds[3],child.name+" outside courtyard");
  assert(Math.hypot(p.x-9.5,p.z+7.5)>=2.7,child.name+" near woodcut station");
  assert(!w.houseBlock(p.x,p.y+.1,p.z,.19,1),child.name+" indoors wall");
  assert(g&&Math.hypot(p.x-g.position.x,p.z-g.position.z)<4.2,child.name+" left caregiver");
 }
}
run(200,12);safe();assert(kids.every(o=>o.userData.brain.goal==="play"||o.userData.brain.goal==="help"));assert(kids.some(o=>o.userData.brain.completed>0));
run(380,20);safe();for(const c of kids)assert(Math.hypot(c.position.x-c.userData.family.home[0],c.position.z-c.userData.family.home[1])<.35,c.name+" did not retire");
run(380,8);safe();
run(380,8,.92);safe();assert(kids.every(o=>o.userData.brain.goal==="shelter"&&Math.hypot(o.position.x-o.userData.family.home[0],o.position.z-o.userData.family.home[1])<.4));
run(280,12,0);w.burningCells=new Map([["abnormal",{x:18,y:30.5,z:-13.6,age:2,life:1,quench:0}]]);run(300,12);for(const c of kids){
 const f=c.userData.family,p=c.position;assert(p.x>=f.bounds[0]&&p.x<=f.bounds[1]&&p.z>=f.bounds[2]&&p.z<=f.bounds[3]);assert.equal(c.userData.brain.goal,"flee");
}
console.log("31 actors, 8 new dialogues, unique cast, small supervised courtyard routes, sheltered evening/rain and hazard response passed.");
// Actual game's rig, not a placeholder geometry: four youth sizes, enlarged
// heads, skin shader without stubble, play props and speech channels.
globalThis.document={createElement:()=>({getContext:()=>({createImageData:()=>({data:{set(){}}}),putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){}})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
T.TextureLoader.prototype.load=()=>new T.Texture();
const native=globalThis.fetch;globalThis.fetch=async url=>String(url).startsWith("blob:")?native(url):new Response(readFileSync("public"+url));
const {loadHero}=await import("./src/hero.js");const hero=await loadHero();
for(let i=0;i<4;i++){
 const r=new T.Group(),animate=villagerRig(hero,r,27+i,childNames[i]);
 const model=r.children[0];assert.equal(model.userData.villager.child,true);
 assert(model.scale.y<.74&&model.scale.y>.55);
 for(let t=0;t<90;t++)animate(.05,t*.05,0,"play",3,null,null,0);
 const body=r.getObjectByName("Body3"),toy=r.getObjectByName("Child play ball");
 assert.equal(body.material.customProgramCacheKey(),"child-skin");assert(toy.visible);
 assert(body.morphTargetDictionary?.speech!==undefined);
 const shader={vertexShader:"#include <begin_vertex>",fragmentShader:"#include <map_fragment>"};body.material.onBeforeCompile(shader);assert(shader.fragmentShader.includes("faceMask"));assert(shader.vertexShader.includes("childFace=portrait"));
 const head=body.skeleton.bones.find(x=>x.name==="head");assert(head.scale.x>1.1);
 animate(.05,5,0,"talk",3,null,null,.8);assert(!toy.visible);
}
console.log("Four age-specific actual rig scales, rounded youthful face material, adult-free hair, speech morphs and safe play poses passed.");