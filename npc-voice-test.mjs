import assert from "node:assert/strict";
import fs from "node:fs";
import {npcReplyNames,npcLine} from "./src/villagers.js";
import {createNpcVoice,voiceEntry,voiceEnvelope,splitNpcNote} from "./src/npcVoice.js";
const manifest=JSON.parse(fs.readFileSync("public/npc-voices.json","utf8"));
assert.ok(manifest.length>=38);
let covered=new Set();
function check(speaker,en){
 const record=voiceEntry(manifest,speaker,en);
 assert.ok(record,"Missing voice: "+speaker+" / "+en);
 assert.match(record.ne,/[\u0900-\u097f]/);
 assert.ok(record.duration>0&&Number.isFinite(record.at??record.start));
 assert.ok(record.rms?.length>=Math.floor(record.duration*18), "Speech envelope incomplete");
 covered.add(record);
 return record;
}
for(const name of npcReplyNames)for(let stage=0;stage<=12;stage++)for(const rescue of [false,true]){
 const s={stage,rescue};check(name,npcLine({name},s));check(name,npcLine({name},s,true));
}
for(const name of ["Aama","Maya","Tara","Bir"])for(const bridge of [false,true])for(const work of ["haul","carry"]){
 check(name,npcLine({name,route:[],work},{stage:5},false,bridge));
}
for(const name of ["Bir","Tara"])check(name,npcLine({name,work:"feed"},{stage:5},false));
for(const [speaker,en] of [
 ["Pema","I have the children. Please find our seed baskets."],
 ["Harka Baje","Take my arm, Kiran. I'll follow you down."],
 ["Aama","Put your bowl by the fire. The others are ready."],
 ["Dhanraj","Give me the rope. I can still help carry the grain."]
]){check(speaker,en);for(const sep of ["\u2022","\u0007"]){assert.deepEqual(splitNpcNote(speaker+" "+sep+" "+en),{speaker,en});}}
const sorted=[...manifest].sort((a,b)=>(a.at??a.start)-(b.at??b.start));
for(let i=1;i<sorted.length;i++)assert.ok((sorted[i-1].at??sorted[i-1].start)+sorted[i-1].duration<=(sorted[i].at??sorted[i].start)+.015,"Recorded segments overlap");
const bytes=fs.readFileSync("public/npc-voices.ogg");assert.equal(bytes.toString("ascii",0,4),"OggS");
const ui={},canvas={dataset:{}},shown=[],ended=[];
ui.endNpcChat=name=>ended.push(name);
let sources=[],context={
 state:"running",currentTime:0,destination:{},
 resume:async()=>{},
 decodeAudioData:async()=>({duration:300}),
 createGain(){return {gain:{value:1,setTargetAtTime(){}},connect(){return this;},disconnect(){}};},
 createStereoPanner(){return {pan:{setTargetAtTime(){}},connect(){return this;},disconnect(){}};},
 createBufferSource(){const item={stopped:false,start(...args){this.args=args;},stop(){this.stopped=true;},connect(n){return n;},disconnect(){}};sources.push(item);return item;}
};
const voice=createNpcVoice({slider:{value:0.8},ui,canvas,overlay:{show(...a){shown.push(a)},hide(){}},contextFactory:()=>context,fetcher:async path=>({ok:true,json:async()=>manifest,arrayBuffer:async()=>bytes.buffer})});
await voice.unlock();
const pos={x:1,y:0,z:0},player={x:0,y:0,z:0};
const en=npcLine({name:"Aama"},{stage:0});
const entry=voiceEntry(manifest,"Aama",en);
voice.speak({speaker:"Aama",en,position:pos});await new Promise(r=>setImmediate(r));
assert.equal(sources.length,1);assert.equal(sources[0].args[1],entry.at??entry.start);assert.equal(sources[0].args[2],entry.duration);
assert.equal(canvas.dataset.npcVoice,"playing");assert.equal(voice.active,true);
let idx=[...entry.rms].findIndex(c=>Number(c)>0);assert.ok(idx>=0);context.currentTime=(idx+.5)/20;
voice.update(.1,player,false,0);assert.ok(ui.npcSpeech.amount>0);assert.equal(ui.npcSpeech.speaker,"Aama");
assert.ok(voiceEnvelope(entry,entry.duration)===0);
voice.speak({speaker:"Aama",en,position:pos});await new Promise(r=>setImmediate(r));assert.equal(sources.length,1,"Repeated key stacked sound");
voice.speak({speaker:"Bir",en:npcLine({name:"Bir"},{stage:0}),position:pos});await new Promise(r=>setImmediate(r));
assert.equal(sources.length,2);assert.equal(sources[0].stopped,true);assert.ok(ended.includes("Aama"));
voice.update(.1,{x:20,y:0,z:0},false);assert.equal(voice.active,false);assert.equal(sources[1].stopped,true);assert.equal(ui.npcSpeech,null);
voice.speak({speaker:"Aama",en,position:pos});await new Promise(r=>setImmediate(r));voice.update(.1,player,true);
assert.equal(voice.active,false);assert.equal(sources[2].stopped,true);assert.equal(canvas.dataset.npcVoice,"idle");
assert.ok(shown.some(x=>x[1]?.ne));
console.log("Verified "+manifest.length+" Nepali recorded variants, "+covered.size+" runtime-reachable segments, frame-timed speech envelopes, precise sprite boundaries, repeat suppression, speaker replacement, distance and cinematic cancellation.");
