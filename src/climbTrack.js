import * as T from "three";
import {suppliedClimbData as data} from "./suppliedClimbData.js";
const {frames,worldNames}=data, Q=T.Quaternion, ease=T.MathUtils.smoothstep;
const mix=T.MathUtils.lerp;

// The source ends standing on a ledge. Crossfade the two alternating
// reaches for the long ascent, then play through the top-out once.
export function climbTrack(hero){
 const joints=(hero.visual?.maps||[]).map(m=>({
  bone:m.src,index:worldNames.indexOf(m.target.name),offset:m.offset.clone().invert()
 })).filter(j=>j.index>=0);
 if(!joints.length)return null;
 const original=new Map(),a=new Q(),b=new Q(),basis=new Q(),parent=new Q(),start=new Q();
 function restore(){for(const [bone,q] of original)bone.quaternion.copy(q);original.clear()}
 function sample(phase,remaining,weight){
  const cycle=T.MathUtils.euclideanModulo(phase/(2*Math.PI),1);
  const top=1-ease(remaining,2.35,3.05);
  const frame=remaining<=2.35?120*(1-Math.max(0,remaining)/2.35):cycle*40;
  const blend=remaining<=2.35?0:Math.max(top,ease(frame,31,40));
  const i=Math.floor(frame),l=frames[i],r=frames[Math.min(120,i+1)],u=frame-i;
  const first=frames[0];
  basis.copy(hero.root.quaternion);
  for(const {bone,index,offset} of joints){
   original.set(bone,bone.quaternion.clone());
   a.fromArray(l.rotations[index]).normalize().slerp(b.fromArray(r.rotations[index]).normalize(),u);
   if(blend)a.slerp(start.fromArray(first.rotations[index]).normalize(),blend);
   bone.parent.getWorldQuaternion(parent).invert();
   a.multiply(offset).premultiply(basis).premultiply(parent);
   bone.quaternion.slerp(a,weight);
  }
  // Travel is controlled by the rope, not the FBX root. Preserve the
  // lateral weight shift and limb paths in metres relative to the hips.
  const value=(x,y,z)=>mix(mix(x,y,u),z,blend)*.001;
  const point=(j,k)=>value(l.points[j][k],r.points[j][k],first.points[j][k]);
  return {point,weight,shift:value(l.hip[0],r.hip[0],first.hip[0])+.07,frame};
 }
 return {restore,sample};
}

/** Same user-supplied Mixamo track on Nims's native Mixamo rig. Quaternions
 * are world-frame orientations; translations remain his own scaled skeleton. */
export function guideClimbTrack(actor,model){
 const bones=worldNames.map(name=>model.getObjectByName(name)),original=new Map();
 const a=new Q(),b=new Q(),basis=new Q(),parent=new Q(),start=new Q();
 let lastFrame=0;
 function restore(){for(const [bone,q] of original)bone.quaternion.copy(q);original.clear();}
 function sample(phase,remaining,weight){
  const cycle=T.MathUtils.euclideanModulo(phase/(2*Math.PI),1),top=1-ease(remaining,2.35,3.05),
   frame=remaining<=2.35?120*(1-Math.max(0,remaining)/2.35):cycle*40,
   blend=remaining<=2.35?0:Math.max(top,ease(frame,31,40)),
   i=Math.floor(frame),l=frames[i],r=frames[Math.min(120,i+1)],u=frame-i;
  lastFrame=frame;basis.copy(actor.quaternion);
  for(let j=0;j<bones.length;j++){
   const bone=bones[j];if(!bone)continue;
   original.set(bone,bone.quaternion.clone());
   a.fromArray(l.rotations[j]).normalize().slerp(b.fromArray(r.rotations[j]).normalize(),u);
   if(blend)a.slerp(start.fromArray(frames[0].rotations[j]).normalize(),blend);
   bone.parent.getWorldQuaternion(parent).invert();
   a.premultiply(basis).premultiply(parent);
   bone.quaternion.slerp(a,weight);
  }
 }
 return {restore,sample,get frame(){return lastFrame}};
}
