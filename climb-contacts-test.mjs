import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {createHash} from "node:crypto";
import {height} from "./src/land.js";
import {climbTrack} from "./src/climbTrack.js";
import {suppliedClimbData} from "./src/suppliedClimbData.js";
import {AXE_GRIP,AXE_PICK,ropeAt,ropeSpans,routeFrame,makeClimbContacts,alignClimbTorso,settleClimbPhase} from "./src/climbContacts.js";
import {tool} from "./src/everest.js";
import {guideClimb} from "./src/guideClimb.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{
 const b=fs.readFileSync("public/"+String(url).substring(1));
 return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
const {loadHero}=await import("./src/hero.js");
assert.equal(suppliedClimbData.sha256,"5eef20abee633b7933d99d90f00ab205081e7e37d80221a383e956667750be83");
if(fs.existsSync(suppliedClimbData.source)) assert.equal(suppliedClimbData.sha256,createHash("sha256").update(fs.readFileSync(suppliedClimbData.source)).digest("hex"));
const scene=new T.Scene(),world={scene,sample:(x,z)=>({h:height(x,z)})},hero=await loadHero(),b=hero.boneByName;
scene.add(hero.root);hero.syncVisual();
const axe=tool(scene),track=climbTrack(hero),
 contacts=makeClimbContacts(world,hero.root,{axe,mesh:hero.visual.mesh,arms:["l","r"].map(s=>["upperarm","lowerarm","hand"].map(n=>b[n+"_"+s])),legs:["l","r"].map(s=>["thigh","calf","foot","ball"].map(n=>b[n+"_"+s])),setGrip:(i,n)=>hero.setVisualGrip(i?"r":"l",n)});
const glb=fs.readFileSync("public/nims.glb"),{scene:model}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),"");
const guide=new T.Group();scene.add(guide);guide.add(model);model.scale.setScalar(.00945);
const rig=guideClimb(world,guide,model);
const p=v=>new T.Vector3(...v),delta=.018,N=140;
let max={rope:0,pick:0,sole:0,palm:0},tested=0,samples=0,frames=new Set(),guideFrames=new Set(),support=0;
const posture={Kiran:[],Nims:[]};const point=b=>b.getWorldPosition(new T.Vector3());
function inspectPosture(name,lookup,frame,r){
 const hips=point(lookup("Hips")),neck=point(lookup("Neck")),torso=neck.clone().sub(hips);
 for(const side of ["Left","Right"]){
  const a=point(lookup(side+"UpLeg")),b=point(lookup(side+"Leg")),c=point(lookup(side+"Foot"));
  const knee=b.clone().sub(a).angleTo(c.clone().sub(b))*180/Math.PI;
  const lift=c.y-a.y,reach=c.clone().sub(a).dot(frame.forward),forward=torso.dot(frame.forward);
  posture[name].push({knee,lift,reach,forward,lean:Math.atan2(forward,torso.y)*180/Math.PI,planted:r.boots[side==="Left"?0:1].planted});
 }
}
function summarize(name){
 const list=posture[name],planted=list.filter(x=>x.planted),quantile=(a,k,q)=>a.map(x=>x[k]).sort((x,y)=>x-y)[Math.floor((a.length-1)*q)];
 assert(quantile(planted,"knee",.9)<110,"planted knee should not fold into an extreme squat");assert(quantile(planted,"lift",.9)<-.35,"planted ankles must remain below the hips");assert(quantile(planted,"lean",.1)>10,"torso should lean into the mountain rather than sit back");
 console.log(name+" posture",{sampleCount:planted.length,kneeMedian:quantile(planted,"knee",.5),knee90:quantile(planted,"knee",.90),knee99:quantile(planted,"knee",.99),hipFootMedian:quantile(planted,"lift",.5),hipFoot90:quantile(planted,"lift",.9),lean10:quantile(planted,"lean",.1),lean50:quantile(planted,"lean",.5),lean90:quantile(planted,"lean",.9)});
}
const started=performance.now();const cont={Kiran:[],Nims:[]};function continuity(a,b,n){const d=(x,y)=>p(x).distanceTo(p(y));cont[n].push([d(a.leftPalm,b.leftPalm),d(a.axePick,b.axePick),d(a.boots[0].point,b.boots[0].point),d(a.boots[1].point,b.boots[1].point)]);}
function inspect(r,actualRight,actualLeft,axeObj){
 tested++;
 assert([r.ropeError,r.axeError,r.footError,r.axeGripError].every(Number.isFinite));
 max.rope=Math.max(max.rope,r.ropeError);
 max.sole=Math.max(max.sole,r.footError);
 // Actual visible palm and shaft, not a driver wrist origin or intended target.
 const palmError=actualRight.distanceTo(axeObj.localToWorld(AXE_GRIP.clone()));
 max.palm=Math.max(max.palm,palmError,actualLeft.distanceTo(p(r.leftPalm)));
 assert(palmError<.006,"shaft must stay across actual hand");
 if(r.axePlanted){samples++;const pick=axeObj.localToWorld(AXE_PICK.clone());max.pick=Math.max(max.pick,Math.abs(pick.y-height(pick.x,pick.z)));}
 const plantedBoots=r.boots.filter(boot=>boot.planted).length;
 if(plantedBoots===2&&r.axePlanted)support++;
 if(!r.axePlanted)assert(plantedBoots===2,"axe transfer may not coincide with lifting a boot");
}
for(const span of ropeSpans)for(const dir of [1,-1]){
 contacts.reset();rig.clear();
 let phase=0,prev=null,prevG=null;
 for(let i=0;i<N;i++){
  const s=(dir>0?span[0]+.45:span[1]-.45)+i*delta*dir,frame=routeFrame(s);
  const ground=height(frame.p.x,frame.p.z),grade=(height(frame.p.x,frame.p.z-.2)-height(frame.p.x,frame.p.z+.2))/.4;
  phase+=delta*Math.hypot(1,grade)*Math.PI/.36;
  hero.root.position.set(frame.p.x,ground,frame.p.z);hero.root.rotation.y=frame.yaw;
  track.restore();hero.animate("idle",1/60);
  const neutral=b.pelvis.quaternion.clone();const motion=track.sample(phase,Math.max(0,frame.p.z+1325),.93);frames.add(Math.floor(motion.frame));
  const hip=b.pelvis.position.clone();b.pelvis.quaternion.slerp(neutral,.74);b.pelvis.position.x+=.048*Math.sin(phase);
  b.pelvis.position.y-=.04;alignClimbTorso(b.spine_01,b.neck_01,frame,grade,1);
  const r=contacts.solve({s,phase,moving:true,direction:dir,sourceWeight:.93});
  hero.syncVisual();
  if(prev) continuity(prev,r,"Kiran");prev=r;
  inspect(r,hero.visual.palm("r"),hero.visual.palm("l"),axe);inspectPosture("Kiran",name=>hero.visual.lookup[name],frame,r);
  b.pelvis.position.copy(hip);track.restore();
  guide.position.set(frame.p.x,ground,frame.p.z);guide.rotation.y=frame.yaw;
  rig.animate({slope:grade,delta,waiting:false});
  const g=guide.userData.climbContacts;if(prevG)continuity(prevG,g,"Nims");prevG=g;guideFrames.add(Math.floor(g.sourceFrame));
  const left=model.getObjectByName("mixamorigLeftHand"),right=model.getObjectByName("mixamorigRightHand");
  inspect(g,right.localToWorld(new T.Vector3(0,.101/.00945,.039/.00945)),left.localToWorld(new T.Vector3(0,.101/.00945,.039/.00945)),rig.axe);inspectPosture("Nims",name=>model.getObjectByName("mixamorig"+name),frame,g);
  rig.undo();
 }
}
for(const [n,list] of Object.entries(cont)){const q99=Array.from({length:4},(_,i)=>{const values=list.map(x=>x[i]).sort((a,b)=>a-b);return values[Math.floor(.99*values.length)];});console.log(n,"contact frame travel p99",q99);assert(q99[0]<.20&&q99[1]<.25&&q99.slice(2).every(x=>x<.27),"limb contacts should not snap across the rock");}for(const cycle of [.08,.3,.58,.83]){let p=cycle*2*Math.PI;for(let i=0;i<60;i++)p=settleClimbPhase(p,1/60);assert(Math.abs(p-settleClimbPhase(p,.01))<1e-8,"settles into a stable stance");}summarize("Kiran");summarize("Nims");console.log({max,tested,plantedPickFrames:samples,support,sourceFrames:frames.size,guideFrames:guideFrames.size,elapsedMs:Math.round(performance.now()-started)});
assert(frames.size>=20&&guideFrames.size>=20,"same supplied reference runs on both characters");
assert(samples>tested*.64&&support>tested*.08,"sufficient planted pick and double support");
assert(max.rope<.11,"rope hand contact");
assert(max.pick<.035,"ice axe pick must enter the terrain surface");
assert(max.sole<.065,"both planted boot soles must reach surface");
console.log("Actual Kiran and Nims rigs verified on each technical pitch, ascending and descending, supplied FBX frame progression, three-point contact.");
