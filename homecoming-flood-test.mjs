import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {height,waterLevel} from "./src/land.js";
import {aftermath,satchel,recoveryScene} from "./src/flood.js";
import {strand,home,expedition,key} from "./src/kirat.js";
import {loadHero} from "./src/hero.js";
import {plantFeet} from "./src/footing.js";
import {palmInHand} from "./src/rowingGrip.js";
import {openingFrame,openingScenes} from "./src/opening.js";
globalThis.document={createElement:()=>({getContext:()=>({createImageData:()=>({data:{set(){}}}),putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){}})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
T.TextureLoader.prototype.load=()=>new T.Texture();
const fetchNative=globalThis.fetch;
globalThis.fetch=async url=>String(url).startsWith("blob:")?fetchNative(url):new Response(readFileSync("public"+url));
const scene=new T.Scene(),world={scene,heightAt:height,sample:(x,z)=>({h:height(x,z)}),blocked:()=>false};
assert(height(...strand)>waterLevel(...strand)); // shoreline stands just above water
assert(height(strand[0],strand[1]-1)<0);
const houses=[[8,-25],[-9,-12],[-9,-107],[-246,-236]].map(([x,z])=>({x,z,house:new T.Group()}));
const flood=aftermath(world,houses);
assert.equal(flood.userData.stains.length,3);
assert(flood.userData.stains.every(s=>s.children.length===7));
const texture=flood.userData.stains[0].children[0].material.map;
assert(texture.image.data.some((v,i)=>i%4===3&&v>80));
assert(texture.image.data.some((v,i)=>i%4===3&&v===0));
const geometry=flood.children[0].geometry;geometry.computeBoundingBox();assert(geometry.boundingBox.min.z<-116&&geometry.boundingBox.max.z>-12);
const hero=await loadHero();scene.add(hero.root);hero.root.position.set(strand[0],height(...strand),strand[1]+1.0);
const camera=new T.PerspectiveCamera(56,1,.1,4000),bag=satchel();scene.add(bag);
const ui={boat:{aboard:false}},recovery=recoveryScene(world,hero,ui,camera,bag);
const mockStorage=new Map();const story=expedition({getItem:k=>mockStorage.get(k),setItem:(k,v)=>mockStorage.set(k,v)},{spend:()=>true});
const boat={aboard:false,root:{position:new T.Vector3()}};
let complete=0;
let maxSlip=0,maxGround=0,maxGrip=0,maxPelvis=0;
const position=name=>hero.boneByName[name].getWorldPosition(new T.Vector3());
function tick(count){
 const anchors={};let lastPelvis=null;
 for(let i=0;i<count;i++){
  ui.restorePose();hero.animate("idle",.05);
  assert(!ui.chore?.crouch,"stationary recovery must not run the locomotion crouch");
  plantFeet(hero,world,{dt:.05,clip:"idle",moving:false});
  hero.root.updateWorldMatrix(true,true);
  if(recovery.update(.05,story.state.step)){complete++;story.act("KeyY");story.update(.05,hero.root.position,boat,{});}
  hero.syncVisual();
  assert([...bag.position.toArray(),...bag.quaternion.toArray()].every(Number.isFinite));
  if(!ui.chore?.satchel)continue;
  const t=ui.chore.t,pelvis=position("pelvis");
  if(lastPelvis)maxPelvis=Math.max(maxPelvis,pelvis.distanceTo(lastPelvis));
  lastPelvis=pelvis;
  if(t>=.75&&t<=5.35)for(const side of ["l","r"]){
   const ankle=position("foot_"+side),toe=position("ball_"+side),knee=position("calf_"+side),hip=position("thigh_"+side);
   anchors[side]??=ankle.clone();
   maxSlip=Math.max(maxSlip,anchors[side].distanceTo(ankle));
   maxGround=Math.max(maxGround,Math.abs(ankle.y-height(ankle.x,ankle.z)-.102),Math.abs(toe.y-height(toe.x,toe.z)-.024));
   if(t>=1.45&&t<=1.75){
    const angle=hip.clone().sub(knee).angleTo(ankle.clone().sub(knee));
    assert(angle>.85&&angle<1.4,"natural bent knee angle");
   }
  }
  if(t>=1.50&&t<1.6||t>=1.95&&t<5.55)
   maxGrip=Math.max(maxGrip,hero.boneByName.hand_r.localToWorld(palmInHand("r")).distanceTo(bag.localToWorld(new T.Vector3(0,.43,0))));
 }
}
recovery.begin();assert(ui.chore?.satchel);hero.root.position.copy(ui.chore.goal);hero.root.rotation.y=ui.chore.yaw;tick(30);recovery.cancel();assert.equal(complete,0);assert.equal(story.state.step,"bag");
recovery.begin();hero.root.position.copy(ui.chore.goal);hero.root.rotation.y=ui.chore.yaw;tick(140);assert.equal(complete,1);assert.equal(story.state.step,"aama");assert(bag.visible&&bag.userData.strap.visible);
assert(maxSlip<.025&&maxGround<.025&&maxGrip<.025&&maxPelvis<.045, JSON.stringify({maxSlip,maxGround,maxGrip,maxPelvis}));
console.log("Satchel planted-shoe and hand contact errors (metres):", {maxSlip,maxGround,maxGrip,maxPelvis});
for(const clip of ["idle","walk","run"]){
 for(let i=0;i<30;i++){
  ui.restorePose();hero.animate(clip,.033);hero.root.rotation.y+=.06;
  hero.root.updateWorldMatrix(true,true);recovery.update(.033,"aama");
  const strap=bag.userData.strap;
  assert(strap.geometry.attributes.position.array.every(Number.isFinite));
  const shoulder=bag.localToWorld(strap.userData.path.points[5].clone());
  assert(shoulder.distanceTo(position("upperarm_r"))<.21,"Strap follows the moving shoulder");
  assert(bag.position.distanceTo(position("pelvis"))<.45,"Bag stays at the hip");
 }
}
hero.root.position.set(home[0],height(...home),home[1]+1);
story.act("KeyY");const end=story.update(.05,hero.root.position,boat,{});assert(end.complete&&end.mission.id==="return");assert.equal(story.state.step,"build");
const aama=new T.Group();aama.position.set(home[0],height(...home),home[1]);
const insert=openingFrame(openingScenes.homecoming,14.5,world,hero,aama);assert.equal(insert.label,"BAJE’S SATCHEL");assert(insert.focus.y<hero.root.position.y+1.4);
console.log("Verified actual shore placement, debris trail, exterior-only mud watermark, cancellable satchel pickup, carried bag, return objective and cinematic insert.");
