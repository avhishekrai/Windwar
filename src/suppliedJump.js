
import * as T from "three";
import {suppliedJumpData as data} from "./suppliedJumpData.js";
const V=T.Vector3,Q=T.Quaternion;
const ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
const names=[...data.worldNames,...data.fingerNames],indices=new Map(names.map((n,i)=>[n,i]));
const takeoff=.49,upper=.72,apex=data.sourceDuration;
export const suppliedJumpSource=data.source;
export function sourcePhase(phase,t){
 t=T.MathUtils.clamp(t,0,1);
 if(phase==="jump_prepare")return {time:takeoff*t,weight:ease(t,0,.16)};
 if(phase==="jump_up")return {time:T.MathUtils.lerp(takeoff,upper,t),weight:1};
 if(phase==="jump_loop")return {time:T.MathUtils.lerp(upper,apex,Math.min(t/.26,1)),weight:1-ease(t,.26,1)};
 return {time:0,weight:0};
}
function framesAt(t){let f=T.MathUtils.clamp(t/data.sourceDuration,0,1)*(data.frames.length-1),i=Math.floor(f),j=Math.min(i+1,data.frames.length-1);return [data.frames[i],data.frames[j],f-i];}
function sampleQ(a,b,k,t,out=new Q()){return out.fromArray(a.rotations[k]).normalize().slerp(new Q().fromArray(b.rotations[k]).normalize(),t);}
export function suppliedWorldQuaternion(name,t){const [a,b,f]=framesAt(t);return sampleQ(a,b,indices.get(name),f);}
const hipAt=t=>{let [a,b,f]=framesAt(t);return new V().fromArray(a.hip).lerp(new V().fromArray(b.hip),f);};
export function importedJumpClips(bones,idle,visual,natural){
 const map=visual.maps,initial=bones.map(b=>b.quaternion.clone()),pelvis=map.find(m=>m.target.name==="mixamorigHips").src,initialHip=pelvis.position.clone();
 const idleTracks=new Map(idle.tracks.map(t=>[t.name,t]));
 const idleQs=bones.map(b=>new Q().fromArray(idleTracks.get(b.name+".quaternion").values).normalize());
 const idleHip=new V().fromArray(idleTracks.get("pelvis.position").values);
 const indexByBone=new Map(bones.map((b,i)=>[b,i]));
 const targetIdx=map.map(m=>({m,k:indices.get(m.target.name),offset:m.offset.clone().invert()}));
 if(targetIdx.some(x=>x.k===undefined))throw Error("Supplied jump skeleton does not match playable rig");
 const driverFoot=["foot_l","foot_r"].map(n=>bones.find(b=>b.name===n));
 const neutralSource=hipAt(0),launchSource=hipAt(takeoff),groundAt=data.frames[0].foot;
 const inverse=new Q(),desired=new Q(),other=new Q();
 function restoreIdle(){bones.forEach((b,i)=>b.quaternion.copy(idleQs[i]));pelvis.position.copy(idleHip);}
 restoreIdle();const idleFoot=Math.min(...driverFoot.map(b=>b.getWorldPosition(new V()).y));
 function sourcePose(t,weight=1){
  restoreIdle();const [a,b,f]=framesAt(t),h=new V().fromArray(a.hip).lerp(new V().fromArray(b.hip),f);
  // The game moves the player through the air. Strip the clip's vertical
  // root travel after push-off so the jump is not applied twice.
  const rise=t>takeoff?Math.max(0,h.y-launchSource.y):0;
  const ratio=.00975;
  pelvis.position.set(idleHip.x+(h.x-neutralSource.x)*ratio*weight,idleHip.y+(h.y-neutralSource.y-rise)*ratio*weight,idleHip.z+(h.z-neutralSource.z)*ratio*weight);
  for(const {m,k,offset} of targetIdx){
    sampleQ(a,b,k,f,desired).multiply(offset);
    m.src.parent.getWorldQuaternion(inverse).invert();desired.premultiply(inverse);
    m.src.quaternion.copy(desired);
    m.src.updateWorldMatrix(false,false);
  }
  if(weight<1)for(let i=0;i<bones.length;i++){other.copy(bones[i].quaternion);bones[i].quaternion.copy(idleQs[i]).slerp(other,weight);}
  // Preserve the original bend and foot contact while the clip is grounded.
  // Driver and Mixamo limb lengths differ, so align the lowest ankle.
  const contact=1-ease(t,takeoff,takeoff+.070);
  if(contact>.001){
   const groundY=idleFoot+Math.min(.024,Math.max(0,(T.MathUtils.lerp(a.foot,b.foot,f)-groundAt)*ratio));
   const low=Math.min(...driverFoot.map(b=>b.getWorldPosition(new V()).y));
   pelvis.position.y+=(groundY-low)*contact*weight;
  }
 }
 const fall=natural.jump_loop;
 const fallHip=new V().fromArray(fall.tracks[0].values,fall.tracks[0].values.length-3);
 const fallQs=bones.map((b,i)=>{let track=fall.tracks[i+1];return new Q().fromArray(track.values,track.values.length-4).normalize();});
 const out={};
 for(const phase of ["jump_prepare","jump_up","jump_loop"]){
  const duration=natural[phase].duration,frames=Math.ceil(duration*60)+1,times=[],positions=[],rotations=bones.map(()=>[]);
  for(let i=0;i<frames;i++){
    const t=i/(frames-1),s=sourcePhase(phase,t);
    if(phase==="jump_loop"&&t>.26){
      sourcePose(apex,1);const blend=1-s.weight;
      pelvis.position.lerp(fallHip,blend);for(let j=0;j<bones.length;j++)bones[j].quaternion.slerp(fallQs[j],blend);
    }else sourcePose(s.time,s.weight);
    times.push(t*duration);positions.push(...pelvis.position.toArray());bones.forEach((b,j)=>rotations[j].push(...b.quaternion.toArray()));
  }
  out[phase]=new T.AnimationClip(phase,duration,[new T.VectorKeyframeTrack("pelvis.position",times,positions),...bones.map((b,j)=>new T.QuaternionKeyframeTrack(b.name+".quaternion",times,rotations[j]))]);
 }
 bones.forEach((b,i)=>b.quaternion.copy(initial[i]));pelvis.position.copy(initialHip);
 return out;
}
const fingerQ=new Q();
export function applyImportedJumpFingers(lookup,phase,t,grip,row){
 if(row)return;
 const s=sourcePhase(phase,t);
 if(s.weight<.001)return;
 const [a,b,f]=framesAt(s.time);
 for(const n of data.fingerNames){
  const bone=lookup[n.replace(/^mixamorig/,"")];if(!bone)continue;
  const side=n.includes("Left")?"l":"r",weight=s.weight*(1-ease(grip[side]||0,.04,.50));if(weight<=.001)continue;
  sampleQ(a,b,indices.get(n),f,fingerQ);bone.quaternion.slerp(fingerQ,weight);
 }
}
