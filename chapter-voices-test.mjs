import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {missions} from "./src/kirat.js";
import {chapterScene} from "./src/chapterScene.js";
import {openingScenes} from "./src/opening.js";
import {hearthScene} from "./src/hearthScene.js";
import {foodScenes} from "./src/foodScene.js";
import {createDirector} from "./src/cinematics.js";
const read=file=>JSON.parse(readFileSync(file,"utf8"));
const cast=read("chapter-cast.json"),media=read("intro-media.json");
const seen=new Set();
function check(scene){
 let end=0;
 for(const c of scene.cues){
  const name=c.speaker.replace(" (narration)","");
  const entry=media.find(m=>"/"+m.file===c.voice);
  assert.ok(entry&&cast[name],name);
  assert.equal(entry.description,name+" (Nepali "+cast[name][0]+"Neural)");
  if(entry.profile)assert.deepEqual(entry.profile,cast[name]);
  assert.ok(c.at>=end&&c.end<=scene.duration&&c.end>c.at&&c.ne&&c.en);
  if(!c.voice.startsWith("/intro-"))assert.ok(c.rms.length>=entry.duration*19);
  end=c.end;seen.add(c.voice);
 }
}
for(const scene of [openingScenes.intro,openingScenes.homecoming,hearthScene,...Object.values(foodScenes)])check(scene);
for(const [i,m] of missions.entries()){
 if(i<3)continue;
 for(const rescue of m.id==="storm"?[true,false]:[false]){
  const scene=chapterScene(m,i+1,missions.length,rescue);
  check(scene);
  const ui={},sound={start(){},stop(){},pause(){},update(c){return c?.5:0}};
  const screen={panel:{},title:{},subtitle:{},line:{},nepali:{},speaker:{},fade:{style:{}}};
  const director=createDirector({sample:()=>({h:0}),heightAt:()=>0},new T.PerspectiveCamera(),{root:new T.Group()},ui,{keys:new Set()},screen,undefined,sound);
  assert.ok(director.start(scene));
  for(const cue of scene.cues){
   director.update(cue.at+.2-director.time);
   assert.equal(screen.nepali.textContent,cue.ne);
   assert.equal(ui.cinematicSpeech.speaker,cue.speaker);
   director.pause(true);
   const t=director.time;director.update(1);assert.equal(director.time,t);director.pause(false);
  }
  director.update(scene.duration);
  assert.equal(ui.cinematicSpeech,null);
  assert.ok(!director.active);
 }
}
assert.equal(seen.size,media.length-1);
console.log("Verified",seen.size,"Nepali clips across",missions.length,"chapters, both rescue choices, speaker profiles and subtitle timing.");
