import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chatterPair,chatterTopics,createVillageChatter} from "./src/villageChatter.js";
const entries=JSON.parse(readFileSync("public/village-chatter.json","utf8"));
const media=readFileSync("public/village-chatter.ogg");
assert.equal(media.subarray(0,4).toString(),"OggS");
assert.ok(media.length<400000);
assert.equal(entries.length,14);
for(const topic of ["flood","satchel","hearth","food","thread","repair","recover"]){
 const lines=entries.filter(e=>e.topic===topic);
 assert.deepEqual(new Set(lines.map(e=>e.gender)),new Set(["male","female"]));
 for(const line of lines){
  assert.match(line.ne,/\p{Script=Devanagari}/u);
  assert.ok(line.en.length>20&&line.duration>1&&line.duration<12&&line.rms.some(v=>v>0));
  assert.ok(line.rms.length>=Math.floor(line.duration*20));
 }
}
assert.deepEqual(chatterTopics({step:"bag",stage:0}),["satchel","flood","repair"]);
assert.ok(!chatterTopics({step:"aama",stage:0}).includes("satchel"));
assert.ok(!chatterTopics({step:"fire",stage:1}).includes("thread"));
assert.ok(chatterTopics({step:"thread",stage:3}).includes("thread"));
assert.ok(!chatterTopics({step:"thread",stage:3}).includes("repair"));assert.deepEqual(chatterTopics({step:"summit",stage:13}),["recover"]);
const player={x:0,y:0,z:0};
const pos=(x,z)=>({x,y:0,z});
const actors=[{name:"Bir",available:true,position:pos(3,0)},{name:"Rupa",available:true,position:pos(4,1)},{name:"Lakpa",available:true,position:pos(30,30)},{name:"Piku",available:true,position:pos(1,0)},{name:"Tara",available:false,position:pos(2,0)}];
assert.deepEqual(chatterPair(actors,player),{female:"Rupa",male:"Bir"});
assert.equal(chatterPair([actors[0]],player),null);
assert.equal(chatterPair([{...actors[0],position:pos(50,50)},actors[1]],player),null);
const roots=Object.fromEntries(actors.map(a=>[a.name,{position:a.position,visible:true,userData:{}}]));
const ui={cinematicActor:n=>roots[n],villageChatterActors:()=>actors};
let starts=[],stops=0,caption=null,clock=0;
const param={value:0,setTargetAtTime(value){this.value=value}};
const context={
 state:"running",get currentTime(){return clock},decodeAudioData:async()=>({duration:80}),destination:{},
 createGain(){return {gain:Object.create(param),connect(o){return o},disconnect(){}}},
 createStereoPanner(){return {pan:Object.create(param),connect(o){return o},disconnect(){}}},
 createBufferSource(){return {connect(o){return o},start(_,offset,duration){starts.push({offset,duration})},stop(){stops++},disconnect(){}}}
};
const fetcher=async path=>({ok:true,json:async()=>entries,arrayBuffer:async()=>new ArrayBuffer(1)});
const canvas={dataset:{}};
const chatter=createVillageChatter({ui,canvas,slider:{value:.75},contextFactory:()=>context,fetcher,random:()=>0,overlay:{show(s,l){caption=[s,l.en]},hide(){caption=null}}});
await chatter.unlock();assert.ok(chatter.ready);
const state={stage:0,step:"bag"};
for(let i=0;i<8;i++){clock+=.5;chatter.update(.5,player,state,10);}
assert.equal(canvas.dataset.villageChatterTopic,"satchel");
assert.ok(chatter.active&&starts.length===1);
assert.equal(ui.villageChatter.speaker,"Bir");
assert.equal(ui.villageChatter.listener,"Rupa");
assert.equal(caption[0],"Bir");
const nearGain=+canvas.dataset.chatterVolume;
const levels=[nearGain];
for(const x of [-4,-8,-12,-15]){
 clock+=.02;chatter.update(.02,{x,y:0,z:0},state,10);levels.push(+canvas.dataset.chatterVolume);
}
assert(levels[0]>0&&levels.at(-1)===0,"speech becomes silent at range");
for(let i=1;i<levels.length;i++)assert(levels[i]<=levels[i-1],"speech attenuation must not increase while departing");
clock+=.02;chatter.update(.02,player,state,10);
assert(+canvas.dataset.chatterVolume>levels.at(-1),"approach restores speech smoothly");

clock+=starts[0].duration+.1;chatter.update(.1,player,state,10);
assert.equal(ui.villageChatter.speaker,null);
clock+=1;chatter.update(.5,player,state,10);clock+=.5;chatter.update(.5,player,state,10);
assert.equal(starts.length,2);assert.equal(ui.villageChatter.speaker,"Rupa");
assert.equal(ui.villageChatter.listener,"Bir");
chatter.update(.1,player,state,10,true);assert.ok(!chatter.active&&ui.villageChatter===null&&caption===null&&stops>=2);
for(let i=0;i<100;i++){clock+=.5;chatter.update(.5,player,state,23);}
assert.equal(starts.length,2);
chatter.reset();
for(let i=0;i<8;i++){clock+=.5;chatter.update(.5,player,state,12);}
assert.ok(chatter.active);
chatter.update(.1,player,{stage:1,step:"fire"},12);
assert.ok(!chatter.active);
console.log("Village chatter: 14 original Nepali clips, chapter gates, eligible nearby pair, turn taking, listener/voice envelope, night/cinematic and stage cancellation verified.");