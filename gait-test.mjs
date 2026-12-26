import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).substring(1));return{ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const {plantFeet,clearFooting,movementSpeed,strideSpeed}=await import("./src/footing.js");
const hero=await loadHero({appearance:"refined"}),geo=hero.visual.mesh.geometry,footVerts=[],v=new T.Vector3();
for(let i=0;i<geo.attributes.position.count;i+=10)if(geo.attributes.position.getY(i)<.08)footVerts.push(i);
let maxDelta=0,worst=0;
for(const clip of ["walk","run","crouch_fwd_l"])for(const slope of [0,.5,1,-.5,-1]){
 clearFooting(hero);let max=0,low=0,prev=new Map();
 for(let i=0;i<180;i++){
  hero.animate(clip,1/60,movementSpeed[clip]/strideSpeed[clip]);
  hero.root.position.z=i/60*movementSpeed[clip];hero.root.position.y=hero.root.position.z*slope;
  plantFeet(hero,{sample:(x,z)=>({h:z*slope})},{dt:1/60,moving:true,clip});
  hero.syncVisual();
  for(const k of ["LeftUpLeg","LeftLeg","LeftFoot","RightUpLeg","RightLeg","RightFoot"]){
   const q=hero.visual.lookup[k].quaternion;
   assert(q.toArray().every(Number.isFinite));
   if(i>30&&prev.has(k))max=Math.max(max,q.angleTo(prev.get(k)));
   prev.set(k,q.clone());
  }
  if(i>30)for(const j of footVerts){hero.visual.mesh.getVertexPosition(j,v).applyMatrix4(hero.visual.mesh.matrixWorld);low=Math.min(low,v.y-v.z*slope);}
 }
 assert(max<.85,clip+" knee/ankle rotation jumped "+max);
 assert(low>(Math.abs(slope)===1?-.18:Math.abs(slope)===.5?-.08:-.012),clip+" shoe too far below terrain "+low);
 maxDelta=Math.max(maxDelta,max);worst=Math.min(worst,low);
 console.log(clip,slope,"maximum joint angle step",max.toFixed(3),"lowest shoe (m)",low.toFixed(3));
}
console.log("Gait regression passed: stable knees, sole clearance, walk/run/crouch, uphill and downhill",maxDelta,worst);

hero.root.position.set(0,0,0);hero.root.rotation.y=0;clearFooting(hero);
const flat={sample:()=>({h:0})},pos=k=>hero.boneByName[k].getWorldPosition(new T.Vector3());
const stance=()=>["l","r"].map(s=>{let a=pos("thigh_"+s),b=pos("calf_"+s),c=pos("foot_"+s);return {bend:Math.PI-a.sub(b).angleTo(c.clone().sub(b)),ankle:c};});
let before,after;
for(let i=0;i<120;i++){hero.animate("idle",1/60);plantFeet(hero,flat,{dt:1/60,moving:false,clip:"idle"});hero.syncVisual();}
after=stance();let low=Infinity;for(const j of footVerts){hero.visual.mesh.getVertexPosition(j,v).applyMatrix4(hero.visual.mesh.matrixWorld);low=Math.min(low,v.y);}
clearFooting(hero);
for(let i=0;i<90;i++){hero.animate("idle",1/60);plantFeet(hero,flat,{dt:1/60,moving:false,clip:"idle-original"});hero.syncVisual();}
before=stance();for(let j=0;j<2;j++){assert(after[j].bend<before[j].bend-.10,"resting leg should be more upright");assert(Math.abs(after[j].ankle.y-before[j].ankle.y)<.035,"standing posture should preserve foot placement");}
assert(low>-.02&&low<.08);
console.log("Verified more upright idle stance, planted shoes and less knee bend.",{before:before.map(x=>x.bend),after:after.map(x=>x.bend),low});
