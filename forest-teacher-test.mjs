import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {palmInHand} from "./src/rowingGrip.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{
  const b=readFileSync("public/"+url.replace(/^\//,""));
  return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
const {loadHero}=await import("./src/hero.js");
const {villagerRig}=await import("./src/villagerRig.js");
const hero=await loadHero(),root=new T.Group(),actor={};
root.position.set(-113,14,-17);
const animate=villagerRig(hero,root,10,"बन झाँक्री",actor);
const drum=root.getObjectByName("Dhyangro"),cane=root.getObjectByName("Curved cane");
const guest=new T.Group();
const perform=villagerRig(hero,guest,17,"Village jhakri");
guest.userData.drumPose={leave:0,look:0,since:0,until:1};
perform(1/60,1,0);
assert.ok(guest.getObjectByName("Dhyangro")&&guest.getObjectByName("Shoes"));
assert.ok(!guest.getObjectByName("Reversed foot"));
assert.ok(root.getObjectByName("Reversed foot"));
let maxGrip=0;
for(let i=0;i<=180;i++){
  const t=i/60,leave=T.MathUtils.smoothstep(t,1.5,2.5);
  root.rotation.y=.8+leave*2.25;
  root.userData.drumPose={leave,look:0,since:t<1?5:t-1,until:t<1?1-t:5};
  root.userData.forestFade=1-T.MathUtils.smoothstep(t,2.5,3);
  animate(1/60,t,leave*1.45,"idle",16);
  const palm=side=>actor.tradeBones["hand_"+side].localToWorld(palmInHand(side));
  maxGrip=Math.max(maxGrip,palm("l").distanceTo(drum.localToWorld(new T.Vector3(0,-.379,0))),palm("r").distanceTo(cane.getWorldPosition(new T.Vector3())));
  const tip=drum.worldToLocal(cane.localToWorld(new T.Vector3(.335,.255,0)));
  if(i===60)assert.ok(Math.abs(tip.z-.089)<.001&&Math.hypot(tip.x,tip.y)<.1);
  if(i===45||i===75)assert.ok(tip.z>.16);
  assert.equal(drum.material.opacity,root.userData.forestFade);
}
console.log("Maximum grip error in metres",maxGrip);
assert.ok(maxGrip<.015);