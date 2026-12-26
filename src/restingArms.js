import * as T from "three";
// Relax the shoulder girdle rather than lifting the arms out in a stiff A-pose.
// All adjustments are world-aligned relative to the character, and are applied
// only to the unarmed standing animation (never to prop/rowing/climbing IK).
const axisZ=new T.Vector3(0,0,1),axisX=new T.Vector3(1,0,0),forward=new T.Vector3(),right=new T.Vector3(),parentQ=new T.Quaternion(),inverseQ=new T.Quaternion(),turn=new T.Quaternion(),rootQ=new T.Quaternion(),wristLocal=new T.Vector3(),shoulderLocal=new T.Vector3(),hipsLocal=new T.Vector3();
function twist(bone,axis,angle){
 if(!bone?.parent)return;
 bone.parent.getWorldQuaternion(parentQ);
 turn.setFromAxisAngle(axis,angle);
 bone.quaternion.premultiply(inverseQ.copy(parentQ).invert().multiply(turn).multiply(parentQ));
 bone.updateWorldMatrix(false,true);
}
export function relaxIdleArms(hero,weight){
 if(weight<.001||hero.visual?.appearance==="original")return;
 hero.root.getWorldQuaternion(rootQ);forward.copy(axisZ).applyQuaternion(rootQ);right.copy(axisX).applyQuaternion(rootQ);
 for(const [side,sign] of [["l",1],["r",-1]]){
  const clavicle=hero.boneByName?.["clavicle_"+side],upper=hero.boneByName?.["upperarm_"+side],fore=hero.boneByName?.["lowerarm_"+side];
  const wrist=hero.boneByName?.["hand_"+side],hips=hero.boneByName?.pelvis;
  if(!upper||!wrist||!hips)continue;
  // Infer the relaxed starting pose before correcting the shoulder girdle.
  const local=(b,v)=>hero.root.worldToLocal(b.getWorldPosition(v));
  const original=local(wrist,wristLocal).clone(),centre=local(hips,hipsLocal).x;
  twist(clavicle,forward,-sign*.085*weight);
  // Lower the collarbones, then find a narrower but collision-safe wrist
  // position using the actual rig rather than a fixed outward arm angle.
  // Set the forward wrist to the outside/front of the trouser pocket.
  twist(fore,right,-.035*weight);
  let w=local(wrist,wristLocal),o=local(upper,shoulderLocal);
  const wantedZ=Math.max(original.z+.020,.175);
  const zAngle=T.MathUtils.clamp((wantedZ-w.z)/Math.max(.35,o.y-w.y),-.12,.22);
  twist(upper,right,-zAngle*weight);
  w=local(wrist,wristLocal);o=local(upper,shoulderLocal);
  const desired=centre+sign*.280;
  const xAngle=T.MathUtils.clamp((desired-w.x)/Math.max(.35,o.y-w.y),-.23,.23);
  twist(upper,forward,xAngle*weight);
 }
}
