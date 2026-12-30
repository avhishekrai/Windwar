import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import * as T from "three";
import {footstepClips} from "./src/footstepClips.js";
import {footfallClock,footstepSurface,footstepMixer} from "./src/footstepAudio.js";
import {trail} from "./src/land.js";
const meta=JSON.parse(fs.readFileSync("footsteps-media.json")),media=fs.readFileSync("public/"+meta.file);
assert.equal(media.toString("ascii",0,4),"OggS");
assert.equal(createHash("sha256").update(media).digest("hex"),meta.sha256);
assert.deepEqual(meta.clips,footstepClips);
assert.equal(Object.values(meta.clips).flat().length,69);
let previous=0;for(const bank of Object.values(meta.clips))for(const [start,len] of bank){assert(start>=previous-.00002);assert(len>.09);previous=start+len;assert(previous<meta.seconds+.005);}
const w={sample:()=>({h:30.5,slope:0})};
const f={x:trail(0),z:0,y:30.5};
assert.equal(footstepSurface({...w,bridgeDeck:()=>30.5},f),"wood");
assert.equal(footstepSurface({...w,houseFloor:()=>30.5},f),"wood");
assert.equal(footstepSurface({...w,campFloor:()=>30.5},f),"wood");
assert.equal(footstepSurface(w,{x:0,z:-38,y:30.5}),"rock");
assert.equal(footstepSurface({...w,snowDepth:.13},f),"snow");
assert.equal(footstepSurface(w,f,.85),"mud");
assert.equal(footstepSurface({...w,sample:()=>({h:-.2,slope:0})},{x:0,y:-.2,z:-118}),"water");
const played=[];let ctx={currentTime:0,createBufferSource:()=>({playbackRate:{value:1},connect(){return this},disconnect(){},start(...args){played.push(args)}}),createGain:()=>({gain:{value:0},connect(){return this},disconnect(){}}),createStereoPanner:()=>({pan:{value:0},connect(){return this},disconnect(){}})};
const mix=footstepMixer(ctx,{}, {},()=>.5);
const a=mix("grass",{side:"l"});
assert.equal(a.key,"grass");assert.ok(a.loudness<.5);
ctx.currentTime=.02;assert.equal(mix("grass"),null);
ctx.currentTime=.5;const b=mix("grass",{side:"r"});assert.notEqual(a.index,b.index);
ctx.currentTime=1;assert.equal(mix("grass",{fast:true}).key,"grassRun");
ctx.currentTime=1.5;assert.ok(mix("grass",{crouch:true}).loudness<a.loudness);
assert.equal(played.length,4);
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).substring(1));return{ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const {plantFeet,clearFooting,movementSpeed,strideSpeed}=await import("./src/footing.js");
const hero=await loadHero({appearance:"refined"}),p=hero.root.position;
const actualWorld={sample:()=>({h:0,slope:0})};
for(const clip of ["walk","run","crouch_fwd_l"]){
 clearFooting(hero);p.set(0,0,0);hero.root.rotation.y=0;
 const step=footfallClock(),speed=movementSpeed[clip],stride=strideSpeed[clip]*hero.clips[clip].duration/2;
 let actual=0,events=[],time=0;
 for(let i=0;i<360;i++){
  time=i/60;p.z=time*speed;
  hero.animate(clip,1/60,speed/strideSpeed[clip]);
  let contacts=[];plantFeet(hero,actualWorld,{dt:1/60,moving:true,clip,onContact:(side,point)=>{actual++;contacts.push({side,point});}});
  const ev=step.tick(p,{dt:1/60,active:true,moving:true,grounded:true,contacts,stride,fast:clip==="run",crouch:clip==="crouch_fwd_l"});
  if(ev)events.push([time,ev.side,contacts.length]);
 }
 console.log(clip,"duration",hero.clips[clip].duration,"stride",stride.toFixed(2),"stance events",actual,"played",events.length,"matched",events.filter(v=>v[2]).length,JSON.stringify(events.slice(0,10)));
 assert(actual>=5);assert(events.length>=7&&events.length<=36);
 assert(events.filter(v=>v[2]).length>=Math.ceil(events.length*.50),"most sounds must be actual animated contacts");
 for(let i=1;i<events.length;i++){assert(events[i][0]-events[i-1][0]>.115);assert.notEqual(events[i][1],events[i-1][1]);}
 for(let i=0;i<30;i++)assert.equal(step.tick(p,{dt:1/60,active:true,moving:false,grounded:true,contacts:[{side:"l",point:p}],stride}),null);
 p.x+=100;assert.equal(step.tick(p,{dt:1/60,active:true,moving:true,grounded:true,contacts:[{side:"l",point:p}],stride}),null);
 assert.equal(step.tick(p,{dt:1/60,active:false,moving:true,grounded:true,contacts:[{side:"r",point:p}],stride}),null);
}
console.log("Verified recorded sprite, surface selection, no repeated clips, distinct run/crouch, 3 actual animated gaits, no idle/teleport steps.");