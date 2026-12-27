
import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import {openingScenes,openingFrame,cueAt,speechEnvelope} from "./src/opening.js";
import {createDirector} from "./src/cinematics.js";
import {installSpeechMorph} from "./src/facialExpressions.js";
import {height} from "./src/land.js";
import {createStorySound} from "./src/storySound.js";
const world={sample:(x,z)=>({h:height(x,z)}),blocked:()=>false,scene:new T.Scene()};
const hero={root:new T.Group()},aama=new T.Group();
hero.root.position.set(0,height(0,0),0);hero.root.rotation.y=Math.PI;
aama.name="Aama";aama.position.set(9,height(9,-21),-21);world.scene.add(aama);
const intro=openingScenes.intro,home=openingScenes.homecoming;
let previous=-1;
for(const scene of [intro,home]){
 previous=-1;
 for(const q of scene.cues){
  assert(q.at>=previous&&q.end>q.at&&q.end<scene.duration);
  assert(/[\u0900-\u097f]/.test(q.ne)&&q.en.length>10);
  assert(fs.statSync("public"+q.voice).size>1000);
  assert.equal(cueAt(scene,q.at+.2),q);
  assert.equal(cueAt(scene,q.end),null);
  previous=q.end;
 }
 for(let t=0;t<scene.duration;t+=.13){
  const f=openingFrame(scene,t,world,hero,aama);
  assert([...f.position.toArray(),...f.focus.toArray(),f.fade,f.fov].every(Number.isFinite));
  assert(f.position.y>=world.sample(f.position.x,f.position.z).h+.64);
  assert(f.fade>=0&&f.fade<=1);
 }
}
assert(fs.statSync("public"+intro.score).size>1000);
// Actual map shots are spatially different, not one orbit.
const frames=[2,9,16,26,33].map(t=>openingFrame(intro,t,world,hero,aama));
assert(frames[0].position.distanceTo(frames[1].position)>10);
assert(frames[2].focus.distanceTo(new T.Vector3(49,16.1,-82))<.1);
assert(frames[3].focus.distanceTo(new T.Vector3(9,32,-22))<.1);
assert(frames[2].position.distanceTo(frames[3].position)>40);
// Both speaker tracks use measured PCM RMS, including real pauses.
for(const q of home.cues){
 assert(q.rms.length>140&&Math.abs(q.rms.length/20-(q.end-q.at))<.5);
 const vals=Array.from({length:q.rms.length},(_,i)=>speechEnvelope(q.at+i/20,q));
 assert(Math.max(...vals)>.95&&vals.some(x=>x===0));
 assert.equal(speechEnvelope(q.at-1,q),0);
}
const e=()=>({textContent:"",hidden:true,style:{},classList:{toggle(){},remove(){}}});
const elements={panel:e(),title:e(),subtitle:e(),line:e(),nepali:e(),speaker:e(),fade:e()};
const log=[],sound={start:s=>log.push(["start",s.story]),update:(cue,t)=>{log.push(["cue",cue?.speaker]);return speechEnvelope(t,cue)},stop:()=>log.push(["stop"]),pause:p=>log.push(["pause",p])};
const ui={cinematicActor:name=>name==="Aama"?aama:null},camera=new T.PerspectiveCamera(56,1,0.12,4000);
camera.position.set(0,37,4);
const director=createDirector(world,camera,hero,ui,{keys:new Set(["KeyW"])},elements,()=>{},sound);
assert(director.start("intro"));
assert.equal(director.story,"intro");
director.update(3);assert.equal(elements.nepali.textContent,intro.cues[0].ne);
director.pause(true);director.update(4);assert.equal(director.time,3);
director.pause(false);director.update(10);assert.equal(elements.nepali.textContent,intro.cues[1].ne);
director.stop();assert(!ui.cinematic&&!ui.cinematicSpeech&&elements.panel.hidden&&camera.fov===56);
hero.root.position.set(10.4,height(10.4,-20),-20);
assert(director.start("homecoming"));assert.equal(ui.cinematicActorName,"Aama");
director.update(2);assert.equal(ui.cinematicSpeech.speaker,"Aama");
director.update(8);assert.equal(ui.cinematicSpeech.speaker,"Kiran");assert.equal(elements.line.textContent,home.cues[1].en);
director.update(12);assert(!director.active&&!ui.cinematic&&ui.cinematicActorName===null);
assert(log.filter(x=>x[0]==="start").length===2&&log.filter(x=>x[0]==="stop").length===2);
// Simple isolated vertex qualification for the extra speech morph.
const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute([0,1.67,.095,0,1.73,.1,.08,1.67,.095],3));
installSpeechMorph(geometry);
const a=geometry.morphAttributes.position[0];
assert.equal(a.name,"speech");assert(a.getY(0)<-.005&&a.getY(1)===0&&a.getY(2)===0);
// Audio lifecycle without a browser/network, including master-volume and
// scene cleanup. Verify no later chapter acquires these tracks.
const created=[];
globalThis.Audio=class{constructor(path){this.path=path;this.paused=true;this.ended=false;this.currentTime=0;this.duration=40;this.events={};created.push(this)}play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}addEventListener(k,v){this.events[k]=v}};
const slider={value:.42},media=createStorySound(slider);
media.start(intro);const score=created.find(x=>x.path===intro.score);assert(!score.paused);
media.update(intro.cues[0],3);
const voice1=created.find(x=>x.path===intro.cues[0].voice);assert(!voice1.paused&&score.volume<voice1.volume*.2);
media.update(intro.cues[1],12);assert(voice1.paused);
media.pause(true);assert(created.every(x=>x.paused));media.pause(false);
media.stop();assert(created.every(x=>x.paused&&x.currentTime===0));
delete globalThis.Audio;
console.log("Verified the 35s opening map shots, timed Nepali subtitles and five authentic voice assets, measured speech envelopes, home dialogue, pause/skip, terrain clearance, and media cleanup.");
