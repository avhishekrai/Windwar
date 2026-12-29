import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {createCharacterCondition} from "./src/characterCondition.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).split("/").filter(Boolean).join("/"));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero(),visual=hero.visual,face=visual.face,breathing=visual.breathing,mesh=visual.mesh,geo=mesh.geometry,p=geo.attributes.position;
const index=mesh.morphTargetDictionary.ShoulderShiver;
assert(Number.isInteger(index));
const shiver=geo.morphAttributes.position[index];
let affected=0;
for(let i=0;i<p.count;i++){
  const d=new T.Vector3().fromBufferAttribute(shiver,i);
  if(d.length()>1e-6){affected++;assert(Number.isFinite(d.length())&&d.length()<.0145);assert(p.getY(i)>1.24&&p.getY(i)<1.59&&Math.abs(p.getX(i))<.38);}
}
assert(affected>1000);
const thermal=createCharacterCondition();
function simulate(state,n){
 let stats={maxShake:0,minShake:1,maxChest:0,minChest:1,maxPant:0,maxCold:0};
 for(let i=0;i<n;i++){
    const condition=thermal.update(1/60,state);
    breathing.update(1/60,{...state,...condition});
    face.update(1/60,{...state,...condition,breathPhase:breathing.phase});
    stats.maxShake=Math.max(stats.maxShake,breathing.shiver);
    stats.minShake=Math.min(stats.minShake,breathing.shiver);
    stats.maxChest=Math.max(stats.maxChest,breathing.chest);
    stats.minChest=Math.min(stats.minChest,breathing.chest);
    stats.maxPant=Math.max(stats.maxPant,face.weights.pant);
    stats.maxCold=Math.max(stats.maxCold,face.weights.cold);
 }
 return stats;
}
const calm=simulate({day:1,stamina:100,oxygen:100},600);assert.equal(breathing.shiver,0);assert.equal(face.expression,"calm");assert(calm.maxChest<.4);
const snowy=simulate({alpine:true,weather:.98,day:.1,altitude:220,stamina:100,oxygen:100},1200);
assert(thermal.cold>.9&&snowy.maxShake>.72&&snowy.minShake<.05&&snowy.maxCold>.70);assert.equal(face.expression,"cold");
const tired=simulate({alpine:true,weather:.95,day:.1,altitude:220,stamina:12,oxygen:58},1200);
assert(thermal.fatigue>.90&&breathing.rate>.69&&tired.maxChest>.87&&tired.maxPant>.75);assert.equal(face.expression,"tired");
assert(thermal.update(1/60,{alpine:true,weather:1,climbing:true}).shiver===0);
simulate({alpine:true,weather:1,climbing:true},120);assert(breathing.shiver<.001);
const recovery=simulate({day:1,stamina:100,oxygen:100,sheltered:true},3600);
assert(thermal.cold<.001&&thermal.fatigue<.01&&breathing.rate<.26&&breathing.shiver<.001&&face.expression==="calm");
// Confirm shoulders morph only skin; rig source and target maintain the
// original contact positions, independent of the environmental animation.
hero.animate("idle",.05);hero.syncVisual();for(const e of visual.maps)assert(e.target.getWorldPosition(new T.Vector3()).distanceTo(e.src.getWorldPosition(new T.Vector3()))<.001);
console.log("Cold condition, variable localized shiver, tired breathing and panting, protected rig contacts, climb suppression and recovery passed.",{affected,snowy,tired,recovery});
