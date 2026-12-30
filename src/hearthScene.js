import * as T from "three";
import {aim} from "./footing.js";
import {hearthLines as cues} from "./hearthLines.js";

const V=T.Vector3, up=new V(0,1,0), ease=T.MathUtils.smoothstep;
export const hearthScene={story:"hearth",title:"The First Hearth",subtitle:"CHAPTER II   /   पहिलो चुलो",duration:cues.at(-1).end+1.65,cues};
// Camera marks relative to the kitchen floor. Leave the doorway clear.
const shots={
 coals:[[.02,.62,.51],[1.26,.48,-.18],39],
 both:[[1.67,1.14,-1.32],[.51,1.06,.25],63],
 mother:[[.93,1.23,.65],[-.46,1.53,-.52],36],
 son:[[.27,1.09,-.54],[1.19,1.13,.92],32],
 hands:[[.12,.77,.15],[1.07,.86,.42],38],
 side:[[1.64,1.44,-1.29],[.28,1.14,.17],59]
};
// Tie cuts, listening gestures and hand warming to the recorded dialogue.
const start=i=>cues[i].at-.16;
const during=(i,u)=>T.MathUtils.lerp(cues[i].at,cues[i].end,u);
const cuts=[[0,"coals"],[during(0,.14),"both"],[during(0,.58),"hands"],
 [start(1),"son"],[start(2),"mother"],[start(3),"side"],[during(3,.65),"son"],
 [start(5),"mother"],[start(6),"son"],[start(7),"mother"],[during(7,.62),"both"],
 [start(8),"son"],[start(9),"mother"],[start(10),"both"]];
const warmBeats=[[during(0,.16),start(1)],[during(2,.5),start(3)],
 [start(5),start(6)],[during(7,.5),start(8)]];
const listening=[[during(0,.82),during(2,.4)],[start(3),during(4,.62)],
 [during(5,.88),during(7,.5)],[start(8),cues[10].end]];
export function stageHearth(world,hero,ui){
 const d=ui.aamaHouse,point=([x,y,z])=>new V(d.x+x,d.y+y,d.z+z);
 const mother=ui.cinematicActor?.("Aama"), old=mother&&[mother.position.clone(),mother.quaternion.clone(),mother.visible];
 const glow=new T.PointLight(0xff994f,1,3.6);
 glow.position.copy(point([1.04,.72,-.06]));world.scene.add(glow);
 const b=hero.boneByName,prior=ui.restorePose;
 let undo=null,t=0;
 ui.restorePose=()=>{undo?.();prior?.()};
 const rubbing=()=>warmBeats.reduce((v,[a,c])=>v+ease(t,a,a+.85)*(1-ease(t,c-.85,c)),0);
 function pose(){
  if(!b?.pelvis)return;
  undo?.();
  const saved=[],hips=b.pelvis.position.clone(),rot=hero.root.rotation.clone();
  undo=()=>{for(const [bone,q] of saved)bone.quaternion.copy(q);b.pelvis.position.copy(hips);hero.root.rotation.copy(rot);undo=null};
  const dir=new V(-.46,0,-.89).normalize(),side=new V(dir.z,0,-dir.x);
  hero.root.rotation.set(0,Math.atan2(dir.x,dir.z),0);
  b.pelvis.position.copy(b.pelvis.parent.worldToLocal(point([1.34,.487,1.08])));
  function turn(bone,axis,angle){
   saved.push([bone,bone.quaternion.clone()]);
   const local=axis.clone().applyQuaternion(bone.parent.getWorldQuaternion(new T.Quaternion()).invert());
   bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle));
  }
  function direct(from,to,x,y,z){
   saved.push([from,from.quaternion.clone()]);
   aim(from,to,from.getWorldPosition(new V()).addScaledVector(side,x).addScaledVector(up,y).addScaledVector(dir,z));
  }
  const beat=(a,c)=>ease(t,a,a+.85)*(1-ease(t,c-.85,c));
  const rub=rubbing();
  const look=listening.reduce((v,[a,c])=>v+beat(a,c),0);
  const voice=ui.cinematicSpeech?.speaker==="Kiran"?ui.cinematicSpeech.amount:0;
  const breath=Math.sin(2.15*t),shiver=.014*Math.sin(26*t)*(1-ease(t,2,13));
  turn(b.spine_02,side,.29-.16*look+.019*breath+shiver);
  turn(b.spine_02,up,.17*look);
  turn(b.head,up,.24*look+.035*Math.sin(t*1.35));
  turn(b.head,side,.18-.46*look+.055*voice+.04*Math.sin(t*3));
  for(const k of ["l","r"]){
   const s=k==="l"?1:-1,limb=n=>b[n+"_"+k];
   direct(limb("thigh"),limb("calf"),.22*s,.33,1);
   direct(limb("calf"),limb("foot"),.04*s,-1,.19);
   direct(limb("foot"),limb("ball"),.1*s,-.28,1);
   const stroke=s*rub*Math.sin(t*10);
   direct(limb("upperarm"),limb("lowerarm"),s*.035,-.72+.12*stroke,.77+.17*stroke);
   direct(limb("lowerarm"),limb("hand"),-s*(.19+.50*rub),.05+.31*rub+.12*breath+.15*voice+.09*stroke,1);
  }
 }
 // Orient the retargeted palms after the body rig has been copied.
 function palms(){
  const rig=hero.visual?.lookup;
  if(!rig)return;
  const rub=rubbing();
  for(const name of ["Left","Right"]){
   const hand=rig[name+"Hand"],middle=rig[name+"HandMiddle1"];
   if(!middle||!hand)continue;
   const s=name==="Left"?1:-1;
   aim(hand,middle,hand.getWorldPosition(new V()).add(new V(-.46+s*.14,-.12+.41*rub,-.89-s*.07)));
  }
 }
 function frame(time){
  t=time;d.heat=Math.max(d.heat,45);
  glow.intensity=1.36+.11*Math.sin(t*11)+.08*Math.sin(t*17.5);
  const i=cuts.findLastIndex(([start])=>start<=t),[start,id]=cuts[i];
  const [eye,target,fov]=shots[id],focus=point(target);
  const u=ease(t,start,cuts[i+1]?.[0]??hearthScene.duration);
  return {position:point(eye).lerp(focus,.086*u),focus,fov,label:t<1.75?"The First Hearth":"",fade:1-ease(t,0,1)+ease(t,hearthScene.duration-1.25,hearthScene.duration-.1)};
 }
 function stop(){
  undo?.();ui.restorePose=prior;glow.removeFromParent();glow.dispose();
  if(old){mother.position.copy(old[0]);mother.quaternion.copy(old[1]);mother.visible=old[2]}
  ui.hearthSeen=true;ui.hearth=null;
 }
 return {pose,palms,frame,stop,get time(){return t}};
}
