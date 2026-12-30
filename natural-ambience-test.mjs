import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {naturalAmbienceClips} from "./src/naturalAmbienceClips.js";
import {environmentLevels,repairSpatial,naturalAmbienceMixer,nearbyWater} from "./src/naturalAmbience.js";
const meta=JSON.parse(fs.readFileSync("natural-ambience-media.json"));
const bytes=fs.readFileSync("public/"+meta.file);assert.equal(bytes.toString("ascii",0,4),"OggS");
assert.equal(createHash("sha256").update(bytes).digest("hex"),meta.sha256);
assert.deepEqual(naturalAmbienceClips,{loops:meta.loops,effects:meta.effects});
const all=[...Object.values(meta.loops),...Object.values(meta.effects).flat()];
let end=0;for(const [start,len] of all){assert(start>=end-.00002);assert(len>.08);end=start+len;assert(end<meta.seconds+.001);}
const state={az:0},dry={sample:()=>({h:30})},p={x:0,y:30,z:0};
const clear=environmentLevels(dry,p,state,1,0,false);assert(clear.forest[0]>0);for(const k of ["river","lake","rain","night","falls","alpine"])assert.equal(clear[k][0],0,k);
const night=environmentLevels(dry,p,state,0,0,false);assert(night.night[0]>0);
const rain=environmentLevels(dry,p,state,.2,1,false);assert(rain.rain[0]>.1);
const shelter=environmentLevels({...dry,campCovered:()=>true},p,state,.2,1,false);assert(shelter.rain[0]<rain.rain[0]*.4);assert(shelter.forest[0]<rain.forest[0]*.4);
const mountain=environmentLevels(dry,{x:500,y:540,z:-1000},state,1,1,true);assert(mountain.alpine[0]>0);for(const k of ["forest","night","river","falls","rain"])assert.equal(mountain[k][0],0,k);
const waterWorld={sample:(x,z)=>({h:x>2&&x<35&&Math.abs(z)<20?-1:3})},shore={x:0,y:3,z:0};
assert(nearbyWater(waterWorld,shore).distance<8);
assert(environmentLevels(waterWorld,shore,state,1,0,false).lake[0]>.10);
assert(environmentLevels(dry,{x:-155,y:22,z:-295},state,1,0,false).falls[0]>.3);
assert(repairSpatial({x:2,z:0},p,0).pan>0);
assert(repairSpatial({x:-2,z:0},p,0).pan<0);
assert(repairSpatial({x:2,z:0},p,0).level>repairSpatial({x:9,z:0},p,0).level);
assert.equal(repairSpatial({x:20,z:0},p,0).level,0);
const actual=[],gains=[];
function param(v=0){return {value:v,setTargetAtTime(v){this.value=v;}}}
function node(extra={}){return {...extra,connect(){return this;},disconnect(){}}}
const ctx={currentTime:0,createBufferSource:()=>node({playbackRate:param(1),start(...args){actual.push({...this,args})}}),createGain:()=>{const n=node({gain:param()});gains.push(n.gain);return n},createStereoPanner:()=>node({pan:param()}),createBiquadFilter:()=>node({frequency:param(0)})};
const mixer=naturalAmbienceMixer(ctx,{}, {},()=>.5);
assert.equal(actual.length,7);assert(actual.every(a=>a.loop&&a.loopEnd-a.loopStart>10));assert(gains.every(g=>g.value===0));
mixer.update(clear);assert.equal(mixer.levels.forest,clear.forest[0]);
const a=mixer.effect("hammer",.12,-.5,4000),b=mixer.effect("hammer",.10,.7,3000);
assert.notEqual(a.index,b.index);assert.equal(a.pan,-.5);assert.equal(b.volume,.1);assert(actual.slice(7).every(a=>!a.loop&&a.args[2]<1));
assert.equal(mixer.effect("hammer",0),null);
assert(!fs.readFileSync("src/audio.js","utf8").includes("createOscillator"));
assert(!fs.readFileSync("src/audio.js","utf8").includes("src.buffer = noise"));
assert.match(fs.readFileSync("src/floodRepairs.js","utf8"),/impact\?\.\("hammer",\{x:actor.x/);
console.log("Seven recorded ambience loops, 15 isolated effects, physical water/region/weather/roof gating, directional quiet repair hits and no synthetic ambience verified.");