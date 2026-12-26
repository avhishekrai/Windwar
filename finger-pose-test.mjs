import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).replace(/^\//,""));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero({appearance:"refined"}),visual=hero.visual,{lookup,mesh}=visual;
hero.animate("idle",.4);hero.syncVisual();
const names=["Thumb","Index","Middle","Ring","Pinky"],V=T.Vector3;
const pos=(side,digit)=>lookup[side+"Hand"].worldToLocal(lookup[side+"Hand"+digit+"4"].getWorldPosition(new V()));
const pose=side=>Object.fromEntries(names.map(n=>[n,pos(side,n)]));
const bind=JSON.parse(fs.readFileSync("public/main-character.bin").subarray(4,4+fs.readFileSync("public/main-character.bin").readUInt32LE(0)));
const bindTip=(side,digit)=>{
 const hand=lookup[side+"Hand"],tip=lookup[side+"Hand"+digit+"4"];
 const hi=visual.bones.indexOf(hand),ti=visual.bones.indexOf(tip);
 const mats=bind.bones.map(b=>new T.Matrix4().compose(new V().fromArray(b.t),new T.Quaternion().fromArray(b.q),new V(1,1,1)));
 for(let i=0;i<mats.length;i++)if(bind.bones[i].p>=0)mats[i].premultiply(mats[bind.bones[i].p]);
 return new V().setFromMatrixPosition(mats[ti]).applyMatrix4(mats[hi].clone().invert());
};
const sides=["Left","Right"];
const idle=Object.fromEntries(sides.map(s=>[s,pose(s)])),palms=["l","r"].map(s=>visual.palm(s));
for(const side of sides){
  const p=idle[side],b=Object.fromEntries(names.map(n=>[n,bindTip(side,n)]));
  // A relaxed palm is no longer a splayed, flat capture-pose hand.
  assert(Math.abs(p.Pinky.x-p.Index.x)<Math.abs(b.Pinky.x-b.Index.x)*.84);
  assert(Math.abs(p.Thumb.x)<Math.abs(b.Thumb.x)*.78);
  for(const n of names.slice(1))assert(p[n].z>b[n].z+.012,n+" must gently curve toward palm");
  assert(p.Middle.y>p.Ring.y&&p.Ring.y>p.Pinky.y,"resting fingertip cascade must retain anatomy");
  assert(Math.abs(p.Thumb.x-p.Index.x)<.034,"thumb should relax near palm");
}
let last=idle.Right,maxMotion=0;
for(let i=1;i<=20;i++){
 hero.setVisualGrip("r",i/20);hero.syncVisual();
 const p=pose("Right");
 for(const n of names){
   maxMotion=Math.max(maxMotion,p[n].distanceTo(last[n]));
   assert(p[n].toArray().every(Number.isFinite));
 }
 assert(pose("Left").Middle.distanceTo(idle.Left.Middle)<1e-6,"independent hands");
 last=p;
}
assert(maxMotion<.012,"grip motion should blend smoothly");
for(const n of names.slice(1)){
 assert(last[n].y<.115&&last[n].y>.055,"curled fingertip near grip not beyond palm");
 assert(last[n].z>.03&&last[n].z<.09,"curled fingertip in front of palm");
}
assert(last.Thumb.distanceTo(last.Index)>.012&&last.Thumb.distanceTo(last.Index)<.05,"opposed thumb should cover index finger without coinciding");
assert(visual.palm("l").distanceTo(palms[0])<1e-6&&visual.palm("r").distanceTo(palms[1])<1e-6,"prop attachment must remain fixed");
hero.setRowGrip(true);hero.syncVisual();
assert(pose("Left").Middle.y<.115,"both hands close while rowing");
hero.setRowGrip(false);hero.setVisualGrip("r",0);hero.syncVisual();
for(const side of sides)for(const n of names)assert(pos(side,n).distanceTo(idle[side][n])<1e-6,"return to resting pose");
console.log("Verified actual model's finger cascade, narrower resting shape, thumb opposition, independent smooth grip, unchanged prop contact and reversible rowing pose. Max 5% grip motion:",maxMotion);

const {relaxIdleArms}=await import("./src/restingArms.js");
hero.root.rotation.y=0;hero.root.position.set(0,0,0);
const point=k=>hero.root.worldToLocal(hero.boneByName[k].getWorldPosition(new V()));
const jointLengths=()=>["l","r"].flatMap(s=>[point("upperarm_"+s).distanceTo(point("lowerarm_"+s)),point("lowerarm_"+s).distanceTo(point("hand_"+s))]);
const basePose=()=>["l","r"].map(s=>({shoulder:point("upperarm_"+s),wrist:point("hand_"+s)}));
let nearest=Infinity;
for(let frame=0;frame<8;frame++){
 // Sample several phases of the actual looping idle pose. The shoulder
 // must settle, the wrists must move inward/forward, and no bones shorten.
 hero.animate("idle",.22);hero.syncVisual();
 const before=basePose(),lengths=jointLengths();
 relaxIdleArms(hero,1);hero.syncVisual();
 const after=basePose(),newLengths=jointLengths();
 for(let j=0;j<2;j++){
  assert(before[j].shoulder.y-after[j].shoulder.y>.010,"shoulder should sit lower");
  const former=before[j].wrist.clone().sub(before[j].shoulder).applyAxisAngle(new V(0,0,1),j===0?.09:-.09).add(before[j].shoulder);
  assert(Math.abs(former.x)-Math.abs(after[j].wrist.x)>.008,"wrists should rest nearer torso than former outward pose");
  assert(after[j].wrist.z-before[j].wrist.z>.018,"hands should rest forward of trouser seams");
 }
 lengths.forEach((l,j)=>assert(Math.abs(l-newLengths[j])<.0001,"arm segment length retained"));
 // Check skinned hand and trouser surfaces, rather than demanding the
 // previous exaggerated outward wrist angle. Bin by height to stay fast.
 const g=mesh.geometry,p=g.attributes.position,ids=g.attributes.skinIndex,w=g.attributes.skinWeight;
 mesh.skeleton.update();
 const bins=new Map(),hands=[];
 for(let i=0;i<p.count;i++){
  let dominant=0;for(let j=1;j<4;j++)if(w.array[i*4+j]>w.array[i*4+dominant])dominant=j;
  const name=visual.bones[ids.array[i*4+dominant]].name;
  if(!/Hips|UpLeg|Hand/.test(name))continue;
  const v=hero.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,new V())));
  if(v.y<.65||v.y>1.03)continue;
  if(/Hand/.test(name))hands.push(v);
  else{const key=Math.floor(v.y*50);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(v);}
 }
 for(const h of hands){
  const key=Math.floor(h.y*50);
  for(let j=key-3;j<=key+3;j++)for(const b of bins.get(j)||[]){
   if(Math.sign(h.x)===Math.sign(b.x))nearest=Math.min(nearest,h.distanceTo(b));
  }
 }
}
assert(nearest>.022,"hand surface must clear trouser surface throughout idle");
console.log("Verified lowered shoulders, closer resting arms, unchanged segment lengths and hand-to-trouser clearance:",nearest);

const raw=fs.readFileSync("public/main-character.bin"),headLen=raw.readUInt32LE(0),header=JSON.parse(raw.subarray(4,4+headLen));
let offset=4+headLen+(4-headLen%4)%4,capCount=0,largest=0;
for(let i=0;i<header.vertexCount;i++){
 const original=new V(...[0,1,2].map(j=>header.min[j]+raw.readUInt16LE(offset+(i*3+j)*2)*header.span[j]/65535));
 const now=new V().fromBufferAttribute(mesh.geometry.attributes.position,i);
 // Existing tied hair changes head vertices, so isolate the clothing.
 if(original.y>=1.60||Math.abs(original.x)>.70)continue;
 const d=original.distanceTo(now);
 if(d>1e-5){
  assert(Math.abs(original.x)>.108&&Math.abs(original.x)<.425&&original.y>1.365&&original.y<1.598);
  capCount++;largest=Math.max(largest,d);
 }
}
assert(capCount>200&&largest>.015&&largest<.045);
console.log("Verified localized sleeve-cap correction while keeping the rest of the original body geometry:",{capCount,largest});

for(const side of sides){
 const b=visual.bones.indexOf(lookup[side+"Hand"]),inverse=mesh.skeleton.boneInverses[b];
 const baseBox=new T.Box3(),fixedBox=new T.Box3(),g=mesh.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 const old=new V(),updated=new V();
 for(let i=0;i<header.vertexCount;i++){
  let w=0;for(let k=0;k<4;k++)if(visual.bones[si.array[i*4+k]].name.startsWith("mixamorig"+side+"Hand"))w+=sw.array[i*4+k];
  if(w<.6)continue;
  old.set(...[0,1,2].map(j=>header.min[j]+raw.readUInt16LE(offset+(i*3+j)*2)*header.span[j]/65535)).applyMatrix4(inverse);
  updated.fromBufferAttribute(g.attributes.position,i).applyMatrix4(inverse);
  if(old.y<.015)continue;
  baseBox.expandByPoint(old);fixedBox.expandByPoint(updated);
 }
 const a=baseBox.getSize(new V()),bsize=fixedBox.getSize(new V());
 assert(bsize.x/a.x<.82&&bsize.x/a.x>.70,"hands must be visibly narrower");
 assert(bsize.y/a.y<.91&&bsize.y/a.y>.80,"fingers must be proportionately shorter");
 console.log(side+" hand surface proportions (cm):",{original:a.multiplyScalar(100).toArray(),refined:bsize.multiplyScalar(100).toArray()});
}
