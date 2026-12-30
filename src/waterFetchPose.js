import * as T from "three";
import {aim} from "./footing.js";
const V=T.Vector3,Q=T.Quaternion,point=b=>b.getWorldPosition(new V()),rotation=b=>b.getWorldQuaternion(new Q()),ease=T.MathUtils.smoothstep;
// A stationary water scoop, not a paused crouching walk. Save each local
// transform and plant both shoes against the real workstation ground.
export function waterFetchPose(hero,world,job,t){
 const b=hero.boneByName,pelvis=b.pelvis,root=hero.root;
 const bones=[pelvis,b.spine_01,b.spine_02,...["l","r"].flatMap(s=>[b["thigh_"+s],b["calf_"+s],b["foot_"+s]])];
 const saved=bones.map(o=>o.quaternion.clone()),base=pelvis.position.clone();
 const front=job.dir,right=new V(front.z,0,-front.x);
 const bend=ease(t,.28,1.65)*(1-ease(t,2.65,3.62));
 const lock=ease(t,.12,.44)*(1-ease(t,3.86,4.46));
 if(!job.feet&&t>=.12){
  job.feet={};
  for(const side of ["l","r"]){
   const ankle=point(b["foot_"+side]);
   const toe=point(b["ball_"+side]);const heel=ankle.clone().addScaledVector(front,-.075);
   const g=(x,z)=>world.heightAt(x,z);
   const slope=Math.atan2(g(toe.x,toe.z)-g(heel.x,heel.z),Math.hypot(toe.x-heel.x,toe.z-heel.z));
   ankle.y=g(ankle.x,ankle.z)+.102;
   const orientation=new Q().setFromAxisAngle(right,-T.MathUtils.clamp(slope,-.45,.45)).multiply(rotation(b["foot_"+side]));
   job.feet[side]={ankle,orientation};
  }
 }
 // Slight backwards sitting action balances the forward shoulder reach.
 const hip=point(pelvis).addScaledVector(front,-.025*bend);hip.y-=.080*lock+.305*bend;
 pelvis.position.copy(pelvis.parent.worldToLocal(hip));
 for(const [bone,angle] of [[pelvis,.24],[b.spine_01,.42],[b.spine_02,.30]]){
  const axis=right.clone().applyQuaternion(rotation(bone.parent).invert());
  bone.quaternion.premultiply(new Q().setFromAxisAngle(axis,angle*bend));
 }
 if(job.feet)for(const side of ["l","r"]){
  const thigh=b["thigh_"+side],calf=b["calf_"+side],foot=b["foot_"+side];
  const a=point(thigh),k=point(calf),raw=point(foot),rot=rotation(foot);
  const target=raw.clone().lerp(job.feet[side].ankle,lock),axis=target.clone().sub(a);
  const l1=a.distanceTo(k),l2=k.distanceTo(raw);
  if(l1<.05||l2<.05||axis.lengthSq()<1e-6)continue;
  const d=T.MathUtils.clamp(axis.length(),Math.abs(l1-l2)+.02,l1+l2-.007);axis.normalize();
  const pole=front.clone().addScaledVector(right,side==="l"?.16:-.16).projectOnPlane(axis).normalize();
  const along=(l1*l1-l2*l2+d*d)/(2*d);
  const knee=a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  aim(thigh,calf,knee);aim(calf,foot,a.clone().addScaledVector(axis,d));
  foot.quaternion.copy(rotation(calf).invert().multiply(rot.slerp(job.feet[side].orientation,lock)));
 }
 return ()=>{pelvis.position.copy(base);bones.forEach((o,i)=>o.quaternion.copy(saved[i]));}
}
export function scoopTarget(root,site,dir,t){
 const up=new V(0,1,0),side=new V(dir.z,0,-dir.x);
 // Reposition at basin lip height before lowering. The pail passes through
 // the opening, not through the masonry side. Its bottom dips below the real
 // .482m surface and its mouth is ~4cm underwater.
 const carry=root.clone().addScaledVector(dir,.36).addScaledVector(side,.035).addScaledVector(up,.68);
 const above=site.clone().addScaledVector(dir,-.18).addScaledVector(up,.63);
 const immersed=site.clone().addScaledVector(dir,-.18).addScaledVector(up,.188);
 const over=ease(t,.27,1.02)*(1-ease(t,3.05,3.9));
 const dip=ease(t,1.02,1.74)*(1-ease(t,2.4,3.05));
 return carry.lerp(above,over).lerp(immersed,dip);
}
export function vesselHandle(side){
 const x=side==="l"?.065:-.065;
 const y=.197+.17*Math.sqrt(1-(x/.155)**2);
 const tangent=new V(1,-.17*x/(.155**2*Math.sqrt(1-(x/.155)**2)),0).normalize();
 return {anchor:new V(x,y,0),tangent};
}
