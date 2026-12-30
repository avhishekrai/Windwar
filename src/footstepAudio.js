import {footstepClips} from "./footstepClips.js";
import {surface,trail,waterLevel} from "./land.js";
import {shrineClear,harvestClear} from "./valleyMap.js";
import {cityLot} from "./district.js";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Determine the supporting surface at the actual planted shoe, not the camera or altitude alone.
export function footstepSurface(world,{x,y,z,playerY=y},weather=0){
 const sample=world.sample(x,z),h=sample.h,deck=world.bridgeDeck?.(x,z,playerY);
 if(Number.isFinite(deck)&&Math.abs(playerY-deck)<.65)return "wood";
 const house=world.houseFloor?.(x,z,-Infinity),camp=world.campFloor?.(x,z,-Infinity);
 if(Number.isFinite(house)&&Math.abs(playerY-house)<.65||Number.isFinite(camp)&&Math.abs(playerY-camp)<.65||world.campCovered?.(x,z,playerY+.2))return "wood";
 if(h<waterLevel(x,z)-.035&&playerY<waterLevel(x,z)+.16)return "water";
 if(shrineClear(x,z)||cityLot(x,z))return "rock";
 const biome=surface(x,z,h,sample.slope||0);
 if((world.snowDepth||0)>.017||biome.snow>.48)return "snow";
 if(weather>.63&&!world.campCovered?.(x,z,playerY+.2))return "mud";
 if(biome.stone>.52)return "rock";
 if(world.alpineTrek||biome.stone>.30&&biome.path>.35)return "gravel";
 if(biome.path>.30||Math.abs(x-trail(z))<1.5||harvestClear(x,z))return "dirt";
 return "grass";
}

// Prevent double hits through crossfades, idle jitter, teleportation and blocked movement.
// Actual stance transitions take priority; travelled stride is a fallback if a clip has a flat contact.
export function footfallClock(){
 let last=null,distance=0,age=1,lastSide=null;
 return {reset(){last=null;distance=0;age=1;lastSide=null;},
  tick(p,{dt,active,moving,grounded,contacts=[],landing=0,stride=.78,crouch=false,fast=false}){
   const moved=last?Math.hypot(p.x-last.x,p.z-last.z):0;last={x:p.x,z:p.z};
   age+=dt;
   if(!active||moved>2.5){distance=0;lastSide=null;age=1;return null;}
   if(landing>3){distance=0;age=0;lastSide=null;return {x:p.x,y:p.y,z:p.z,playerY:p.y,side:"both",landing:true,strength:clamp(landing/7,.4,1),fast:false,crouch:false};}
   if(!grounded||!moving){distance=0;lastSide=null;return null;}
   distance+=moved;
   const interval=fast?.13:crouch?.22:.18;
   const contact=contacts.find(c=>c.side!==lastSide);
   if(age<interval||distance<Math.max(.10,stride*.28))return null;
   if(!contact&&distance<stride*1.20)return null;
   const side=contact?.side||(lastSide==="l"?"r":"l");
   const at=contact?.point||p;
   const close=Math.hypot(at.x-p.x,at.z-p.z)<.8;
   const event={x:close?at.x:p.x,y:close?at.y:p.y,z:close?at.z:p.z,playerY:p.y,side,fast,crouch,landing:false};
   age=distance=0;lastSide=side;return event;
  }
 };
}

export function footstepBank(surface,fast){return fast&&footstepClips[surface+"Run"]?surface+"Run":footstepClips[surface]?surface:"dirt";}
export function footstepMixer(ctx,master,buffer,random=Math.random){
 const last=new Map();let previous=-Infinity;
 return function play(surface,{side="both",fast=false,crouch=false,landing=false,strength=1,heading=1,swim=false,spatialPan}={}){
   const now=ctx.currentTime;
   if(now-previous<.095)return null;
   const key=footstepBank(surface,fast),bank=footstepClips[key];
   let index=Math.min(bank.length-1,Math.floor(random()*bank.length));
   if(index===last.get(key))index=(index+1)%bank.length;
   last.set(key,index);previous=now;
   const [offset,duration]=bank[index],source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
   source.buffer=buffer;
   const rate=(fast&&!key.endsWith("Run")?1.10:landing?.91:crouch?.95:1)*(.95+.10*random());
   source.playbackRate.value=rate;
   const loudness=(swim?.25:landing?.66:crouch?.22:fast?.49:.36)*(surface==="wood"?.84:surface==="snow"?1.07:1)*strength*(.88+.24*random());
   gain.gain.value=loudness;
   pan.pan.value=Number.isFinite(spatialPan)?clamp(spatialPan,-1,1):(side==="l"?-.085:side==="r"?.085:0)*clamp(heading,-1,1);
   source.connect(gain).connect(pan).connect(master);
   source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect();};
   source.start(now,offset,duration);
   return {surface,key,index,side,offset,duration,rate,loudness};
 };
}
export async function loadFootstepAudio(ctx){
 const response=await fetch("/footsteps.ogg");
 if(!response.ok)throw Error("Footstep sprite unavailable");
 return ctx.decodeAudioData(await response.arrayBuffer());
}
