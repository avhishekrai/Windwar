import * as T from "three";
const V=T.Vector3,Q=T.Quaternion;
const scenes={
 intro:{title:"Echoes of Kirat",subtitle:"WINDWARD    /    पुर्खाको बाटो    •    THE PATH OF THE ANCESTORS",lines:["I’m Kiran Rai. I came home for Udhauli. The storm reached the valley before I did.","The bridge is gone. Our food is running out. My grandfather was last seen on the trail to Whiteveil Falls."],duration:13,range:9},
 shelter:{title:"Shelter Before Dark",subtitle:"CHAPTER COMPLETE",lines:["A place to rest, against the coming night.","The range still has more to reveal."],duration:6.5,range:7},
 gate:{title:"The Watch Gate",subtitle:"LANDMARK DISCOVERED",lines:["Stone remembers what the valley has forgotten.","The next path leads toward Alder Lake."],duration:7,range:8,point:[18,-36]},
 row:{title:"Across Stillwater",subtitle:"CHAPTER COMPLETE",lines:["The water opens a passage through the mountains.","Follow the valley toward Whiteveil Falls."],duration:6,range:8},
 falls:{title:"Whiteveil Falls",subtitle:"LANDMARK DISCOVERED",lines:["Every journey leaves a mark, like water on stone.","Return home before the light fades."],duration:8,range:10,point:[-155,-299]},
 finale:{title:"Alder Expedition Complete",subtitle:"SURVIVOR",lines:["You carved a home out of the wilderness.","The mountains are yours to explore."],duration:8,range:10}
};
export function createDirector(world,camera,hero,ui,controller,elements,onChange=()=>{}){
 let active=null,t=0;
 const baseline=new V(),desired=new V(),focus=new V(),look=new V(),baseRotation=new Q();
 function start(name){
  if(active||typeof name==='string'&&!scenes[name])return false;
  active=typeof name==='string'?scenes[name]:name;t=0;ui.cinematic=true;
  controller.keys.clear();ui.lowerBow?.();ui.cancelRecovery?.();
  if(elements){elements.panel.hidden=false;elements.title.textContent=active.title;elements.subtitle.textContent=active.subtitle;elements.line.textContent=active.lines[0];}
  onChange();return true;
 }
 function stop(){if(!active)return;active=null;ui.vision=false;ui.cinematic=false;controller.keys.clear();if(elements)elements.panel.hidden=true;onChange();}
 function update(dt){
  if(!active)return false;
  t=Math.min(active.duration,t+dt);
  const u=t/active.duration;
  baseline.copy(camera.position);baseRotation.copy(camera.quaternion);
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
   const k=T.MathUtils.smoothstep(t,4,13);
   desired.set(9-18*k,world.heightAt(9,-21)+5+10*Math.sin(k*Math.PI),-12-26*k);
   focus.set(9-22*k,world.heightAt(-13,-43)*k+world.heightAt(9,-21)*(1-k)+1,-21-22*k);
   ui.vision=t>=10&&t<13.7;
   if(t>=12&&t-dt<12)ui.drum?.();
   if(elements&&t>13.7){elements.title.textContent="Windward";elements.subtitle.textContent="ECHOES OF KIRAT   /   THE END"}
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
  if(elements)elements.line.textContent=active.finale&&t>13.7?"Kiran Rai and the families of the valley  ·  Free exploration continues":active.lines[u<(active.finale ? .32 : .50)?0:1];
  if(t>=active.duration)stop();
  return true;
 }
 return {start,stop,update,get active(){return !!active;}};
}
