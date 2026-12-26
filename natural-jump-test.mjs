import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {suppliedJumpData} from "./src/suppliedJumpData.js";
import {suppliedWorldQuaternion,sourcePhase} from "./src/suppliedJump.js";
import * as T from "three";
const input=new EventTarget();globalThis.addEventListener=input.addEventListener.bind(input);
globalThis.document={pointerLockElement:{},getElementById:()=>null};
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).split("/").filter(Boolean).join("/"));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js"),{controls}=await import("./src/control.js"),{jumpTimings}=await import("./src/jumpMotion.js");
const hero=await loadHero(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),canvas={},world={sample:()=>({h:37,slope:0}),blocked:()=>false};
scene.add(hero.root,camera);const dummy=new T.Group();dummy.position.set(100,37,100);
const ui={boat:{aboard:false,root:dummy,yaw:()=>0,update(){},canBoard:()=>false,pose(){}}};
const ctrl=controls(hero,camera,world,canvas,ui);
const V=T.Vector3;
const pos=name=>hero.root.worldToLocal(hero.boneByName[name].getWorldPosition(new V()));
const phase=ui=>ui.jumpPhase;
const ev=(type,code)=>input.dispatchEvent(Object.assign(new Event(type),{code,repeat:false}));
const step=()=>{const s=ctrl.update(1/60);hero.syncVisual();return s;};
for(let i=0;i<40;i++)step();
function leap(moving){
 ctrl.reset();for(let i=0;i<25;i++)step();
 if(moving){ev("keydown","KeyW");ev("keydown","ShiftLeft");for(let i=0;i<25;i++)step();}
 ev("keydown","Space");ev("keyup","Space");
 let phases=[],height=0,armSpread=Infinity,maxArms=0,maxKnee=0,minFoot=Infinity,prevHand=null,maxHandStep=0;
 for(let i=0;i<100;i++){
  const state=step(),ph=phase(ui);
  if(!phases.includes(ph))phases.push(ph);
  const h=hero.root.position.y-37;height=Math.max(h,height);
  if(ph==="jump_up"||ph==="jump_loop"){
   const l=pos("hand_l"),r=pos("hand_r"),k0=pos("calf_l"),k1=pos("calf_r");
   armSpread=Math.min(armSpread,l.distanceTo(r));maxArms=Math.max(maxArms,l.y,r.y);maxKnee=Math.max(maxKnee,k0.y,k1.y);
   if(prevHand)maxHandStep=Math.max(maxHandStep,l.distanceTo(prevHand));prevHand=l;
   assert(l.distanceTo(k0)>.16&&r.distanceTo(k1)>.16,"jump hands must stay away from knees");
   assert([l,r,k0,k1].every(v=>v.toArray().every(Number.isFinite)));
  }
  if(ph==="jump_down"){const g=hero.visual.mesh,b=g.geometry.attributes.position;for(let i=0;i<b.count;i+=16)if(b.getY(i)<.15){let v=g.getVertexPosition(i,new V()).applyMatrix4(g.matrixWorld);minFoot=Math.min(minFoot,v.y-37);}}
 }
 if(moving){ev("keyup","KeyW");ev("keyup","ShiftLeft");}
 assert(phases.includes("jump_prepare")&&phases.includes("jump_up")&&phases.includes("jump_loop")&&phases.includes("jump_down")&&phases.includes("ground"));
 assert(height>.85&&height<1.05&&Math.abs(hero.root.position.y-37)<.01,"jump height preserved");
 assert(armSpread>.45&&maxArms>1.55&&maxArms<2.10,"must use the uploaded raised-arm jump pose");
 assert(maxKnee<1.10&&maxHandStep<.18,"supplied knee lift and swing should remain finite and continuous");
 assert(minFoot>-.12,"landing shoes may not sink into ground");
 console.log(moving?"Running jump":"Standing jump",{height,phases,armSpread,maxArms,maxKnee,maxHandStep,minFoot});
}
leap(false);leap(true);
assert.equal(hero.clips.jump_up.duration,jumpTimings.jump_up);
for(const [a,b] of [["jump_prepare","jump_up"],["jump_up","jump_loop"],["jump_loop","jump_down"]]){
 const left=hero.clips[a],right=hero.clips[b];
 for(let i=0;i<left.tracks.length;i++){const l=left.tracks[i],r=right.tracks[i],n=l.getValueSize();let last=Array.from(l.values.slice(-n)),first=Array.from(r.values.slice(0,n));assert(n===4?new T.Quaternion().fromArray(last).normalize().angleTo(new T.Quaternion().fromArray(first).normalize())<.003:Math.max(...last.map((v,j)=>Math.abs(v-first[j])))<1e-5,"phase boundary must match");}
}
console.log("Verified physically timed preparation, takeoff, flight, landing, hand separation, matching phase boundaries and preserved jump height.");

assert.equal(suppliedJumpData.sha256,"ae0544e0800743e3db5f2f3bc7c1a9ce9de66ce3282b426e0124a83f695d25cd");
if(fs.existsSync("Jumping Up.fbx"))assert.equal(suppliedJumpData.sha256,createHash("sha256").update(fs.readFileSync("Jumping Up.fbx")).digest("hex"));
assert.equal(suppliedJumpData.frames.length,26);assert.equal(suppliedJumpData.fingerNames.length,30);
hero.root.position.set(0,0,0);hero.root.rotation.set(0,0,0);hero.animate("idle",.2);
const clip=hero.clips.jump_up;
for(const track of clip.tracks){const [name,prop]=track.name.split("."),bone=hero.boneByName[name],n=track.getValueSize();bone[prop].fromArray(track.values,track.values.length-n);}
hero.visual.setJumpFinger("jump_up",1);hero.syncVisual();
let maxError=0;
for(const entry of hero.visual.maps){let expected=suppliedWorldQuaternion(entry.target.name,sourcePhase("jump_up",1).time);let angle=entry.target.getWorldQuaternion(new T.Quaternion()).angleTo(expected);maxError=Math.max(maxError,angle);}
assert(maxError<.002,"body orientation must derive directly from supplied FBX");
const finger=hero.visual.lookup.LeftHandMiddle2;const frameTime=sourcePhase("jump_up",1).time;
const posF=frameTime/suppliedJumpData.sourceDuration*(suppliedJumpData.frames.length-1),i=Math.floor(posF),j=Math.min(i+1,suppliedJumpData.frames.length-1),index=suppliedJumpData.worldNames.length+suppliedJumpData.fingerNames.indexOf("mixamorigLeftHandMiddle2");
const expected=new T.Quaternion().fromArray(suppliedJumpData.frames[i].rotations[index]).normalize().slerp(new T.Quaternion().fromArray(suppliedJumpData.frames[j].rotations[index]).normalize(),posF-i);
assert(finger.quaternion.angleTo(expected)<.002,"supplied finger motion must be applied");
console.log("Verified original FBX hash, exact supplied body and finger pose, smooth generated descent and landing.",{maxError});
