import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {guidePerformance} from "./src/guidePerformance.js";
import {nimsSpeechData} from "./src/nimsSpeechData.js";
import {sampleSpeech} from "./src/speechFeatures.js";
assert.equal(nimsSpeechData.length,15);
for(const frames of nimsSpeechData){
 assert.ok(frames.length>100);assert.ok(frames.some(f=>f[0]>150));assert.ok(frames.some(f=>f[0]<20));
 assert.deepEqual(sampleSpeech(frames,100),[0,0,0,0]);
}
const b=readFileSync("public/nims.glb");
const {scene:model,animations}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),"");
const actor=new T.Group();actor.add(model);model.scale.setScalar(.00945);actor.updateMatrixWorld(true);
const anim=new T.AnimationMixer(model);anim.clipAction(animations[0]).play();
anim.update(.25);
const performance=guidePerformance(actor,model), mesh=model.getObjectByProperty("isSkinnedMesh",true),p=mesh.geometry.attributes.position;
assert.ok(performance.touched>100,"mouth morph is localized yet visible");
const d=mesh.geometry.morphAttributes.position[mesh.morphTargetDictionary.nimsJaw];
let low=0;for(let i=0;i<p.count;i++){assert.ok(Number.isFinite(d.getY(i)));if(p.getY(i)>177.2||p.getY(i)<168.5||Math.abs(p.getX(i))>7)assert.equal(d.getY(i),0);low=Math.min(low,d.getY(i))}
assert.ok(low<-.65&&low>-2,"natural jaw range");
const arm=model.getObjectByName("mixamorigLeftArm"),right=model.getObjectByName("mixamorigRightArm"),hand=model.getObjectByName("mixamorigLeftHand");
const q=arm.quaternion.clone(),rq=right.quaternion.clone(),origin=hand.getWorldPosition(new T.Vector3());
let maxJaw=0,maxGesture=0;
for(let i=0;i<120;i++){
 performance.undo();
 const pose=performance.update(1/60,{talking:true,time:i/60,features:[.8,.35,.4,.7],lineIndex:0});
 maxJaw=Math.max(maxJaw,pose.jaw);maxGesture=Math.max(maxGesture,arm.quaternion.angleTo(q),right.quaternion.angleTo(rq));
 actor.updateMatrixWorld(true);assert.ok(hand.getWorldPosition(new T.Vector3()).distanceTo(origin)<.8);
}
assert.ok(maxJaw>.7&&maxGesture>.05);
performance.undo();
assert.ok(arm.quaternion.angleTo(q)<1e-6&&right.quaternion.angleTo(rq)<1e-6);
for(let i=0;i<80;i++)performance.update(1/60,{talking:false});
assert.ok(actor.userData.dialoguePose.jaw<.001);
let silentGesture=0;
for(let i=0;i<155;i++){
 performance.undo();
 const pose=performance.update(1/60,{talking:false,gesturing:true,time:i/60,features:[0,0,0,.35],lineIndex:0});
 assert.ok(pose.jaw<.001,"caption-only dialogue must not mime nonexistent speech");
 silentGesture=Math.max(silentGesture,arm.quaternion.angleTo(q),right.quaternion.angleTo(rq));
}
assert.ok(silentGesture>.05,"silent subtitles retain presentation gestures");
performance.undo();
performance.update(.05,{talking:false,gesturing:true,features:[0,0,0,.35],time:.7,climbing:true});
assert.equal(actor.userData.dialoguePose.gesture,0);
performance.update(.05,{talking:true,features:[1,.5,.5,1],time:.7,climbing:true});
assert.equal(actor.userData.dialoguePose.gesture,0);assert.ok(arm.quaternion.angleTo(q)<1e-6);
console.log("15 speech timelines, localized mouth vertices",performance.touched,"max jaw",maxJaw.toFixed(2),"gesture",maxGesture.toFixed(2),"radians; idle and climbing safe");
