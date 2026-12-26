import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {breathNames} from "./src/breathing.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).split("/").filter(Boolean).join("/"));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero(),b=hero.visual.breathing,mesh=hero.visual.mesh,geo=mesh.geometry,p=geo.attributes.position;
let count=0;
for(let i=0;i<p.count;i++){let changing=false;for(const name of breathNames){const a=geo.morphAttributes.position[mesh.morphTargetDictionary[name]],v=new T.Vector3().fromBufferAttribute(a,i);assert(v.length()<.024&&v.toArray().every(Number.isFinite));if(v.length()>1e-6){assert(p.getY(i)>1.01&&p.getY(i)<1.56&&Math.abs(p.getX(i))<.244);changing=true;}}if(changing)count++;}
assert(count>1000);
const run=(state,n)=>{let min=1,max=0,previous=b.chest||0,maxStep=0;for(let i=0;i<n;i++){b.update(1/60,state);min=Math.min(min,b.chest);max=Math.max(max,b.chest);maxStep=Math.max(maxStep,Math.abs(b.chest-previous));previous=b.chest;}return {min,max,maxStep,rate:b.rate,load:b.load};};
const calm=run({},600);assert(calm.max>.3&&calm.min<.07&&calm.rate>.23&&calm.rate<.26);
const fast=run({moving:true,fast:true},480);assert(fast.max>.85&&fast.rate>.60&&fast.maxStep<.10);
const rest=run({},1200);assert(rest.rate<.26&&rest.load<.03);
hero.animate("idle",.05);hero.syncVisual();for(const entry of hero.visual.maps)assert(entry.target.getWorldPosition(new T.Vector3()).distanceTo(entry.src.getWorldPosition(new T.Vector3()))<.001);
console.log("Verified localized chest and belly deformation, continuous calm/exertion/recovery breathing, untouched hands and preserved joint contacts.",{count,calm,fast,rest});
