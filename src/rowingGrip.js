
import * as T from "three";
import {aim} from "./footing.js";
const V=T.Vector3,Q=T.Quaternion;
const position=b=>b.getWorldPosition(new V());
const orientation=b=>b.getWorldQuaternion(new Q());
// On this rig, the left hand extends along +X and the right along -X.
// The handle lies across the palm, with thumbs pointing towards the centre.
export function palmInHand(side,out=new V()){
  const s=side==="l"?1:-1;
  return out.set(s*.106,s*.051,0);
}
// Aim the forearm at the wooden shaft, then roll the fist around it.
// The elbow has one free swivel. Use it to reduce lateral wrist deviation.
export function solveToolGrip(b,side,target,shaft,root){
 const sign=side==="l"?1:-1,upper=b["upperarm_"+side],fore=b["lowerarm_"+side],hand=b["hand_"+side];
 const shoulder=position(upper),axis=target.clone().sub(shoulder),length=axis.length();
 axis.normalize();
 const l1=fore.position.length(),l2=hand.position.length(),reach=.091,depth=.031;
 const lower=Math.hypot(l2+reach,depth),d=T.MathUtils.clamp(length,Math.abs(lower-l1)+.001,l1+lower-.001);
 const along=(l1*l1-lower*lower+d*d)/(2*d),radius=Math.sqrt(Math.max(0,l1*l1-along*along));
 const center=shoulder.clone().addScaledVector(axis,along);
 const normal=shaft.clone().normalize();
 const pole=new V(sign*.94,-.64,-.67).applyQuaternion(orientation(root)).projectOnPlane(axis).normalize();
 const cross=normal.clone().projectOnPlane(axis);
 const lean=target.clone().sub(center).dot(normal);
 // Minimize the shaft-parallel displacement between elbow and wrist while
 // keeping each elbow on its natural side of the body.
 for(let i=0;i<5;i++){
  const off=lean-radius*pole.dot(cross);
  pole.addScaledVector(cross,off*1.75).normalize();
 }
 const joint=center.addScaledVector(pole,radius);
 const grip=shoulder.clone().addScaledVector(axis,d);
 const toward=grip.clone().sub(joint).normalize();
 const tilt=normal.dot(toward);
 normal.addScaledVector(toward,-tilt*.68).normalize();
 const finger=toward.clone().projectOnPlane(normal).normalize().applyAxisAngle(normal,-Math.atan2(depth,l2+reach));
 const curl=normal.clone().cross(finger).normalize();
 const rot=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(finger.multiplyScalar(sign),curl.multiplyScalar(sign),normal));
 const offset=new V(sign*reach,sign*depth,0);
 const wrist=grip.clone().sub(offset.clone().applyQuaternion(rot));
 aim(upper,fore,joint);
 aim(fore,hand,wrist);
 hand.quaternion.copy(orientation(hand.parent).invert().multiply(rot));
 hand.updateWorldMatrix(true,false);
 return hand.localToWorld(offset);
}
function handOrientation(side,target,shoulder,shaft,root){
  const s=side==="l"?1:-1;
  const z=shaft.clone().normalize();
  const direction=target.clone().sub(shoulder).projectOnPlane(z);
  if(direction.lengthSq()<1e-6)
    direction.set(0,-.45,1).applyQuaternion(root.getWorldQuaternion(new Q())).projectOnPlane(z);
  const x=direction.normalize().multiplyScalar(s);
  const y=z.clone().cross(x).normalize();
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
export function solveOarGrip(b,side,target,shaft,root){
  const upper=b["upperarm_"+side],elbow=b["lowerarm_"+side],hand=b["hand_"+side];
  const shoulder=position(upper),rot=handOrientation(side,target,shoulder,shaft,root);
  const grip=palmInHand(side);
  const wristGoal=target.clone().sub(grip.clone().applyQuaternion(rot));
  const axis=wristGoal.clone().sub(shoulder);
  const l1=elbow.position.length(),l2=hand.position.length();
  const d=T.MathUtils.clamp(axis.length(),Math.abs(l1-l2)+.001,l1+l2-.001);
  axis.normalize();
  const sideSign=side==="l"?1:-1;
  const pole=new V(sideSign*.82,-.46,-.72).applyQuaternion(root.getWorldQuaternion(new Q())).projectOnPlane(axis);
  if(pole.lengthSq()<1e-5)pole.set(sideSign,0,0).applyQuaternion(root.getWorldQuaternion(new Q())).projectOnPlane(axis);
  pole.normalize();
  const u=(l1*l1-l2*l2+d*d)/(2*d);
  const joint=shoulder.clone().addScaledVector(axis,u).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-u*u)));
  aim(upper,elbow,joint);
  aim(elbow,hand,shoulder.clone().addScaledVector(axis,d));
  hand.quaternion.copy(orientation(hand.parent).invert().multiply(rot));
  hand.updateWorldMatrix(true,false);
  return hand.localToWorld(grip);
}
// Create an optional finger curl on the existing skinned hand vertices.
// The original face, wrist, arm, bones, UVs and other clip poses remain intact.
export function installRowingCurl(geo,bones,boneByName) {
  const pos=geo.attributes.position,skin=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;
  const original=pos.array,posed=new Float32Array(original),delta=new Float32Array(original.length);
  const hands=["l","r"].map(side=>{
    const bone=boneByName["hand_"+side];
    return {side,s:side==="l"?1:-1,index:bones.indexOf(bone),matrix:bone.matrixWorld.clone(),inverse:bone.matrixWorld.clone().invert()};
  });
  const p=new V(),v=new V();
  for(let i=0;i<pos.count;i++){
    for(const h of hands){
      let weight=0;
      for(let k=0;k<4;k++)if(skin.array[4*i+k]===h.index)weight+=weights.array[4*i+k];
      if(weight<.60)continue;
      p.fromBufferAttribute(pos,i).applyMatrix4(h.inverse);
      const u=h.s*p.x,w=h.s*p.y,z=h.s*p.z;
      if(u<=.094)continue;
      const curl=T.MathUtils.clamp((u-.094)/.037,0,2.2);
      const thumb=T.MathUtils.smoothstep(z,-.065,-.035);
      const amount=T.MathUtils.smoothstep(weight,.60,.96)*(.38+.62*thumb);
      const curvedU=.094+.037*Math.sin(curl);
      const curvedY=w+.037*(1-Math.cos(curl));
      v.set(h.s*T.MathUtils.lerp(u,curvedU,amount),h.s*T.MathUtils.lerp(w,curvedY,amount),p.z).applyMatrix4(h.matrix);
      v.toArray(posed,i*3);
      break;
    }
  }
  for(let i=0;i<delta.length;i++)delta[i]=posed[i]-original[i];
  const temp=new T.BufferGeometry();
  temp.setAttribute("position",new T.BufferAttribute(posed,3));temp.setIndex(geo.index);temp.computeVertexNormals();
  const n=geo.attributes.normal.array,nn=temp.attributes.normal.array,nd=new Float32Array(n.length);
  for(let i=0;i<n.length;i++)nd[i]=nn[i]-n[i];
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[new T.BufferAttribute(delta,3)];
  geo.morphAttributes.normal=[new T.BufferAttribute(nd,3)];
  temp.dispose();
}
export function rowingInputs(keys,active=true){
  if(!active)return [0,0];
  const thrust=Number(keys.has("KeyW"))-Number(keys.has("KeyS"));
  const steer=Number(keys.has("KeyA"))-Number(keys.has("KeyD"));
  if(!steer)return [thrust,thrust];
  // Boat port is negative X and starboard positive X. An outside-oar stroke
  // produces the requested yaw, including when going astern.
  if(!thrust)return steer>0?[0,1]:[1,0];
  const inside=.16;
  if(thrust>0)return steer>0?[inside,1]:[1,inside];
  return steer>0?[-1,-inside]:[-inside,-1];
}
export function strokeAngles(i,phase,drive){
  const sign=i?1:-1,power=Math.abs(drive);
  const recovery=Math.max(0,Math.sin(phase));
  return [
    .44*recovery*power,
    -sign*(.085+.49*Math.cos(phase)*drive),
    -sign*(.135+power*(.14-.185*Math.sin(phase)))
  ];
}
