import assert from "node:assert/strict";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {readFileSync} from "node:fs";
import {guideFooting} from "./src/guideFooting.js";
const glb=readFileSync("public/nims.glb"),{scene:model,animations}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),"");
model.scale.setScalar(.00945);
const actor=new T.Group(),scene=new T.Scene();scene.add(actor);actor.add(model);
const feet=guideFooting(actor,model),mixer=new T.AnimationMixer(model),walk=mixer.clipAction(animations[0]).play();
assert.equal(Object.keys(feet.bones).filter(x=>feet.bones[x]).length,9);
const world={sample(x,z){return {h:20+.58*x+.07*z,slope:.585}}};
const p=b=>b.getWorldPosition(new T.Vector3());let badRaw=0,badCorrected=0,maxDelta=0,frames=0;
for(let i=0;i<360;i++){
 const dt=1/60;feet.undo();if(i===180)feet.clear();const x=i<180?i*.019:(360-i)*.019;actor.position.set(x,world.sample(x,0).h,0);actor.rotation.y=i<180?Math.PI/2:-Math.PI/2;mixer.update(dt);scene.updateMatrixWorld(true);
 const raw=["l","r"].map(s=>p(feet.bones["ball_"+s]));for(const q of raw)badRaw=Math.max(badRaw,world.sample(q.x,q.z).h-q.y);
 feet.apply(world,dt,true);scene.updateMatrixWorld(true);
 for(let j=0;j<2;j++){const s=j?"r":"l",q=p(feet.bones["ball_"+s]);assert(q.toArray().every(Number.isFinite));badCorrected=Math.max(badCorrected,world.sample(q.x,q.z).h-q.y);maxDelta=Math.max(maxDelta,q.distanceTo(raw[j]));}
 frames++;
}
feet.clear();assert(frames===360);assert(badCorrected<.025,"guide toes should not penetrate the gradual terrain slope");assert(maxDelta<.55,"foot correction should preserve the modeled walk");
console.log("Guide walking pose on real Mixamo rig", {frames,badRaw,badCorrected,maxDelta});