
import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {rowingInputs,palmInHand} from "./src/rowingGrip.js";
import {createBoatWake} from "./src/boatWake.js";
const K=(...keys)=>new Set(keys);
assert.deepEqual(rowingInputs(K("KeyW")),[1,1]);
assert.deepEqual(rowingInputs(K("KeyS")),[-1,-1]);
assert.deepEqual(rowingInputs(K("KeyA")),[0,1]);
assert.deepEqual(rowingInputs(K("KeyD")),[1,0]);
assert.deepEqual(rowingInputs(K("KeyW","KeyA")),[.16,1]);
assert.deepEqual(rowingInputs(K("KeyS","KeyA")),[-1,-.16]);
assert.deepEqual(rowingInputs(K("KeyA"),false),[0,0]);
T.TextureLoader.prototype.load=function(){return new T.Texture()};
globalThis.fetch=async(url)=>{
 const file=fs.readFileSync("public/"+String(url).replace(/^\//,""));
 return {ok:true,arrayBuffer:async()=>file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength)};
};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}
})})};
const {loadHero}=await import("./src/hero.js");
const {rowboat}=await import("./src/rowboat.js");
const hero=await loadHero(),scene=new T.Scene();scene.add(hero.root);
const world={scene,sample:()=>({h:-3,slope:0}),blocked:()=>false,
 waterSurface:{heightAt:()=>0,buoyancy:()=>({heave:0,pitch:0,roll:0})}};
const boat=rowboat(world,hero);boat.aboard=true;hero.setRowGrip(true);
let skin;hero.root.traverse(o=>{if(o.name==="Body3")skin=o});
assert.equal(skin.morphTargetInfluences[0],1);
assert.ok(skin.geometry.morphAttributes.position[0].array.some(x=>Math.abs(x)>.008),"finger curl missing");
let t=0,maxError=0,errors=[];
function advance(keys,seconds,photo=false){
 const n=Math.round(seconds*60);
 for(let k=0;k<n;k++){
  t+=1/60;boat.update(1/60,t,keys,photo);hero.animate("idle",1/60);boat.pose();
  for(let i=0;i<2;i++){const e=boat.gripError(i);if(e>maxError){maxError=e;errors=[t,keys.size,i,e];}}
 }
}
advance(K(),.5); const idleYaw=boat.yaw();
advance(K("KeyW"),3);
assert(boat.speed()>1.3);
assert(Math.abs(boat.yaw()-idleYaw)<.001);
const leftStart=boat.yaw();advance(K("KeyA"),2);
assert(boat.yaw()>leftStart+.7);
assert(boat.rowingPower(0)<.01&&boat.rowingPower(1)>.95);
const rightStart=boat.yaw();advance(K("KeyD"),2);
assert(boat.yaw()<rightStart-.7);
assert(boat.rowingPower(0)>.95&&boat.rowingPower(1)<.01);
const reverseStart=boat.yaw();advance(K("KeyS","KeyA"),2);
assert(boat.yaw()>reverseStart+.5);
advance(K("KeyS"),3);assert(boat.speed() < -1.3);
advance(K(),1);assert(boat.rowingPower()<.005);
console.log("Maximum palm to handle error:", (maxError*100).toFixed(2),"cm",errors);
assert(maxError<.025,"hand reaches should match the oar grip, not float away");
hero.setRowGrip(false);assert.equal(skin.morphTargetInfluences[0],0);
const w=createBoatWake(),br=new T.Group(),mock={root:br,aboard:true,yaw:()=>0,speed:()=>0,rowingPower:i=>i===1?1:0,oarBladePosition:(i,p)=>p.set(i?2:-2,-.1,0)};
w.update(mock,0);mock.oarBladePosition=(i,p)=>p.set(i?2:-2,.4,0);w.update(mock,.1);
mock.oarBladePosition=(i,p)=>p.set(i?2:-2,-.1,0);w.update(mock,.2);
assert(w.ripples.some(v=>v.w>0&&v.x>0));assert(!w.ripples.some(v=>v.w>0&&v.x<0),"inactive port oar creates splash");
console.log("Verified closed-hand morph, exact handle alignment across all strokes, independent left/right steering and single-oar wake contact.");

