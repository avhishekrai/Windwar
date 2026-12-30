
import {MathUtils} from "three";
const clips={wolf:"/wildlife-audio/wolf.ogg",bear:"/wildlife-audio/bear.ogg",deer:"/wildlife-audio/deer.ogg",fox:"/wildlife-audio/fox.ogg",boar:"/wildlife-audio/boar.ogg",rabbit:"/wildlife-audio/rabbit.flac",bird:"/wildlife-audio/bird.ogg"};
const kinds=["deer","deer","fox","rabbit","boar","wolf","bear"];
const urgent=new Set(["warn","swipe","bite","flee","stagger","attack","chase"]);
const social=new Set(["call","court","mate","young","den","feed","carry"]);
export function soundChoice(kind,action,young){
 const type=kinds[kind];
 if(!type)return null;
 if(type==="rabbit")return urgent.has(action)?"thump":young&&action==="young"?"rabbit":null;
 if(type==="deer")return (kind===0&&(action==="court"||action==="call"||action==="mate"))?"deer":urgent.has(action)?"rustle":null;
 if(type==="wolf")return urgent.has(action)?"wolfThreat":action==="call"||action==="court"||action==="den"||young&&social.has(action)?"wolf":null;
 if(type==="bear")return urgent.has(action)||young&&social.has(action)?"bear":action==="call"?"bear":null;
 if(type==="boar")return urgent.has(action)||action==="call"||action==="graze"||action==="forage"||young&&social.has(action)?"boar":null;
 if(type==="fox")return urgent.has(action)||action==="call"||action==="court"||young&&social.has(action)?"fox":null;
 return null;
}
export function spatialCall(x,z,lx,lz,az,maxDistance){
 const dx=x-lx,dz=z-lz,d=Math.hypot(dx,dz);
 return {distance:d,pan:MathUtils.clamp((Math.cos(az)*dx-Math.sin(az)*dz)/Math.max(d,1),-1,1)*.86,level:d>maxDistance?0:Math.max(0,1-d/maxDistance)**1.5/(1+d*.055)};
}
function mono(ctx,buffer){
 const out=ctx.createBuffer(1,buffer.length,buffer.sampleRate),data=out.getChannelData(0);
 for(let ch=0;ch<buffer.numberOfChannels;ch++){const s=buffer.getChannelData(ch);for(let i=0;i<s.length;i++)data[i]+=s[i]/buffer.numberOfChannels;}
 return out;
}
function slices(buffer,type){
 const data=buffer.getChannelData(0),sr=buffer.sampleRate,win=type==="wolf"?5.2:type==="deer"?2.7:type==="bird"?2.8:type==="bear"?1.75:type==="rabbit"?1.5:2.1;
 const raw=[];
 for(let start=.12;start+win<buffer.duration;start+=win*.61){
   let peak=0,energy=0,active=0;const from=Math.floor(start*sr),end=Math.min(data.length,Math.floor((start+win)*sr));
   for(let i=from;i<end;i+=5){const y=Math.abs(data[i]);peak=Math.max(peak,y);energy+=y*y;if(y>.01)active++;}
   const rms=Math.sqrt(energy/Math.max(1,(end-from)/5));
   raw.push({start,len:win,peak,rms,score:rms*Math.min(1,active/500)});
 }
 if(!raw.length)raw.push({start:0,len:buffer.duration,peak:.2,rms:.04,score:.04});
 return raw.sort((a,b)=>b.score-a.score).slice(0,5);
}
export function createWildlifeAudio(ctx,master,recordedMovement){
 const decoded=new Map(),cooldown=new Map(),listener={x:0,z:0,az:0};let active=0,lastCall=-100;const emitters=new Set();
 for(const [name,url] of Object.entries(clips))fetch(url).then(r=>{if(!r.ok)throw Error(name);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{const sample=mono(ctx,b);decoded.set(name,{sample,slices:slices(sample,name)});}).catch(()=>{});
 function chain(pan,level,duration,distance,origin){
  const gain=ctx.createGain(),spatial=ctx.createGain(),filter=ctx.createBiquadFilter(),p=ctx.createStereoPanner(),now=ctx.currentTime;
  filter.type="lowpass";filter.frequency.value=MathUtils.lerp(7500,900,Math.min(1,distance/42));
  p.pan.value=pan;filter.connect(gain).connect(spatial).connect(p).connect(master);spatial.gain.value=1;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(Math.max(.0002,level),now+Math.min(.12,duration*.20));gain.gain.setValueAtTime(Math.max(.0002,level),now+Math.max(.12,duration-.24));gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  const emitter=origin?{origin,spatial,p,filter}:null;if(emitter){const s=spatialCall(origin.x,origin.z,listener.x,listener.z,listener.az,origin.range);spatial.gain.value=s.level;emitters.add(emitter);}active++;
  return {input:filter,end:()=>{if(emitter)emitters.delete(emitter);filter.disconnect();gain.disconnect();spatial.disconnect();p.disconnect();active=Math.max(0,active-1)}};
 }
 function natural(type,pan,level,distance,young=false,origin=null){
  const clip=decoded.get(type);if(!clip)return false;
  const seg=clip.slices[Math.floor(Math.random()*clip.slices.length)];
  const src=ctx.createBufferSource(),speed=(young?1.15:type==="bear"?.79:1)*(.94+Math.random()*.12);
  src.buffer=clip.sample;src.playbackRate.value=speed;
  const dur=seg.len/speed,normalizer=Math.min(5.4,.24/Math.max(.04,seg.peak),.065/Math.max(.009,seg.rms));
  const fx=chain(pan,level*normalizer,dur,distance,origin);src.connect(fx.input);src.onended=fx.end;
  src.start(ctx.currentTime,seg.start,seg.len);return true;
 }
 // Ground movement now uses short recorded grass/dirt foley, not a resonant noise burst.
 function textured(type,pan,level,distance,young,origin){
  if(type==="wolfThreat")return natural("wolf",pan,level*.66,distance,young,origin);
  if(type==="rustle"||type==="thump")return !!recordedMovement?.(type,pan,level*.7);
  return false;
 }
 function animal(kind,action,x,y,z,young=false){
  if(ctx.state!=="running"||active>=3)return;
  const type=soundChoice(kind,action,young);if(!type)return;
  const loud=urgent.has(action),now=ctx.currentTime;
  const range=type==="wolf"?48:type==="thump"||type==="rustle"?14:34,origin={x,z,range};const sp=spatialCall(x,z,listener.x,listener.z,listener.az,range);
  if(sp.level<.012||now-lastCall<.55||now<(cooldown.get(type)||0))return;
  const power=(type==="wolf"?.65:type==="deer"?.58:type==="fox"?.48:type==="thump"?.21:.57)*(loud?1:.7);
  if(!natural(type,sp.pan,power,sp.distance,young,origin)) {
   if(!["wolfThreat","thump","rustle","boar"].includes(type)||!textured(type,sp.pan,type==="wolfThreat"?power:power*sp.level,sp.distance,young,origin))return;
  }
  lastCall=now;cooldown.set(type,now+(loud?3.2:type==="wolf"?17:9)+Math.random()*5);
 }
 return {animal,listener(p,az){listener.x=p.x;listener.z=p.z;listener.az=az||0;for(const e of emitters){const s=spatialCall(e.origin.x,e.origin.z,p.x,p.z,listener.az,e.origin.range);e.spatial.gain.setTargetAtTime(s.level,ctx.currentTime,.22);e.p.pan.setTargetAtTime(s.pan,ctx.currentTime,.16);e.filter.frequency.setTargetAtTime(MathUtils.lerp(7500,900,Math.min(1,s.distance/42)),ctx.currentTime,.24);}},bird(){if(active<2&&ctx.state==="running"){const a=Math.random()*Math.PI*2,x=listener.x+Math.cos(a)*9,z=listener.z+Math.sin(a)*9,range=34,s=spatialCall(x,z,listener.x,listener.z,listener.az,range);return natural("bird",s.pan,.55,s.distance,false,{x,z,range});}return false;}};
}
