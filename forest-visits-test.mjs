import assert from "node:assert/strict";
import {reflections} from "./src/forestSound.js";
import {forestVisits,findGlimpse,inDeepForest} from "./src/forestVisits.js";
import {settlements} from "./src/valleyMap.js";
const p={x:-123,y:16,z:13};
assert.ok(inDeepForest(p));
for(const [,x,z] of settlements)assert.ok(!inDeepForest({x,y:20,z}));
assert.ok(!inDeepForest({x:0,y:325,z:-960}));
const trunk=[-121,16,0,.38,10];
const world={heightAt:()=>16,sample:()=>({h:16,slope:0}),blocked:()=>false,obstacles:new Map([[-16*4096,[trunk]]])};
const rand=()=>.2;
assert.ok(findGlimpse(world,p,0,rand));
assert.ok(!findGlimpse(world,p,Math.PI,rand));
assert.ok(!findGlimpse({...world,blocked:()=>true},p,0,rand));
function simulate(hour,random,blocked=false){
 const hits=[],sightings=[];
 let t=0;
 const tick=forestVisits(world,{drum:(...args)=>hits.push([t,...args])},random);
 for(;t<65;t+=.05){
   const g=tick(.05,p,hour,0,blocked);
   if(g)sightings.push(g);
 }
 return {hits,sightings};
}
const night=simulate(20,rand),day=simulate(12,rand);
assert.ok(night.hits[0][0]<day.hits[0][0]);
assert.ok(night.hits.length===4&&night.hits.every(([,pan,level])=>pan>0&&level>0));
assert.equal(night.sightings.filter(g=>g.pose.since===0).length,3);
assert.ok(night.sightings.length>50&&night.sightings.length<140);
assert.ok(night.sightings.at(-1).fade<.05);
assert.ok(Math.abs(night.sightings.at(-1).x-night.sightings[0].x)>.6);
assert.equal(simulate(20,rand,true).hits.length,0);
const soundOnly=simulate(19,()=>.72);
assert.equal(soundOnly.sightings.length,0);
assert.equal(soundOnly.hits.length,4);
const bank={heightAt:(x,z)=>Math.hypot(x-p.x,z-p.z)>24?24:16};
const taps=reflections(bank,p,{x:-120,z:0},0);
assert.ok(taps.length>4&&taps.every(r=>r.delay>.014&&r.delay<.55&&r.gain>0));
const turned=reflections(bank,p,{x:-120,z:0},Math.PI);
assert.ok(taps.every((r,i)=>Math.abs(r.pan+turned[i].pan)<1e-6));
assert.equal(reflections({heightAt:()=>16},p,{x:-120,z:0},0).length,0);
console.log("Forest boundaries, visibility, direction, sound-only calls, quiet scenes, retreat and cooldown passed.");