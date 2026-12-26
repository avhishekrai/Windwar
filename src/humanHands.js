import * as T from "three";
// Shape the original T-pose hand in its own anatomical coordinate frame.
// Hand origin and palm contact remain unchanged. Finger joints and surface
// are transformed together BEFORE skin binding, so their animation and UVs
// are preserved. The narrowing tapers smoothly to zero at the jacket cuff.
const sm=T.MathUtils.smoothstep,V=T.Vector3,M=T.Matrix4;
export function humanHandPoint(v){
 const blend=sm(v.y,.001,.045);
 v.x*=1-.23*blend;
 v.z*=1-.15*blend;
 if(v.y>.10)v.y-=.25*(v.y-.10)*sm(v.y,.10,.125);
 return v;
}
export function refineHumanHands(geo,lookup){
 const p=geo.attributes.position,n=geo.attributes.normal;
 const stats=[],colors=new Float32Array(p.count*3);colors.fill(1);
 for(const side of ["Left","Right"]){
  const hand=lookup[side+"Hand"];hand.updateWorldMatrix(true,true);
  const matrix=hand.matrixWorld.clone(),inv=matrix.clone().invert();
  const handRot=hand.getWorldQuaternion(new T.Quaternion()),inverseRot=handRot.clone().invert();
  // Transform all hand/neighbor surface vertices within the same spatial
  // domain; duplicated UV seams therefore receive identical corrections.
  const point=new V(),normal=new V();let count=0;
  for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i).applyMatrix4(inv);
   if(point.y<=.001||point.y>.24||Math.abs(point.x)>.155||Math.abs(point.z)>.115)continue;
   const blend=sm(point.y,.001,.045),slope=point.y>.125?.75:1;
   // The original body atlas contains substantially lighter hand skin than
   // the head atlas. Warm and darken the palm/fingers, fading before cuffs.
   const skin=sm(point.y,.008,.042);colors[i*3]=1-.24*skin;colors[i*3+1]=1-.34*skin;colors[i*3+2]=1-.38*skin;
   humanHandPoint(point).applyMatrix4(matrix);p.setXYZ(i,point.x,point.y,point.z);
   normal.fromBufferAttribute(n,i).applyQuaternion(inverseRot);
   normal.set(normal.x/(1-.23*blend),normal.y/slope,normal.z/(1-.15*blend)).normalize().applyQuaternion(handRot);
   n.setXYZ(i,normal.x,normal.y,normal.z);count++;
  }
  const joints=[];
  hand.traverse(b=>{if(b!==hand&&b.isBone){const old=b.getWorldPosition(new V()).applyMatrix4(inv);joints.push({b,old,newPoint:humanHandPoint(old.clone()).applyMatrix4(matrix)});}});
  // Parent-first re-position; retain all authored joint orientations.
  for(const {b,newPoint} of joints){b.parent.updateWorldMatrix(true,false);b.position.copy(b.parent.worldToLocal(newPoint.clone()));b.updateWorldMatrix(false,false);}
  stats.push({side,count,joints:joints.length});
 }
 p.needsUpdate=n.needsUpdate=true;geo.setAttribute("color",new T.BufferAttribute(colors,3));
 return stats;
}
