import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {lakeExit} from "./src/lakeExit.js";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{
  const b=readFileSync("public/"+url.replace(/^\//,""));
  return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero(),b=hero.visual.lookup;
const point=o=>o.getWorldPosition(new T.Vector3());
for(const fps of [30,60,120]){
 const exit=lakeExit(hero),dt=1/fps,p=new T.Vector3(0,-1.38,-125);
 const tick=(swim=false,blocked=false)=>exit.tick(dt,{swim,grounded:!swim},p,blocked);
 for(let i=0;i<fps;i++)assert.equal(tick(true).drain,0);
 p.y=-.92;
 for(let i=0;i<fps/2;i++)assert.equal(tick().wipe,0);
 p.y=0;
 let peak=0,low=0,contacts=0;
 for(let i=0;i<fps*3;i++){
   hero.animate("idle",dt);hero.syncVisual();
   const fx=tick();exit.pose();
   if(fx.wipe===1){
     contacts++;assert.ok(fx.blink>.8);
     const distance=point(b.RightHandMiddle1).distanceTo(point(b.Head));
     assert.ok(distance<.21&&distance>.075);
   }
   peak=Math.max(peak,fx.shake);low=Math.min(low,fx.shake);
 }
 assert.ok(contacts>fps*.4&&peak>.8&&low<-.8);
 for(let i=0;i<fps*8;i++)assert.equal(tick().wipe,0);
 assert.equal(exit.fx.drain,0);
 for(let i=0;i<fps;i++)tick(true);
 for(let i=0;i<fps*.7;i++)tick();
 assert.equal(exit.fx.wipe,1);
 assert.equal(tick(false,true).wipe,0);
 assert.ok(exit.fx.drain>0);
 assert.equal(tick(true).drain,0);
}
console.log("Swim exit, wading delay, face contact, blink, shake, cooldown and interruption passed at 30/60/120 fps.");