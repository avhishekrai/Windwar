import * as T from "three";
// Adjust only the digits, not the palm, wrist, body, materials or pose.
// All digit joints, including endpoints, are transformed in bind space
// together with their weighted surface. This keeps the authored rotations
// and contact anchor intact rather than globally scaling the hand bone.
const V=T.Vector3,sm=T.MathUtils.smoothstep;
const DIGITS=["Thumb","Index","Middle","Ring","Pinky"];
export function reduceFingerSize(geo,bones,lookup){
 const segments=[],indexToDigit=new Map();
 for(const side of ["Left","Right"])for(const digit of DIGITS){
  const prefix=side+"Hand"+digit,first=digit==="Thumb"?2:1;
  const chain=Array.from({length:4},(_,i)=>lookup[prefix+(i+1)]).filter(Boolean);
  const base=lookup[prefix+first],tip=lookup[prefix+"4"];if(!base||!tip)continue;
  const origin=base.getWorldPosition(new V()),end=tip.getWorldPosition(new V());
  const axis=end.sub(origin).normalize(),lengthScale=digit==="Thumb"?.79:.74,radialScale=.78;
  const item={prefix,origin,axis,lengthScale,radialScale,chain,first,positions:chain.map(b=>b.getWorldPosition(new V()))};
  for(const b of chain.slice(first-1))indexToDigit.set(bones.indexOf(b),segments.length);
  segments.push(item);
 }
 const prop=geo.attributes.position,norm=geo.attributes.normal,skin=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;
 const p=new V(),n=new V(),diff=new V(),rel=new V(),radial=new V(),newN=new V(),nDiff=new V(),step=new V();
 function delta(item,pos,out){
  rel.copy(pos).sub(item.origin);
  const along=rel.dot(item.axis),blend=sm(along,0,.014);
  if(blend<.00001)return out.set(0,0,0);
  radial.copy(rel).addScaledVector(item.axis,-along);
  return out.copy(item.axis).multiplyScalar(along*(item.lengthScale-1)*blend).addScaledVector(radial,(item.radialScale-1)*blend);
 }
 let count=0;
 for(let i=0;i<prop.count;i++){
  const region=new Map();for(let j=0;j<4;j++){const id=indexToDigit.get(skin.array[i*4+j]),w=weights.array[i*4+j];if(id!==undefined&&w>0)region.set(id,(region.get(id)||0)+w);}
  if(region.size===0)continue;
  p.fromBufferAttribute(prop,i);n.fromBufferAttribute(norm,i);diff.set(0,0,0);nDiff.set(0,0,0);
  for(const [id,w] of region){
   const item=segments[id];delta(item,p,step);
   diff.addScaledVector(step,w);
   const blend=sm(rel.dot(item.axis),0,.014)*w;
   const alongN=n.dot(item.axis);
   newN.copy(n).addScaledVector(item.axis,-alongN).multiplyScalar(1/item.radialScale-1).addScaledVector(item.axis,alongN*(1/item.lengthScale-1));
   nDiff.addScaledVector(newN,blend);
  }
  if(diff.lengthSq()<1e-14)continue;
  p.add(diff);n.add(nDiff).normalize();
  prop.setXYZ(i,p.x,p.y,p.z);norm.setXYZ(i,n.x,n.y,n.z);count++;
 }
 // Transform skeletal fingertips to match the exact same tapered mapping.
 for(const item of segments){
  for(let i=item.first-1;i<item.chain.length;i++){
   const b=item.chain[i],old=item.positions[i];
   const target=old.clone().add(delta(item,old,new V()));
   b.position.copy(b.parent.worldToLocal(target));b.updateWorldMatrix(false,false);
  }
 }
 prop.needsUpdate=norm.needsUpdate=true;
 return count;
}
