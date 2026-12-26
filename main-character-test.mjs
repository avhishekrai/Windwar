
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {palmInHand} from './src/rowingGrip.js';
T.TextureLoader.prototype.load=function(){return new T.Texture()};
globalThis.fetch=async(url)=>{
 const b=fs.readFileSync('public/'+String(url).replace(/^\//,''));
 return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
const {loadHero}=await import('./src/hero.js');
const hero=await loadHero();
assert.equal(hero.visual.source,'main t pose.fbx');
const provenance=JSON.parse(fs.readFileSync("main-character-report.json","utf8"));
assert.equal(hero.visual.sourceSha256,provenance.sourceSha256);
if(fs.existsSync("main t pose.fbx"))assert.equal(hero.visual.sourceSha256,createHash("sha256").update(fs.readFileSync("main t pose.fbx")).digest("hex"));
assert.equal(hero.visual.mesh.geometry.groups.length,2);
assert(hero.visual.mesh.visible);
assert.equal(hero.root.getObjectByName("Body3").visible,false);
assert.equal(hero.visual.mesh.geometry.attributes.position.count,79806);
assert.equal(hero.visual.bones.length,65);
assert.equal(hero.visual.maps.length,22);
const names=Object.keys(hero.clips);let maxJointError=0,maxPalmError=0,box=new T.Box3(),v=new T.Vector3();
function check(){
 hero.syncVisual();
 for(const {target,src} of hero.visual.maps){
  const e=target.getWorldPosition(new T.Vector3()).distanceTo(src.getWorldPosition(new T.Vector3()));
  maxJointError=Math.max(maxJointError,e);assert(e<.001,"mapped joint drift");
 }
 for(const side of ['l','r']){
  const e=hero.visual.palm(side).distanceTo(hero.boneByName['hand_'+side].localToWorld(palmInHand(side)));
  maxPalmError=Math.max(maxPalmError,e);assert(e<.001,"visible hand must match gameplay grip");
 }
}
hero.root.position.set(0,0,0);hero.root.rotation.y=0;
for(const name of names){for(let j=0;j<14;j++){hero.animate(name,1/30);check();}}
hero.animate("idle",.20);hero.setRowGrip(true);hero.syncVisual();const finger=hero.visual.lookup.LeftHandMiddle2.quaternion.clone();
hero.setRowGrip(false);hero.syncVisual();assert(finger.angleTo(hero.visual.lookup.LeftHandMiddle2.quaternion)>.5);
hero.setVisualGrip('r',1);hero.syncVisual();const f=hero.visual.lookup.RightHandIndex2.quaternion.clone();
hero.setVisualGrip('r',0);hero.syncVisual();assert(f.angleTo(hero.visual.lookup.RightHandIndex2.quaternion)>.5);
for(let i=0;i<40;i++)hero.animate('idle',1/30);hero.syncVisual();
for(let i=0;i<hero.visual.mesh.geometry.attributes.position.count;i+=9){hero.visual.mesh.getVertexPosition(i,v).applyMatrix4(hero.visual.mesh.matrixWorld);box.expandByPoint(v);assert(v.toArray().every(Number.isFinite));}
const size=box.getSize(new T.Vector3());console.log('Visible idle bounds metres',box.min.toArray(),box.max.toArray(),size.toArray());
assert(size.y>1.55&&size.y<2.15,"abnormal asset dimensions");
assert(size.x<1.2,"model remained in a T-pose");
console.log('Verified supplied model hash, both materials, 65 bones, 22 mapped gameplay joints and all '+names.length+' animation clips; maximum joint/palm error:',maxJointError,maxPalmError);


// Verify the stowed bow against the supplied model, not the old backpack.
const {bowSling}=await import('./src/bowSling.js');
const leather=new T.MeshBasicMaterial(), sling=bowSling(hero,leather,leather);
hero.root.updateMatrixWorld(true);
const grip=sling.getWorldPosition(new T.Vector3());
const upper=sling.localToWorld(new T.Vector3(0,.75,.199));
const lower=sling.localToWorld(new T.Vector3(0,-.75,.199));
assert(Math.abs(grip.x)<.15 && grip.y>1.05 && grip.y<1.38,'grip must be centered on the back');
assert(grip.z<-.08 && grip.z>-.22,'grip must stay close to the coat');
assert(upper.x>grip.x && lower.x<grip.x,'bow must be diagonal across the torso');
assert(upper.y>1.65 && lower.y>.45 && lower.y<.75,'bow tips must clear feet and shoulders');
console.log('Verified centered back mount, diagonal silhouette and tip clearance',grip.toArray(),upper.toArray(),lower.toArray());
// Feet supplied with this FBX sit slightly lower than the old mesh. Verify contact on flat ground.
const {plantFeet}=await import('./src/footing.js');
const mesh=hero.visual.mesh,footVerts=[];for(let i=0;i<mesh.geometry.attributes.position.count;i+=8)if(mesh.geometry.attributes.position.getY(i)<.16)footVerts.push(i);
let deepest=Infinity;for(let i=0;i<65;i++){hero.animate('walk',1/60);plantFeet(hero,{sample:()=>({h:0})});hero.syncVisual();let low=Infinity;for(const j of footVerts){mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}deepest=Math.min(deepest,low);}
assert(deepest>-.05,"shoe ground penetration must stay bounded");console.log("Walking sole clearance",deepest);

assert.equal(hero.visual.appearance,"original");
assert.equal(hero.visual.hairstyle,null);
assert(!mesh.geometry.attributes.color&&!mesh.geometry.attributes.hairMask,"restored original appearance has no custom tint or hair mesh edits");
const originalAsset=fs.readFileSync("public/main-character.bin"),headerLen=originalAsset.readUInt32LE(0),originalData=JSON.parse(originalAsset.subarray(4,4+headerLen)),start=4+headerLen+(4-headerLen%4)%4;
let largestDelta=0,changed=0;
const originalPos=mesh.geometry.attributes.position.array,skin=mesh.geometry.attributes.skinIndex,weight=mesh.geometry.attributes.skinWeight,rig=hero.visual.bones;
for(let i=0;i<originalData.vertexCount;i++){
 let distance=0;
 for(let j=0;j<3;j++){const k=i*3+j,value=originalData.min[j]+originalAsset.readUInt16LE(start+k*2)*originalData.span[j]/65535;distance+=(originalPos[k]-value)**2;}
 distance=Math.sqrt(distance);
 if(distance<.0000001)continue;
 const affected=[0,1,2,3].some(j=>weight.array[i*4+j]>0&&/Hand(Thumb[234]|(Index|Middle|Ring|Pinky)[1234])$/.test(rig[skin.array[i*4+j]].name));
 assert(affected,"non-finger vertices must remain exactly as in original model");
 changed++;largestDelta=Math.max(largestDelta,distance);
}
assert(changed>1000&&changed<7000&&largestDelta<.04);
const bindMatrices=originalData.bones.map(b=>new T.Matrix4().compose(new T.Vector3().fromArray(b.t),new T.Quaternion().fromArray(b.q),new T.Vector3(1,1,1)));
for(let i=0;i<bindMatrices.length;i++)if(originalData.bones[i].p>=0)bindMatrices[i].premultiply(bindMatrices[originalData.bones[i].p]);
const bindPos=(name,matrices)=>new T.Vector3().setFromMatrixPosition(matrices[rig.findIndex(b=>b.name==="mixamorig"+name)]);
const nowMatrices=mesh.skeleton.boneInverses.map(m=>m.clone().invert());
for(const side of ["Left","Right"])for(const digit of ["Thumb","Index","Middle","Ring","Pinky"]){
 const base=side+"Hand"+digit+(digit==="Thumb"?2:1),tip=side+"Hand"+digit+"4";
 const old=bindPos(base,bindMatrices).distanceTo(bindPos(tip,bindMatrices)),now=bindPos(base,nowMatrices).distanceTo(bindPos(tip,nowMatrices));
 const ratio=now/old;assert(ratio>.70&&ratio<.82,"finger length corrected");
 assert(bindPos(base,bindMatrices).distanceTo(bindPos(base,nowMatrices))<1e-5,"knuckle base must remain fixed");
 console.log(side,digit,"finger length (cm)",(old*100).toFixed(2),"→",(now*100).toFixed(2));
}
assert(hero.visual.face&&hero.visual.breathing,"expression and breathing animations retained");
console.log("Verified only finger surface and finger-joint proportions changed; original palm contacts and all other source geometry preserved.",{changed,largestDelta});
