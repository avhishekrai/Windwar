import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {faceNames,faceDeltas} from "./src/facialExpressions.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async(url)=>{const b=fs.readFileSync("public/"+String(url).split("/").filter(Boolean).join("/"));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero(),mesh=hero.visual.mesh,face=hero.visual.face,geo=mesh.geometry;
assert(geo.morphTargetsRelative);
assert.deepEqual(Object.keys(mesh.morphTargetDictionary).slice(0,faceNames.length),faceNames);
assert.equal(geo.attributes.position.count,79806);
const p=geo.attributes.position,uv=geo.attributes.uv.array.slice(),before=p.array.slice();
let affected=0;
for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let moving=false;
for(const m of geo.morphAttributes.position.slice(0,faceNames.length)){const dx=m.getX(i),dy=m.getY(i),dz=m.getZ(i);
assert([dx,dy,dz].every(Number.isFinite));assert(Math.hypot(dx,dy,dz)<.023);
if(Math.hypot(dx,dy,dz)>1e-6){assert(y>1.625&&y<1.81&&Math.abs(x)<.087&&z>.036);moving=true;}}
if(moving)affected++;}
assert(affected>1500&&affected<15000);
const eyeTop=1.749,eyeBottom=1.740;
const top=faceDeltas(-.034,eyeTop,.077)[0][1],bottom=faceDeltas(-.034,eyeBottom,.077)[0][1];
assert(eyeTop+top-(eyeBottom+bottom)<.001);
assert(Math.abs(faceDeltas(-.034,1.760,.083)[0][1])<.0001,'blink must not drag eyebrow');
let blinks=0,peak=0,previous=0;
for(let i=0;i<900;i++){face.update(1/60,{});const b=face.blink;peak=Math.max(peak,b);if(b>.5&&previous<.5)blinks++;previous=b;}
assert(blinks>=2&&blinks<=6&&peak>.8);assert.equal(face.expression,"calm");
const frames=(state,time=1)=>{for(let i=0;i<60*time;i++){face.update(1/60,state);hero.animate("idle",1/60);hero.syncVisual();}};
frames({aim:true});assert(face.weights.focus>.8&&face.expression==="focused");
frames({threat:"Bear"});assert(face.weights.alert>.9&&face.expression==="alert");
frames({moving:true,fast:true},2);assert(face.weights.effort>.35&&face.expression==="exerted");
frames({hit:1,health:65});assert(face.weights.pain>.8&&face.expression==="pain");
frames({relief:true});assert(face.weights.relief>.7&&face.expression==="relieved");
frames({},2);assert(face.weights.relief<.01&&face.weights.pain<.01&&face.expression==="calm");
assert.deepEqual(p.array,before);assert.deepEqual(geo.attributes.uv.array,uv);
for(const b of hero.visual.maps)assert(b.target.getWorldPosition(new T.Vector3()).distanceTo(b.src.getWorldPosition(new T.Vector3()))<.001);
console.log("Verified six localized, texture-preserving facial shapes, blink timing, movement, focus, alert, pain and relief, unchanged skinning.",{affected,blinks,peak});
