
import * as T from "three";
const V=T.Vector3,Q=T.Quaternion,X=new V(1,0,0);
const p=b=>b.getWorldPosition(new V()),q=b=>b.getWorldQuaternion(new Q());
const smooth=t=>t*t*(3-2*t);
function turn(b,delta){const parent=q(b.parent);b.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));}
function aim(b,end,goal){const a=p(b),from=p(end).sub(a).normalize(),to=goal.clone().sub(a).normalize();if(from.lengthSq()>.1&&to.lengthSq()>.1)turn(b,new Q().setFromUnitVectors(from,to));}
function setWorld(b,rotation){b.quaternion.copy(q(b.parent).invert().multiply(rotation));}
function reach(upper,mid,end,goal,wanted,weight){
 const origin=p(upper),oldMid=p(mid),axis=goal.clone().sub(origin);
 const a=p(mid).distanceTo(origin),b=p(end).distanceTo(p(mid));
 const d=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.018,a+b-.009);
 if(a<.04||b<.04||axis.lengthSq()<1e-8)return;
 axis.normalize();
 const u=(a*a-b*b+d*d)/(2*d);
 const oldPole=oldMid.clone().sub(origin).addScaledVector(axis,-oldMid.clone().sub(origin).dot(axis));
 const pole=wanted.clone().addScaledVector(axis,-wanted.dot(axis));
 if(pole.lengthSq()<1e-6)pole.set(0,0,1);
 pole.normalize();
 if(oldPole.lengthSq()>.00003){oldPole.normalize();if(oldPole.dot(pole)>.10)pole.lerp(oldPole,(1-weight)*.85).normalize();}
 const joint=origin.clone().addScaledVector(axis,u).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-u*u)));
 aim(upper,mid,joint);aim(mid,end,origin.clone().addScaledVector(axis,d));
}
// Parameters: dip/shift hips, torso pitch, hand outward/rise/forward offset,
// left/right ankle lift and forward offset, toe angle and pose strength.
const neutral=[0,0,0,0,0,0,0,0,0,0,0,0];
const gather=[-.092,-.032,.18,.028,.01,-.095,0,0,0,0,0,1];
const push=[.013,0,-.025,.052,.185,.195,.035,.02,.015,-.035,.14,1];
const lift=[-.014,0,.06,.052,.070,.132,.115,.055,.075,-.065,.13,1];
const float=[-.026,0,.085,.057,.035,.082,.16,.10,.135,-.075,.10,1];
const fall=[-.005,0,.045,.044,.015,.063,.035,.021,.075,.045,.06,1];
const land=[-.112,-.016,.18,.050,.062,.15,0,0,.02,.02,0,1];
const recover=[-.026,0,.035,.030,.025,.04,0,0,0,0,0,.45];
const curves={
 jump_prepare:{duration:.34,keys:[[0,neutral],[1,gather]]},
 jump_up:{duration:.225,keys:[[0,gather],[.68,push],[1,lift]]},
 jump_loop:{duration:.475,keys:[[0,lift],[.34,float],[.72,float.map((v,i)=>i===11?v:v*.70+fall[i]*.30)],[1,fall]]},
 jump_down:{duration:.30,keys:[[0,fall],[.26,land],[.76,recover],[1,neutral]]},
};
function sample(keys,t){let i=1;while(i<keys.length-1&&t>keys[i][0])i++;const [a,left]=keys[i-1],[b,right]=keys[i],s=smooth(T.MathUtils.clamp((t-a)/(b-a),0,1));return left.map((v,j)=>T.MathUtils.lerp(v,right[j],s));}
export const jumpTimings=Object.fromEntries(Object.entries(curves).map(([k,v])=>[k,v.duration]));
export function naturalJumpClips(bones,idle){
 const joints=Object.fromEntries(bones.map(b=>[b.name,b]));
 const basePose=bones.map(b=>b.quaternion.clone()),baseHip=joints.pelvis.position.clone();
 const quatTracks=new Map(idle.tracks.filter(t=>t.name.endsWith(".quaternion")).map(t=>[t.name.split(".")[0],t]));
 const positionTrack=idle.tracks.find(t=>t.name==="pelvis.position");
 const idleQ=bones.map(b=>quatTracks.has(b.name)?new Q().fromArray(quatTracks.get(b.name).values).normalize():b.quaternion.clone());
 const idleHip=positionTrack?new V().fromArray(positionTrack.values):baseHip.clone();
 function restoreIdle(){for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(idleQ[i]);joints.pelvis.position.copy(idleHip);}
 restoreIdle();
 const starts={};
 for(const side of ["l","r"])starts[side]={hand:p(joints["hand_"+side]),foot:p(joints["foot_"+side]),footQ:q(joints["foot_"+side])};
 function pose(params){
  restoreIdle();const [drop,shift,lean,spread,rise,forward,liftL,liftR,frontL,frontR,toe,strength]=params;
  if(strength<.0001)return;
  joints.pelvis.position.y+=drop;
  joints.pelvis.position.z+=shift;
  if(joints.spine_03)turn(joints.spine_03,new Q().setFromAxisAngle(X,lean));
  if(joints.neck_01)turn(joints.neck_01,new Q().setFromAxisAngle(X,-lean*.52));
  for(const side of ["l","r"]){
   const sign=side==="l"?1:-1,start=starts[side],name=n=>joints[n+"_"+side];
   const wrist=start.hand.clone().add(new V(sign*spread,rise+sign*.012*strength,forward+sign*.026*strength));
   // The elbows stay outward/back, rather than lifting both hands together
   // in front of the knees. Preserve the idle local wrist articulation.
   reach(name("upperarm"),name("lowerarm"),name("hand"),wrist,new V(sign*.22,-.10,-1),strength);
   const ankle=start.foot.clone().add(new V(sign*.014*strength,side==="l"?liftL:liftR,side==="l"?frontL:frontR));
   reach(name("thigh"),name("calf"),name("foot"),ankle,new V(sign*.065,0,1),strength);
   setWorld(name("foot"),new Q().setFromAxisAngle(X,toe).multiply(start.footQ));
  }
 }
 const out={};
 for(const [name,{duration,keys}] of Object.entries(curves)){
  const frames=Math.max(3,Math.ceil(duration*60)+1),times=[],hips=[],rot=bones.map(()=>[]);
  for(let i=0;i<frames;i++){
   const t=i/(frames-1);pose(sample(keys,t));times.push(t*duration);hips.push(...joints.pelvis.position.toArray());
   bones.forEach((b,k)=>rot[k].push(...b.quaternion.toArray()));
  }
  out[name]=new T.AnimationClip(name,duration,[new T.VectorKeyframeTrack("pelvis.position",times,hips),...bones.map((b,i)=>new T.QuaternionKeyframeTrack(b.name+".quaternion",times,rot[i]))]);
 }
 for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(basePose[i]);joints.pelvis.position.copy(baseHip);
 return out;
}
