import assert from "node:assert/strict";
import fs from "node:fs";
import {npcReplyNames,npcLine} from "./src/villagers.js";
import {createNpcVoice,voiceEntry,voiceEnvelope,splitNpcNote} from "./src/npcVoice.js";
const manifest=JSON.parse(fs.readFileSync("public/npc-voices.json","utf8"));
assert.ok(manifest.length>=46);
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
const newCast=["Lakpa","Sanu","Nawang","Rupa","Piku","Nima Junior","Tara Junior","Sonam"];
const newLines=[
 "I carry firewood before the evening rain.",
 "The millet needs water, but the roots must not stay flooded.",
 "We keep the water jars full for everyone.",
 "The children play here where we can keep an eye on them.",
 "Look! I found a pretty leaf.",
 "I am helping to count the baskets.",
 "I like to play beside my family.",
 "I want to help carry the seeds when I grow up."
];
for(let i=0;i<newCast.length;i++){
 const name=newCast[i],en=newLines[i];assert.ok(npcReplyNames.includes(name));
 assert.equal(npcLine({name},{stage:0}),en);
 const record=check(name,en);assert.equal(record.speaker,name);
 assert.ok(Array.from(record.rms,Number).filter(v=>v>0).length>20,"Empty child/adult speech");
}
const sorted=[...manifest].sort((a,b)=>(a.at??a.start)-(b.at??b.start));
for(let i=1;i<sorted.length;i++)assert.ok((sorted[i-1].at??sorted[i-1].start)+sorted[i-1].duration<=(sorted[i].at??sorted[i].start)+.015,"Recorded segments overlap");
const bytes=fs.readFileSync("public/npc-voices.ogg");assert.equal(bytes.toString("ascii",0,4),"OggS");
let cursor=0,lastPage=-1,lastGranule=0,serial=null,eos=0,padding=0;
while(cursor<bytes.length){
 assert.equal(bytes.toString("ascii",cursor,cursor+4),"OggS");
 const pageFlags=bytes[cursor+5],granule=Number(bytes.readBigInt64LE(cursor+6));
 const pageSerial=bytes.readUInt32LE(cursor+14),sequence=bytes.readUInt32LE(cursor+18),segments=bytes[cursor+26];
 if(serial===null)serial=pageSerial;
 assert.equal(pageSerial,serial,"Voice sprite must be one logical Opus stream");
 assert.equal(sequence,lastPage+1,"Voice page sequence discontinuity");
 lastPage=sequence;
 let n=0;for(let i=0;i<segments;i++)n+=bytes[cursor+27+i];
 const start=cursor+27+segments;
 if(pageFlags&2){assert.equal(bytes.toString("ascii",start,start+8),"OpusHead");padding=bytes.readUInt16LE(start+10);}
 if(granule>=0){assert.ok(granule>=lastGranule,"Opus granules must be monotonic");lastGranule=granule;}
 if(pageFlags&4)eos++;
 cursor=start+n;
}
assert.equal(cursor,bytes.length);assert.equal(eos,1);
const decodedDuration=(lastGranule-padding)/48000;
assert.ok(decodedDuration>=sorted.at(-1).at+sorted.at(-1).duration);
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
const nearVolume=+canvas.dataset.npcVoiceVolume;
let prevVolume=nearVolume;
for(const x of [-2,-4,-6,-9]){
 voice.update(.01,{x,y:0,z:0},false);
 const v=+canvas.dataset.npcVoiceVolume;assert(v<=prevVolume);prevVolume=v;
}
assert.equal(prevVolume,0);assert(voice.active,"silent before interruption");
voice.update(.01,player,false);
assert(+canvas.dataset.npcVoiceVolume>0);

voice.speak({speaker:"Aama",en,position:pos});await new Promise(r=>setImmediate(r));assert.equal(sources.length,1,"Repeated key stacked sound");
voice.speak({speaker:"Bir",en:npcLine({name:"Bir"},{stage:0}),position:pos});await new Promise(r=>setImmediate(r));
assert.equal(sources.length,2);assert.equal(sources[0].stopped,true);assert.ok(ended.includes("Aama"));
voice.update(.1,{x:20,y:0,z:0},false);assert.equal(voice.active,false);assert.equal(sources[1].stopped,true);assert.equal(ui.npcSpeech,null);
voice.speak({speaker:"Aama",en,position:pos});await new Promise(r=>setImmediate(r));voice.update(.1,player,true);
assert.equal(voice.active,false);assert.equal(sources[2].stopped,true);assert.equal(canvas.dataset.npcVoice,"idle");
assert.ok(shown.some(x=>x[1]?.ne));
for(let i=0;i<newCast.length;i++){
 const speaker=newCast[i],entry=voiceEntry(manifest,speaker,newLines[i]);
 context.currentTime=100+i*5;
 voice.speak({speaker,en:newLines[i],position:pos});
 await new Promise(r=>setImmediate(r));
 assert.equal(canvas.dataset.npcVoice,"playing");
 assert.deepEqual(sources.at(-1).args,[0,entry.at,entry.duration]);
 const peak=Array.from(entry.rms,Number).findIndex(v=>v>=7);
 assert.ok(peak>=0);
 context.currentTime+=(peak+.2)/20;
 voice.update(.1,player,false);
 assert.equal(ui.npcSpeech.speaker,speaker);
 assert.ok(ui.npcSpeech.amount>0.5);
 assert.equal(shown.at(-1)[1].ne,entry.ne);
 voice.stop();
}
console.log("Verified "+manifest.length+" Nepali recorded variants, "+covered.size+" runtime-reachable segments, frame-timed speech envelopes, precise sprite boundaries, repeat suppression, speaker replacement, distance and cinematic cancellation.");
