import * as T from "three";
import {foodLines} from "./foodLines.js";
import {exchanges} from "./handoff.js";
const V=T.Vector3,ease=T.MathUtils.smoothstep;
function scene(name,from,to,x,children){
 const cues=foodLines.slice(from,to);
 return {story:"food",title:"Food for the Village",subtitle:"CHAPTER III   /   गाउँका लागि खाना",
   cues,name,x,children,duration:cues.at(-1).end+1.3};
}
export const foodScenes={
 porridge:scene("Aama",0,5),
 sanu:scene("Sanu",5,8,16.8,["Piku","Nima Junior"]),
 rupa:scene("Rupa",8,12,21.4,["Tara Junior","Sonam"])
};
export function stageFood(world,hero,ui,clip){
 const cook=!clip.x,d=ui.aamaHouse,anchor=cook?new V(d.x,d.y,d.z):new V(clip.x,world.heightAt(clip.x,-13.7),-13.7);
 const at=(x,y,z)=>anchor.clone().add(new V(x,y,z));
 const root=new T.Group(),group=new T.Group();
 world.scene.add(group);
 root.position.copy(cook?at(.72,.16,-.18):at(0,0,-1.2));
 if(!cook)root.position.y=world.heightAt(root.position.x,root.position.z);
 root.rotation.y=cook?Math.PI/2:0;
 const actor={root,boneByName:hero.boneByName,setVisualGrip:hero.setVisualGrip};
 const motion=exchanges(group,actor),job={player:true,key:"porridge",seller:actor,price:0};
 const light=new T.PointLight(cook?0xffa25b:0xffe1be,1,4);
 light.position.copy(cook?at(1.15,.93,.16):at(1.15,2,-.62));group.add(light);
 const prior=ui.restorePose,marks=new Map();
 let t=0,undo=null;
 function reset(){motion.undo();if(cook)ui.endStir();undo?.();undo=null}
 ui.restorePose=()=>{reset();prior?.()};
 const line=i=>clip.cues[i].at;
 const pass=cook?0:line(1)+(clip.name==="Sanu"?1:.18);
 function place(a,dt){
  const child=clip.children?.indexOf(a.name)??-1;
  if(a.name!==clip.name&&child<0)return false;
  const r=a.root;
  if(!marks.has(r))marks.set(r,[r.position.clone(),r.rotation.clone(),r.visible]);
  r.visible=true;
  if(cook){r.position.copy(at(-.5,.16,-.66));r.rotation.y=1.17;}
  else{
   r.position.copy(child<0?anchor:at(clip.name==="Sanu" ? (child ? 1.18 : .41) : (child ? .51 : -.41),0,1.36+child*.47));
   r.position.y=world.heightAt(r.position.x,r.position.z);
   r.rotation.y=Math.PI+(child<0?0:child ? .38 : -.39);
   if(child<0)job.buyer=a;
  }
  const speech=ui.cinematicSpeech,say=speech?.speaker===a.name;
  const work=child>=0&&t>pass+2?"eat":say?"talk":"idle";
  a.animate(dt,t+a.index,0,work,2,null,null,say?speech.amount:0,cook);
  return true;
 }
 function pose(){
  const b=hero.boneByName,hips=b.pelvis.position.clone(),rot=hero.root.rotation.clone(),head=b.head.quaternion.clone();
  undo=()=>{hero.root.rotation.copy(rot);b.pelvis.position.copy(hips);b.head.quaternion.copy(head)};
  hero.root.rotation.copy(root.rotation);
  const pos=b.pelvis.getWorldPosition(new V()).sub(hero.root.position).add(root.position);
  b.pelvis.position.copy(b.pelvis.parent.worldToLocal(pos));
  if(cook){
   ui.storyStir(d,t*.78+.12*Math.sin(1.5*t));
   const glance=ease(t,line(1)-2,line(1)-.5)-ease(t,line(1),line(1)+1.1)+ease(t,line(4),line(4)+2)-ease(t,line(4)+3,line(4)+5);
   const axis=new V(0,1,0).applyQuaternion(b.head.parent.getWorldQuaternion(new T.Quaternion()).invert());
   b.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,.83*glance));
  }else{
   job.t=T.MathUtils.clamp(1+(t-pass)*.32,.32,1.59);
   if(job.buyer)motion.pose(job);
  }
 }
 const cuts=cook?[
  [0,[.44,1.04,.91],[1.38,.77,-.18],41],
  [3,[.49,1.39,.84],[-.5,1.52,-.66],35],
  [line(1)-.15,[1.15,1.52,1.21],[.94,1.48,-.18],41],
  [line(2)-.15,[.31,1.3,.76],[1.39,.81,-.16],36],
  [line(2)+2.5,[.45,1.4,.87],[-.5,1.54,-.66],36],
  [line(3)-.15,[1.24,1.49,1.14],[.97,1.49,-.18],38],
  [line(4)-.15,[.38,1.44,.79],[-.5,1.53,-.66],38],
  [line(4)+3.8,[.42,1.04,.84],[1.34,.71,-.18],42]
 ]:[
  [0,[2.26,1.48,-1.33],[0,1.2,-.31],53],
  [2,[.94,1.48,-1.09],[0,1.53,0],38],
  [pass-1.55,[1.06,1.3,-.56],[.14,1.15,-.6],43],
  [pass+1.55,[.9,1.55,.09],[0,1.58,-1.2],37],
  [pass+3.25,[1.77,1.23,-.87],[0,1.17,.81],53],
  [clip.duration-5.3,[2.14,1.44,-1.38],[0,1.21,-.34],52]
 ].sort((a,b)=>a[0]-b[0]);
 function frame(time){
  t=time;
  if(cook){d.heat=Math.max(d.heat,80);d.playerCooking=true;light.intensity=1.04+.11*Math.sin(t*14)}
  const i=cuts.findLastIndex(c=>t>=c[0]),[start,eye,look,fov]=cuts[i],focus=at(...look);
  return {position:at(...eye).lerp(focus,.08*ease(t,start,cuts[i+1]?.[0]??clip.duration)),focus,fov,
    fade:1-ease(t,0,cook?.32:.78)+ease(t,clip.duration-.95,clip.duration),label:t<1.65?clip.title:""};
 }
 // All porridge camera marks look into opaque kitchen walls. Keep the
 // outdoor world simulating but omit it from these colour and shadow passes.
 // Restore visibility immediately, including on a failed render or a skip.
 const hidden=[];
 function renderKitchen(render){
  const mother=ui.cinematicActor?.("Aama");
  for(const child of world.scene.children){
   if(!child.visible||child.isLight||child.isCamera||child===hero.root||
      child===mother||child===group||child===d.house||child===d.hinge||
      child===ui.storySpoon)continue;
   child.visible=false;hidden.push(child);
  }
  try{render()}finally{
   for(const child of hidden)child.visible=true;
   hidden.length=0;
  }
 }
 function stop(){
  reset();ui.restorePose=prior;
  if(cook)d.playerCooking=false;
  for(const [r,[p,q,v]] of marks){r.position.copy(p);r.rotation.copy(q);r.visible=v}
  group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});light.dispose();
  ui.food=null;
 }
 return {frame,pose,stop,place,renderKitchen:cook?renderKitchen:null,cast:[clip.name,...(clip.children||[])]};
}
