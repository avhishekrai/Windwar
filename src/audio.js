import {forestMixer,loadForestSounds} from "./forestSound.js";
import {footstepMixer,loadFootstepAudio} from "./footstepAudio.js";
import {createWildlifeAudio} from "./wildlifeAudio.js";
import {environmentLevels,repairSpatial,loadNaturalAmbience,naturalAmbienceMixer} from "./naturalAmbience.js";

export function soundscape(slider){
 let ctx,master,wildlife,forest,steps,motionSteps,natural,lastStep=null,lastImpact=null,stepCount=0,impactCount=0;
 let swimStep=0,call=2,storyDuck=1,blocked=false,mixTime=0,lastRepair=-100;
 const listener={x:0,y:0,z:0,az:0};
 function start(){
  if(blocked||document.hidden)return;
  if(ctx){if(ctx.state==="suspended")ctx.resume().catch(()=>{});return;}
  ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);
  master.gain.value=+slider.value*storyDuck;
  // No white-noise or oscillator beds. If a recording is still decoding, remain quiet.
  wildlife=createWildlifeAudio(ctx,master,(kind,pan,level)=>motionSteps?.(kind==="rustle"?"grass":"dirt",{strength:level*.65,spatialPan:pan}));
  loadFootstepAudio(ctx).then(buffer=>{steps=footstepMixer(ctx,master,buffer);motionSteps=footstepMixer(ctx,master,buffer);}).catch(e=>console.warn("Recorded footsteps unavailable",e));
  loadForestSounds(ctx).then(samples=>{forest=forestMixer(ctx,master,samples)}).catch(e=>console.warn("Forest recordings unavailable",e));
  loadNaturalAmbience(ctx).then(buffer=>{natural=naturalAmbienceMixer(ctx,master,buffer);mixTime=0;}).catch(e=>console.warn("Recorded ambience unavailable",e));
 }
 addEventListener("pointerdown",start);addEventListener("keydown",start);
 slider.oninput=()=>{if(master)master.gain.value=+slider.value*storyDuck;};
 const allowed=()=>ctx&&!blocked&&!document.hidden&&+slider.value>0&&ctx.state==="running";
 const api={
   duck(value){const next=value?.28:1;if(next===storyDuck)return;storyDuck=next;if(master)master.gain.setTargetAtTime(+slider.value*storyDuck,ctx.currentTime,.18);},
   drum(pan=0,level=1,pitch=1,space){if(!allowed()||!forest)return false;forest(pan,level,pitch,space);return true;},
   impact(kind,origin){
     if(!allowed()||!natural)return null;
     const repair=kind==="hammer";
     const spatial=origin?repairSpatial(origin,listener,listener.az):{level:kind==="stone"?.62:.60,pan:0,cutoff:10000};
     if(repair){
       if(ctx.currentTime-lastRepair<.19||spatial.level<.009)return null;
       lastRepair=ctx.currentTime;
     }
     const hit=natural.effect(kind==="stone"?"stone":repair?"hammer":"wood",spatial.level,spatial.pan,spatial.cutoff);
     if(hit){impactCount++;lastImpact=hit;}
     return hit;
   },
   footstep(surface,event={}){if(!allowed()||!steps)return null;const hit=steps(surface,event);if(hit){lastStep=hit;stepCount++;}return hit;},
   get footsteps(){return {ready:!!steps,count:stepCount,last:lastStep};},
   get soundscape(){return {ready:!!natural,loops:natural?.levels??{},impactCount,lastImpact};},
   animal(...args){if(allowed())wildlife?.animal(...args);},
   pause(value){blocked=!!value;mixTime=0;if(ctx)(blocked?ctx.suspend():ctx.resume()).catch(()=>{});},
   thunder(){if(allowed()&&natural)natural.effect("thunder",.44,-.3,6200);},
   update(p,state,day,storm,dt,alpine=false,world=null){
     listener.x=p.x;listener.y=p.y;listener.z=p.z;listener.az=state.az||0;
     if(!ctx||blocked||document.hidden)return;
     wildlife?.listener(p,state.az);
     // Sample physical distances 4 times per second; interpolate audio gain continuously.
     mixTime-=dt;
     if(natural&&mixTime<=0){natural.update(environmentLevels(world,p,state,day,storm,alpine));mixTime=.24;}
     call-=dt;swimStep=Math.max(0,swimStep-dt);
     if(!alpine&&call<0&&day>.55&&storm<.6){wildlife?.bird();call=6+Math.random()*12;}
     if(state.swim&&state.moving&&dt>0&&swimStep<=0){api.footstep("swim",{swim:true});swimStep=state.fast?.42:.65;}
     if(!state.swim)swimStep=0;
   }
 };
 return api;
}
