import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {trailVoice,cues} from "./src/trailVoice.js";
const audio=[];
let now=0, blocked=false;
Object.defineProperty(globalThis,"performance",{value:{now:()=>now},configurable:true});
globalThis.Audio=class {
  src=""; paused=true; ended=false; currentTime=0; plays=[];
  constructor(){audio.push(this)}
  play(){this.plays.push(this.src);this.ended=false;this.paused=blocked;return blocked?Promise.reject(new Error("blocked")):Promise.resolve()}
  pause(){this.paused=true}
};
const v={value:"0.75",addEventListener(){}}, trail=trailVoice(v);
const go=(s,d=3,enabled=true,urgent=false,done=false)=>trail.update({s,delta:.1,done},d,enabled,urgent);
assert.equal(cues.length,14);
for(const [s,line] of cues){
  assert.equal(go(s-1),"");
  assert.equal(go(s),line);
  assert.equal(trail.active,true);
  assert.equal(trail.performance.talking,false);
  assert.equal(trail.performance.gesturing,true);
  assert.equal(trail.performance.recorded,false);
  assert.deepEqual(trail.performance.features.slice(0,3),[0,0,0]);
  now+=30000;
  assert.equal(go(s),"");
  now+=4500;
}
assert.deepEqual(audio[0].plays,[],"all fourteen synthetic cues remain silent");
assert.equal(audio[0].src,"");
trail.reset();
const features=[[255,40,20,200],[255,40,20,200]];
assert.equal(trail.replace(0,"blob:recording-one",features,12),true);
assert.equal(go(10),cues[0][1]);
assert.deepEqual(audio[0].plays,["blob:recording-one"]);
assert.equal(trail.performance.recorded,true);assert.equal(trail.performance.talking,true);
assert.equal(trail.performance.features[0],1);assert.equal(audio[0].volume,.75);
now+=9500;
assert.equal(go(10),cues[0][1],"long genuine recording is not cut off early");
audio[0].ended=true;
assert.equal(go(10),"");
now+=4500;
assert.equal(go(95),cues[1][1]);assert.equal(trail.performance.talking,false);
assert.equal(go(95,13),"");assert.equal(trail.active,false);
assert.equal(trail.performance.gesturing,false);
trail.reset(900);
assert.equal(go(cues[10][0]+1),cues[10][1],"skipped cues do not queue");
assert.equal(go(1041,3,true,true),"");
trail.reset();
blocked=true;
assert.equal(go(10),cues[0][1]);
assert.equal(trail.performance.talking,false,"autoplay block stays caption-only");
now+=13000;
assert.equal(go(10),"");
assert.equal(createHash("sha256").update(readFileSync("public/nims-quote.mp3")).digest("hex"),"a5c1e350e3739c4062fe029bbdcf3a5fee92bc302401eca700b3c812bf2cf127");
if(existsSync("giving_up_is_not_in_the_blood_vocals.mp3")) assert.deepEqual(readFileSync("public/nims-quote.mp3"),readFileSync("giving_up_is_not_in_the_blood_vocals.mp3"),"user's original greeting unchanged");
assert.ok(!readFileSync("src/nims.js","utf8").includes("guideDub"),"runtime must not inject synthetic guide speech");
console.log("14 silent captions, recorded-only playback, original greeting, lip features, playback failure and progression passed");
