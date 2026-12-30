import {foodScenes,stageFood} from "./foodScene.js";
import {hearthScene,stageHearth} from "./hearthScene.js";
import * as T from "three";
import {openingScenes,openingFrame,cueAt,speechEnvelope} from "./opening.js";
const V=T.Vector3,Q=T.Quaternion;
const scenes={
 ...foodScenes,
 hearth:hearthScene,
 intro:{title:"Echoes of Kirat",subtitle:"WINDWARD    /    पुर्खाको बाटो    •    THE PATH OF THE ANCESTORS",lines:["I’m Kiran Rai. I came home for Udhauli. The storm reached the valley before I did.","The bridge is gone. Our food is running out. My grandfather was last seen on the trail to Whiteveil Falls."],duration:13,range:9},
 shelter:{title:"Shelter Before Dark",subtitle:"CHAPTER COMPLETE",lines:["A place to rest, against the coming night.","The range still has more to reveal."],duration:6.5,range:7},
 gate:{title:"The Watch Gate",subtitle:"LANDMARK DISCOVERED",lines:["Stone remembers what the valley has forgotten.","The next path leads toward Alder Lake."],duration:7,range:8,point:[18,-36]},
 row:{title:"Across Stillwater",subtitle:"CHAPTER COMPLETE",lines:["The water opens a passage through the mountains.","Follow the valley toward Whiteveil Falls."],duration:6,range:8},
 falls:{title:"Whiteveil Falls",subtitle:"LANDMARK DISCOVERED",lines:["Every journey leaves a mark, like water on stone.","Return home before the light fades."],duration:8,range:10,point:[-155,-299]},
 finale:{title:"Alder Expedition Complete",subtitle:"SURVIVOR",lines:["You carved a home out of the wilderness.","The mountains are yours to explore."],duration:8,range:10}
};
export function createDirector(world,camera,hero,ui,controller,elements,onChange=()=>{},sound=null){
 let active=null,t=0,baseFov=camera.fov,paused=false;
 const baseline=new V(),desired=new V(),focus=new V(),look=new V(),baseRotation=new Q();
 function start(name){
  if(active||typeof name==='string'&&!scenes[name]&&!openingScenes[name])return false;
  active=typeof name==='string'?(openingScenes[name]||scenes[name]):name;t=0;baseFov=camera.fov;ui.cinematic=true;paused=false;
  ui.cinematicActorName=active.story==="homecoming"?"Aama":null;ui.cinematicSpeech=null;
  if(active.story==="food")ui.food=stageFood(world,hero,ui,active);
  if(active.story==="hearth")ui.hearth=stageHearth(world,hero,ui);
  if(active.story)sound?.start(active);
  controller.keys.clear();ui.lowerBow?.();ui.cancelRecovery?.();
  if(elements){elements.panel.hidden=false;elements.panel.classList?.toggle("story-cinematic",!!active.story);elements.title.textContent=active.title;elements.subtitle.textContent=active.subtitle;elements.line.textContent=active.story?"":active.lines[0];if(elements.nepali)elements.nepali.textContent="";if(elements.speaker)elements.speaker.textContent="";if(elements.fade)elements.fade.style.opacity=active.story?"1":"0";}
  onChange();return true;
 }
 function stop(){
  if(!active)return;ui.food?.stop();ui.hearth?.stop();active=null;paused=false;sound?.stop();ui.vision=false;ui.cinematic=false;ui.cinematicActorName=null;ui.cinematicSpeech=null;controller.keys.clear();camera.fov=baseFov;camera.updateProjectionMatrix();if(elements){elements.panel.hidden=true;elements.panel.classList?.remove("story-cinematic","story-title");if(elements.fade)elements.fade.style.opacity="0";}onChange();
 }
 function pause(v){paused=!!v;if(active?.story)sound?.pause(paused);}
 function storyFrame(dt){
  ui.chapterTime=t;
  const scene=active,aama=ui.cinematicActor?.("Aama")||world.scene?.getObjectByName("Aama");
  const staged=ui.hearth||ui.food;
  const frame=staged?staged.frame(t):openingFrame(scene,t,world,hero,aama),a=hero.root.position;
  if(scene.story==="homecoming"&&aama){
   const p=aama.position;
   const target=Math.atan2(p.x-a.x,p.z-a.z),angle=target-hero.root.rotation.y;
   hero.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-7*dt));
  }
  desired.copy(frame.position);focus.copy(frame.focus);
  // If a building or prop blocks the current tracking shot, lift the lens
  // in small steps; never push the camera through the speaking character.
  for(let i=0;!staged&&i<4&&world.blocked?.(desired.x,desired.y,desired.z,.18,.26);i++)desired.y+=.52;
  const cue=cueAt(scene,t),amount=sound?sound.update(cue,t):speechEnvelope(t,cue);
  ui.cinematicSpeech=cue?{speaker:cue.speaker,amount}:null;
  if(scene.story==="intro"){
   const concern=T.MathUtils.smoothstep(t,5.7,8.2)*(1-T.MathUtils.smoothstep(t,10.1,11.4));
   hero.applyLook?.(.26*concern*Math.sin(t*.7),-.12*concern);
  }else if(scene.story==="homecoming"){
   const inspect=T.MathUtils.smoothstep(t,10.8,13.2)*(1-T.MathUtils.smoothstep(t,16.55,18.5));
   hero.applyLook?.(.045*Math.sin(t*2.1),-.24*inspect+.018*Math.sin(t*2.6));
  }
  const handoff=staged?0:T.MathUtils.smoothstep(t,scene.duration-1.1,scene.duration);
  camera.position.copy(baseline).lerp(desired,1-handoff);
  camera.lookAt(focus);
  const movieRotation=camera.quaternion.clone();
  camera.quaternion.copy(baseRotation).slerp(movieRotation,1-handoff);
  camera.fov=T.MathUtils.lerp(frame.fov,baseFov,handoff);camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);hero.root.visible=true;
  if(elements){
   elements.panel.classList?.toggle("story-title",scene.story==="intro"&&t<6.2);
   if(elements.fade)elements.fade.style.opacity=String(frame.fade*(1-handoff));
   // Avoid rebuilding both subtitle text nodes on every rendered frame.
   const subtitle=staged||scene.story==="intro"&&t<6.2?scene.subtitle:"CHAPTER I   /   ECHOES OF KIRAT";
   const speaker=cue?.speaker||frame.label;
   if(elements.nepali&&elements.nepali.textContent!==(cue?.ne||""))elements.nepali.textContent=cue?.ne||"";
   if(elements.speaker&&elements.speaker.textContent!==speaker)elements.speaker.textContent=speaker;
   if(elements.line.textContent!==(cue?.en||""))elements.line.textContent=cue?.en||"";
   if(elements.subtitle.textContent!==subtitle)elements.subtitle.textContent=subtitle;
  }
 }
 function update(dt){
  if(!active||paused)return false;
  t=Math.min(active.duration,t+dt);
  const u=t/active.duration;
  baseline.copy(camera.position);baseRotation.copy(camera.quaternion);
  if(active.story&&active.story!=="chapter"){storyFrame(dt);if(t>=active.duration)stop();return true;}
  const anchor=hero.root.position,heading=hero.root.rotation.y;
  // Sweep from a wider establishing view into a closer portrait, with a soft return.
  const a=heading+.35+u*1.65, range=active.range*(1.04-.44*u);
  desired.set(anchor.x+Math.sin(a)*range,anchor.y+1.6+2.9*(1-u),anchor.z+Math.cos(a)*range);
  focus.copy(anchor).add(new V(0,1.22,0));
  if(active.point){
   const x=active.point[0],z=active.point[1];
   look.set(x,Math.max(anchor.y,world.sample(x,z).h)+1.1,z);
   focus.lerp(look,.38+.20*Math.sin(Math.PI*u));
  }
  if(active.finale){
   const finaleTime=active.creditsAt?t*13.7/active.creditsAt:t;
   const k=T.MathUtils.smoothstep(finaleTime,4,13);
   desired.set(9-18*k,world.heightAt(9,-21)+5+10*Math.sin(k*Math.PI),-12-26*k);
   focus.set(9-22*k,world.heightAt(-13,-43)*k+world.heightAt(9,-21)*(1-k)+1,-21-22*k);
   ui.vision=finaleTime>=10&&finaleTime<13.7;
   const drumAt=12*(active.creditsAt??13.7)/13.7;
   if(t>=drumAt&&t-dt<drumAt)ui.drum?.();
   if(elements&&finaleTime>13.7){elements.title.textContent="Windward";elements.subtitle.textContent="ECHOES OF KIRAT   /   THE END"}
  }
  // Never place the cinematic camera under sloping terrain.
  desired.y=Math.max(desired.y,world.sample(desired.x,desired.z).h+1.4);
  for(let i=0;i<4&&world.blocked?.(desired.x,desired.y,desired.z,.22,.32);i++){
   desired.lerp(anchor,.19);desired.y=Math.max(desired.y,world.sample(desired.x,desired.z).h+1.6);
  }
  const mix=T.MathUtils.smoothstep(t,0,.75)*(1-T.MathUtils.smoothstep(t,active.duration-.85,active.duration));
  camera.position.copy(desired);
  camera.lookAt(focus);
  const movieRotation=camera.quaternion.clone();
  camera.position.copy(baseline).lerp(desired,mix);
  camera.quaternion.copy(baseRotation).slerp(movieRotation,mix);
  hero.root.visible=true;
  camera.updateMatrixWorld(true);
  if(active.story==="chapter"){
   const cue=cueAt(active,t),amount=sound?sound.update(cue,t):speechEnvelope(t,cue);
   ui.cinematicSpeech=cue?{speaker:cue.speaker,amount}:null;
   if(elements){
    elements.panel.classList?.toggle("story-title",t<3.6||(active.finale&&t>active.creditsAt));
    if(elements.fade)elements.fade.style.opacity=String(1-T.MathUtils.smoothstep(t,0,.64));
    if(elements.nepali)elements.nepali.textContent=cue?.ne||"";
    if(elements.speaker)elements.speaker.textContent=cue?.speaker||"";
    elements.line.textContent=active.finale&&t>active.creditsAt?"Kiran Rai and the families of the valley  ·  Free exploration continues":cue?.en||"";
   }
  }else if(elements)elements.line.textContent=active.finale&&t>13.7?"Kiran Rai and the families of the valley  ·  Free exploration continues":active.lines[u<(active.finale ? .32 : .50)?0:1];
  if(t>=active.duration)stop();
  return true;
 }
 return {start,stop,update,pause,get active(){return !!active;},get story(){return active?.story||null;},get time(){return t;}};
}
