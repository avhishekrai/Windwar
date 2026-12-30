import {naturalAmbienceClips} from "./naturalAmbienceClips.js";
import {river,smooth,waterLevel} from "./land.js";
import {shelteredByRoof} from "./roofWeather.js";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const panAt=(dx,dz,az)=>clamp((Math.cos(az)*dx-Math.sin(az)*dz)/Math.max(1,Math.hypot(dx,dz)),-1,1)*.8;

// Probe the actual terrain under nearby water. No distant basin hiss from dry hillside,
// and the Kirat waterfall and river never leak into the separate alpine region.
export function nearbyWater(world,p){
 if(!world?.sample)return null;
 const wet=(x,z)=>world.sample(x,z).h<waterLevel(x,z)-.06;
 if(wet(p.x,p.z)&&p.y<waterLevel(p.x,p.z)+20)return {x:p.x,z:p.z,distance:Math.max(0,p.y-waterLevel(p.x,p.z))};
 for(const d of [3,8,16,27,42]){
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
     if(wet(x,z)){
       const distance=Math.hypot(d,Math.max(0,p.y-waterLevel(x,z)));
       if(distance<48)return {x,z,distance};
     }
   }
 }
 return null;
}
export function environmentLevels(world,p,state,day,storm,alpine){
 const az=state.az||0,w=clamp(storm||0,0,1),night=1-smooth(.12,.42,day);
 const roof=!!world&&shelteredByRoof(world,p.x,p.y+.6,p.z);
 const exposure=roof?.23:1;
 const underwater=!!state.swim&&p.y<waterLevel(p.x,p.z)-.6;
 const dry=underwater?.12:1;
 const windGain=(.11+.17*w)*exposure*dry;
 const highWind=(.085+(.26*w)+.055*clamp((p.y-160)/420,0,1))*exposure*dry;
 const near=nearbyWater(world,p),water=near?1-smooth(2,42,near.distance):0;
 const waterfallDistance=Math.hypot(p.x+155,p.z+295,p.y-22);
 const falls=alpine?0:.43*(1-smooth(6,105,waterfallDistance))*exposure*dry;
 const onRiver=!alpine&&Math.abs(p.x-river(p.z))<28&&p.z<-90;
 const waterPan=near?panAt(near.x-p.x,near.z-p.z,az):0;
 const waterGain=water*(roof?.24:1)*(underwater?.28:1);
 return {
   forest:[alpine?0:windGain,0,roof?1600:10000],
   alpine:[alpine?highWind:0,0,roof?1400:10000],
   river:[onRiver?waterGain*.27:0,waterPan,underwater?850:8500],
   lake:[onRiver?0:waterGain*.23,waterPan,underwater?850:8500],
   falls:[falls,panAt(-155-p.x,-295-p.z,az),roof?1000:6500],
   rain:[alpine?0:.36*smooth(.52,.95,w)*(roof?.27:1)*dry,0,roof?1400:10000],
   night:[alpine?0:.13*night*(1-smooth(.45,.85,w))*exposure*dry,0,roof?1500:10000]
 };
}
export function repairSpatial(actor,listener,az=0){
 const dx=actor.x-listener.x,dz=actor.z-listener.z,d=Math.hypot(dx,dz);
 return {distance:d,pan:panAt(dx,dz,az),level:d>=12?0:.36*(1-d/12)**2,cutoff:clamp(7000/(1+d*.24),1200,7000)};
}
export async function loadNaturalAmbience(ctx){
 const response=await fetch("/natural-ambience.ogg");
 if(!response.ok)throw Error("Recorded soundscape unavailable");
 return ctx.decodeAudioData(await response.arrayBuffer());
}

export function naturalAmbienceMixer(ctx,master,buffer,random=Math.random){
 const loops={},previous=new Map();
 for(const [key,[start,length]] of Object.entries(naturalAmbienceClips.loops)){
   const source=ctx.createBufferSource(),gain=ctx.createGain(),panner=ctx.createStereoPanner(),lowpass=ctx.createBiquadFilter();
   source.buffer=buffer;source.loop=true;source.loopStart=start;source.loopEnd=start+length;
   gain.gain.value=0;lowpass.type="lowpass";lowpass.frequency.value=10000;
   source.connect(lowpass).connect(gain).connect(panner).connect(master);
   source.start(ctx.currentTime,start+random()*length);loops[key]={gain,panner,lowpass};
 }
 let lastLevels={};
 return {
   update(levels){
     lastLevels={};
     for(const [key,[gain,pan,cutoff]] of Object.entries(levels)){
       const channel=loops[key];if(!channel)continue;
       channel.gain.gain.setTargetAtTime(gain,ctx.currentTime,.42);
       channel.panner.pan.setTargetAtTime(pan,ctx.currentTime,.26);
       channel.lowpass.frequency.setTargetAtTime(cutoff,ctx.currentTime,.35);
       lastLevels[key]=gain;
     }
   },
   effect(name,volume=.7,pan=0,cutoff=10000){
     const bank=naturalAmbienceClips.effects[name];
     if(!bank||volume<=.001)return null;
     let i=Math.floor(random()*bank.length);if(bank.length>1&&i===previous.get(name))i=(i+1)%bank.length;
     previous.set(name,i);
     const [start,length]=bank[i],src=ctx.createBufferSource(),gain=ctx.createGain(),p=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
     src.buffer=buffer;src.playbackRate.value=name==="thunder"?1:.95+.10*random();
     gain.gain.value=volume;filter.type="lowpass";filter.frequency.value=cutoff;p.pan.value=pan;
     src.connect(filter).connect(gain).connect(p).connect(master);
     src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();p.disconnect();};
     src.start(ctx.currentTime,start,length);
     return {name,index:i,volume,pan,start,length};
   },
   get levels(){return lastLevels;}
 };
}
