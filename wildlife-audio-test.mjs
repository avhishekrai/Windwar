import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createWildlifeAudio,soundChoice,spatialCall} from "./src/wildlifeAudio.js";
const manifest=JSON.parse(readFileSync("wildlife-audio.json","utf8"));
assert.equal(manifest.length,7);
for(const {file,sha256,source,license} of manifest){
 const data=readFileSync("public/wildlife-audio/"+file);
 assert.equal(createHash("sha256").update(data).digest("hex"),sha256);
 assert.ok(source.startsWith("https://commons.wikimedia.org/wiki/File:")&&license);
}
assert.equal(soundChoice(5,"call",false),"wolf");
assert.equal(soundChoice(5,"bite",false),"wolfThreat");
assert.equal(soundChoice(0,"court",false),"deer");
assert.equal(soundChoice(1,"graze",false),null);
assert.equal(soundChoice(4,"forage",false),"boar");
assert.equal(soundChoice(3,"flee",false),"thump");
assert.equal(spatialCall(40,40,0,0,0,34).level,0);
assert(spatialCall(12,0,0,0,0,34).pan>.8);
assert(spatialCall(-12,0,0,0,0,34).pan<-.8);
assert(spatialCall(4,0,0,0,0,34).level>spatialCall(28,0,0,0,0,34).level);
console.log("Verified seven licensed wildlife recordings, situational call choice and distance/directional attenuation.");

const events=[],gainParams=[],sources=[];
function param(v=0){return {value:v,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v},setTargetAtTime(v,t,tau){this.value=v;events.push({v,t,tau})}}}
function node(extra={}){return {...extra,connect(n){return n},disconnect(){}}}
const wave=new Float32Array(8000).fill(.025);
const sample={length:wave.length,sampleRate:8000,numberOfChannels:1,duration:1,getChannelData:()=>wave};
const ctx={state:"running",currentTime:0,createBuffer:()=>({...sample,getChannelData:()=>new Float32Array(8000)}),decodeAudioData:async()=>sample,createGain:()=>{const gain=param();gainParams.push(gain);return node({gain})},createBiquadFilter:()=>node({frequency:param()}),createStereoPanner:()=>node({pan:param()}),createBufferSource:()=>{const n=node({playbackRate:param(1),start(){sources.push(this)}});return n}};
const originalFetch=globalThis.fetch;globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});
try{
 const wildlife=createWildlifeAudio(ctx,{},()=>true);await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 wildlife.listener({x:0,z:0},0);wildlife.animal(5,"call",2,0,0);assert.equal(sources.length,1);
 const spatial=gainParams[1],near=spatial.value;
 wildlife.listener({x:-10,z:0},0);const middle=spatial.value;assert(middle<near&&middle>0);
 wildlife.listener({x:-60,z:0},0);assert.equal(spatial.value,0);
 wildlife.listener({x:1,z:0},0);assert(spatial.value>middle);assert(events.some(e=>e.tau===.22));
 sources[0].onended();const before=events.length;wildlife.listener({x:-60,z:0},0);assert.equal(events.length,before,"finished voices must release spatial nodes");
}finally{globalThis.fetch=originalFetch;}
console.log("Verified active wildlife recording volume responds gradually to walk-away and approach, releasing completed sources.");