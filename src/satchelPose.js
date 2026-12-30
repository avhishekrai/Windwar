import * as T from "three";
import {aim} from "./footing.js";
const V=T.Vector3,Q=T.Quaternion,point=b=>b.getWorldPosition(new V()),rotation=b=>b.getWorldQuaternion(new Q());
const ease=T.MathUtils.smoothstep;

// The satchel is on a sloping bank: hold both ankles in world space, lower the
// hips and bend the actual thigh and calf bones toward forward-facing knees.
// No locomotion crouch/stride is played while the character is standing still.
export function satchelPose(hero,world,job,t){
 const b=hero.boneByName,pelvis=b.pelvis;
 const bones=[pelvis,b.spine_01,b.spine_02,...["l","r"].flatMap(s=>[b["thigh_"+s],b["calf_"+s],b["foot_"+s]])];
 const base=bones.map(o=>o.quaternion.clone()),basePos=pelvis.position.clone();
 const forward=new V(0,0,1).applyQuaternion(hero.root.quaternion),right=new V(1,0,0).applyQuaternion(hero.root.quaternion);
 const crouch=ease(t,.28,1.42)*(1-ease(t,1.72,3.48));
 const ground=(x,z)=>world.heightAt(x,z);
 if(!job.feet&&t>=.24){
  job.feet={};
  for(const side of ["l","r"]){
   const foot=b["foot_"+side],ankle=point(foot);
   const toe=point(b["ball_"+side]);
   const heel=ankle.clone().addScaledVector(forward,-.075);
   const slope=Math.atan2(ground(toe.x,toe.z)-ground(heel.x,heel.z),Math.hypot(toe.x-heel.x,toe.z-heel.z));
   const pitch=new Q().setFromAxisAngle(right,-T.MathUtils.clamp(slope,-.45,.45));
   const orientation=pitch.multiply(rotation(foot));
   ankle.y=ground(ankle.x,ankle.z)+.102;
   job.feet[side]={ankle,orientation};
  }
 }
 const lock=ease(t,.24,.64)*(1-ease(t,5.45,6.4));
 const hip=point(pelvis).addScaledVector(forward,-.025*crouch);
 hip.y-=.045*lock+.40*crouch;
 pelvis.position.copy(pelvis.parent.worldToLocal(hip));
 // Distribute the forward hinge through hips and lower back instead of
 // bending the whole torso at just one vertebra.
 for(const [bone,angle] of [[pelvis,.30],[b.spine_01,.48],[b.spine_02,.26]]){
  const axis=right.clone().applyQuaternion(rotation(bone.parent).invert());
  bone.quaternion.premultiply(new Q().setFromAxisAngle(axis,angle*crouch));
 }

 if(job.feet)for(const side of ["l","r"]){
  const upper=b["thigh_"+side],lower=b["calf_"+side],foot=b["foot_"+side];
  const a=point(upper),k=point(lower),raw=point(foot),footRot=rotation(foot);
  // Stable fore-aft balance, slight outward knee tracking, and preserved bone lengths.
  const target=raw.clone().lerp(job.feet[side].ankle,lock),axis=target.clone().sub(a);
  const l1=a.distanceTo(k),l2=k.distanceTo(raw);
  if(l1<.05||l2<.05||axis.lengthSq()<1e-6)continue;
  const d=T.MathUtils.clamp(axis.length(),Math.abs(l1-l2)+.02,l1+l2-.007);axis.normalize();
  const pole=forward.clone().addScaledVector(right,side==="l"?.16:-.16).projectOnPlane(axis).normalize();
  const along=(l1*l1-l2*l2+d*d)/(2*d);
  const knee=a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  aim(upper,lower,knee);aim(lower,foot,a.clone().addScaledVector(axis,d));
  foot.quaternion.copy(rotation(lower).invert().multiply(footRot.slerp(job.feet[side].orientation,lock)));
 }
 return ()=>{pelvis.position.copy(basePos);bones.forEach((o,i)=>o.quaternion.copy(base[i]));}
}