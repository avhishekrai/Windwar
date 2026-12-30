import assert from "node:assert/strict";
import * as T from "three";
import {createDirector} from "./src/cinematics.js";
import {hearthScene} from "./src/hearthScene.js";
import {readFileSync} from "node:fs";
const media=JSON.parse(readFileSync("intro-media.json","utf8"));
assert.equal(hearthScene.cues.length,11);
for(const cue of hearthScene.cues){
 const recorded=media.find(m=>"/"+m.file===cue.voice);
 const reference=media.find(m=>m.file==="home-"+cue.speaker.toLowerCase()+".mp3");
 assert.ok(recorded && reference);
 assert.equal(recorded.description,reference.description);
 assert.ok(Math.abs(recorded.duration-(cue.end-cue.at))<.002);
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(67),mother=new T.Group();
const ui={aamaHouse:{x:8,y:30.5,z:-25,heat:90},cinematicActor:()=>mother};
const hero={root:new T.Group()},director=createDirector({scene},camera,hero,ui,{keys:new Set()});
for(const skip of [true,false]){
 ui.hearthSeen=false;
 assert.ok(director.start("hearth"));
 director.update(2);
 assert.equal(ui.cinematicSpeech.speaker,"Aama");
 director.pause(true);
 director.update(3);
 assert.equal(director.time,2);
 director.pause(false);
 if(skip)director.stop();
 else{
  for(const c of hearthScene.cues){
   const mid=(c.at+c.end)/2;
   director.update(mid-director.time);
   assert.equal(ui.cinematicSpeech.speaker,c.speaker);
   assert.ok(c.ne&&c.en&&c.rms.length>=19*(c.end-c.at));
  }
  director.update(5);
 }
 assert.equal(scene.children.length,0);
 assert.equal(ui.hearthSeen,true);
 assert.equal(ui.cinematic,false);
 assert.equal(camera.fov,67);
}
console.log("Hearth dialogue, pause, skip, full playback timeline and camera/light cleanup passed.");
