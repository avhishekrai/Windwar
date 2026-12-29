import * as T from "three";
import { doko } from "./harvestAssets.js";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";
const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const seconds=85;
const between=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const keyFor=p=>p.x.toFixed(2)+","+p.z.toFixed(2);
const fieldKey="Millet terrace";
const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const fieldState=(planted,growth,moisture)=>({planted,growth,moisture});
export function validCropPlots(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length>21)return false;
 return Object.entries(x).every(([k,s])=>/^-?\d{1,5}\.\d{2},-?\d{1,5}\.\d{2}$/.test(k)&&s&&typeof s==="object"&&typeof s.planted==="boolean"&&valid(s.growth)&&s.growth<=1&&valid(s.moisture)&&s.moisture<=1);
}
export function advanceCrop(s,dt,rain=0){
 if(!s.planted||s.growth>=1||!valid(dt)||dt===0)return false;
 let before=s.growth,moisture=s.moisture;
 // Wetter days naturally water a crop; dry soil slows and eventually stops it.
 const input=clamp(rain)*.04;
 s.moisture=clamp(moisture+(input-.006)*dt);
 const wet=(moisture+s.moisture)*.5;
 if(wet>.08)s.growth=clamp(s.growth+dt/seconds*clamp(wet/.28,.12,1));
 return before!==s.growth||moisture!==s.moisture;
}
export function playerCrops(world,hero,ui,store,save,say){
 const p=hero.root.position,b=hero.boneByName, scene=world.scene;
 store.water=valid(store.water)?Math.min(8,Math.floor(store.water)):0;
 store.millet=valid(store.millet)?Math.floor(store.millet):0;
 store.seeds=valid(store.seeds)?Math.floor(store.seeds):6;
 if(!validCropPlots(store.cropPlots))store.cropPlots={};
 store.dokoCarrying=store.dokoCarrying===true&&store.millet>0;
 let plots=[],job,saved=[],basket,dirty=0,saveClock=0;
 const matrix=new T.Matrix4(),scale=new V(),helper=new T.Object3D();
 const oldRestore=ui.restorePose;
 function restore(){
  for(const [bone,q] of saved)bone.quaternion.copy(q);
  if(saved.length)for(const side of ["l","r"])hero.setVisualGrip?.(side,0);
  saved=[];
 }
 ui.restorePose=()=>{restore();oldRestore?.();};
 const pail=new T.Group();pail.name="Crop watering pail";pail.visible=false;scene.add(pail);
 const wood=new T.MeshStandardMaterial({color:0x8e5833,roughness:.84,side:T.DoubleSide});
 const metal=new T.MeshStandardMaterial({color:0x5b625f,metalness:.64,roughness:.52});
 const water=new T.MeshStandardMaterial({color:0x8bdae3,roughness:.24,transparent:true,opacity:.66,metalness:.1});
 const bucket=new T.Mesh(new T.CylinderGeometry(.15,.115,.235,18,1,true),wood);bucket.position.y=.117;bucket.castShadow=true;pail.add(bucket);
 const base=new T.Mesh(new T.CylinderGeometry(.117,.117,.018,18),wood);base.position.y=.009;pail.add(base);
 for(const y of [.035,.21]){
  const hoop=new T.Mesh(new T.TorusGeometry(.12+y*.153,.009,6,24),metal);hoop.rotation.x=Math.PI/2;hoop.position.y=y;pail.add(hoop);
 }
 const handle=new T.Mesh(new T.TorusGeometry(.154,.009,7,24,Math.PI),metal);handle.position.y=.23;pail.add(handle);
 const surface=new T.Mesh(new T.CylinderGeometry(.137,.137,.007,18),water);surface.position.y=.175;pail.add(surface);
 const drops=new T.InstancedMesh(new T.SphereGeometry(.016,6,4),water,40);drops.visible=false;drops.frustumCulled=false;scene.add(drops);
 const grain=new T.InstancedMesh(new T.OctahedronGeometry(.013),new T.MeshStandardMaterial({color:0xad6439,roughness:.85}),24);grain.visible=false;grain.frustumCulled=false;scene.add(grain);
 const sickle=new T.Group();sickle.name="Millet sickle";sickle.visible=false;
 const hnd=new T.Mesh(new T.CylinderGeometry(.017,.021,.21,10),wood);hnd.position.y=.1;
 const blade=new T.Mesh(new T.TorusGeometry(.103,.009,5,16,Math.PI*1.22),metal);blade.position.set(.085,.25,0);blade.scale.set(.89,1.1,.5);sickle.add(hnd,blade);scene.add(sickle);
 function init(){
  if(plots.length)return;
  // Preserve all other decorative and NPC-owned terraces; the three south
  // beds near Aama's courtyard have been designated for the player's use.
  const found=scene.children.filter(o=>o.name===fieldKey&&Math.abs(o.position.x-12.5)<.09&&Math.abs(o.position.z+23.86)<1.25)
   .sort((a,b)=>b.position.z-a.position.z);
  if(!found.length)return;
  plots=found.map((root,i)=>{
   const k=keyFor(root.position);
   const state=store.cropPlots[k]??=i===0?fieldState(false,0,0):fieldState(true,1,.48);
   const instances=root.children.filter(x=>x.isInstancedMesh).map(mesh=>{
    const bases=[];for(let j=0;j<mesh.count;j++){const mat=new T.Matrix4();mesh.getMatrixAt(j,mat);bases.push(mat);}
    mesh.frustumCulled=false;return {mesh,bases,head:mesh.name.includes("seed heads"),low:mesh.name.includes("Distant")};
   });
   const soil=root.getObjectByName("Worked soil and furrow");if(soil?.material)soil.material=soil.material.clone();
   const plot={root,state,key:k,instances,soil,last:-1,distance:0};
   root.setHarvestLOD=d=>{
    plot.distance=d;
    for(const {mesh,head,low} of instances)mesh.visible=state.planted&&(!head||state.growth>.70&&((d>=13)===low));
   };
   refresh(plot,true);return plot;
  });
 }
 function refresh(plot,force=false){
  const {state,instances,soil,root}=plot;
  const f=state.planted?Math.max(.13,state.growth):0;
  if(force||Math.abs(plot.last-f)>.015){
   scale.setScalar(f);
   for(const {mesh,bases} of instances){
    for(let i=0;i<bases.length;i++){matrix.copy(bases[i]).scale(scale);mesh.setMatrixAt(i,matrix);}mesh.instanceMatrix.needsUpdate=true;
   }
   plot.last=f;
  }
  root.setHarvestLOD?.(plot.distance);
  if(soil?.material)soil.material.color.setScalar(.99-.18*state.moisture);
 }
 // Distance to the cultivated rectangle rather than the centre. A person
 // standing at either end of the bed can still plant, water and harvest it.
 function plotDist(plot){
  const q=plot.root.position;
  return Math.hypot(Math.max(0,Math.abs(p.x-q.x)-1.55),Math.max(0,Math.abs(p.z-q.z)-.48));
 }
 function nearby(max=1.65){
  init();return plots.filter(q=>Math.abs(q.root.position.y-p.y)<1.4&&plotDist(q)<max).sort((a,b)=>plotDist(a)-plotDist(b))[0];
 }
 function ensureBasket(){
  if(!basket){basket=doko(1,1751);basket.name="Player harvested millet doko";basket.scale.setScalar(.71);basket.visible=false;scene.add(basket);}
  return basket;
 }
 function safeApproach(plot){
  const pos=plot.root.position;
  const x=clamp(p.x,pos.x-1.3,pos.x+1.3),sign=p.z>=pos.z?1:-1;
  const options=[new V(x,p.y,pos.z+sign*.92),new V(x,p.y,pos.z-sign*.92),new V(pos.x+(p.x>=pos.x?1:-1)*2.18,p.y,pos.z)];
  options.sort((a,b)=>between(p,a)-between(p,b));
  // The current location is also a legitimate stance when it is within reach.
  if(plotDist(plot)<.9)options.unshift(p.clone());
  for(const a of options){
   if(world.heightAt)a.y=world.heightAt(a.x,a.z);
   if(Math.abs(a.y-p.y)>.48)continue;
   if(world.blocked?.(a.x,a.y+.24,a.z,.27,1.35))continue;
   const t=new V(clamp(a.x,pos.x-1.3,pos.x+1.3),pos.y,pos.z);
   let dir=t.clone().sub(a).setY(0);
   if(dir.lengthSq()<.02){dir=new V(0,0,-1);t.z=a.z-.28;}
   dir.normalize();
   return {goal:a,target:t,dir,yaw:Math.atan2(dir.x,dir.z)};
  }
 }
 function stow(){
  if(!store.dokoCarrying)return false;
  store.dokoCarrying=false;if(basket)basket.visible=false;restore();save();say("Millet doko stowed");return true;
 }
 function cancel(){
  if(!job)return stow();
  if(ui.chore===job)ui.chore=null;
  job=null;restore();pail.visible=drops.visible=grain.visible=sickle.visible=false;
  if(basket)basket.visible=false;ui.cropHint="";
  return true;
 }
 function begin(code){
  if(!["Digit1","Digit2","Digit3"].includes(code))return false;
  if(job||ui.chore||ui.recovery||ui.boat?.aboard||ui.cinematic)return false;
  const plot=nearby();
  if(code==="Digit3"&&store.dokoCarrying){stow();return true;}
  if(!plot){
   if(code==="Digit3"&&store.millet>0){store.dokoCarrying=true;ensureBasket();save();say("Carrying harvested millet in the doko — 3 to stow");return true;}
   say("Go to the millet beds beside Aama's house");return true;
  }
  const s=plot.state;
  if(code==="Digit1"){
   if(s.planted){say(s.growth>=1?"Millet is ripe — press 3 to harvest":"Millet is already growing");return true;}
   if(!store.seeds){say("Harvest a ripe millet bed for more seeds");return true;}
  }
  if(code==="Digit2"){
   if(!s.planted){say("Plant millet seeds first with 1");return true;}
   if(s.growth>=1){say("Millet is ripe — press 3 to harvest");return true;}
   if(!store.water){say("Collect water first with 5");return true;}
   if(s.moisture>=.9){say("The bed is already well watered");return true;}
  }
  if(code==="Digit3"&&(!s.planted||s.growth<1)){
   if(store.millet>0){store.dokoCarrying=true;ensureBasket();save();say("Carrying harvested millet — 3 to stow");return true;}
   say(s.planted?"Wait for the millet to ripen":"Plant seeds with 1");return true;
  }
  const stance=safeApproach(plot);
  if(!stance){say("Move beside the bed where the ground is clear");return true;}
  store.dokoCarrying=false;if(basket)basket.visible=false;
  job=ui.chore={crop:true,plot,code,...stance,started:false,t:0,end:code==="Digit1"?2.8:code==="Digit2"?3.15:4.2,crouch:false};
  return true;
 }
 function hand(side,target,right,weight,grip=.8){
  if(!b||!b["upperarm_"+side]||!b["lowerarm_"+side]||!b["hand_"+side])return target;
  const bones=["upperarm_","lowerarm_","hand_"].map(k=>b[k+side]);
  for(const bone of bones)saved.push([bone,bone.quaternion.clone()]);
  solveOarGrip(b,side,target,right,hero.root);
  for(const [bone,q] of saved.slice(-3))bone.quaternion.slerp(q,1-weight);
  hero.setVisualGrip?.(side,weight*grip);
  return bones[2].localToWorld(palmInHand(side));
 }
 function lean(angle,right,weight){
  const bone=b?.spine_03;if(!bone?.parent)return;
  saved.push([bone,bone.quaternion.clone()]);
  const axis=right.clone().applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert());
  bone.quaternion.premultiply(new Q().setFromAxisAngle(axis,-angle*weight));
 }
 function carry(dir,weight=1){
  const o=ensureBasket(),right=new V(-dir.z,0,dir.x),center=p.clone().addScaledVector(dir,.48);
  o.visible=true;o.position.copy(center).addScaledVector(up,.48);o.rotation.set(0,Math.atan2(dir.x,dir.z),0);o.scale.setScalar(.71);o.setHarvestLOD?.(0);
  const rim=center.clone().addScaledVector(up,1.02);
  hand("l",rim.clone().addScaledVector(right,-.27),right,weight,.96);
  hand("r",rim.clone().addScaledVector(right,.27),right,weight,.96);
 }
 function pose(){
  const {code,t,end,dir,target}=job,right=new V(-dir.z,0,dir.x),w=T.MathUtils.smoothstep(t,.08,.48)*(1-T.MathUtils.smoothstep(t,end-.32,end));
  const crouch=code==="Digit1"||code==="Digit3"&&t<end-.95;
  job.crouch=crouch&&t>.15&&t<end-.3;
  lean(code==="Digit1"?.6:code==="Digit2"?.16:.42,right,w);
  if(code==="Digit1"){
   const pulse=.5+.5*Math.sin(t*5.9);
   const anchor=p.clone().addScaledVector(dir,.4).addScaledVector(right,.14).addScaledVector(up,.53+.19*pulse);
   const palm=hand("r",anchor,right,w,.26+(.6*pulse));
   hand("l",p.clone().addScaledVector(dir,.2).addScaledVector(right,-.22).addScaledVector(up,.65),right,w,.55);
   grain.visible=t>.55&&t<end-.5;
   if(grain.visible)for(let i=0;i<grain.count;i++){
    const u=((t*1.9-i*.031)%1+1)%1;
    const q=palm.clone().lerp(target,u).addScaledVector(right,.26*u*Math.sin(i*5));q.y=Math.max(target.y+.07,q.y-.25*u*u);helper.position.copy(q);helper.updateMatrix();grain.setMatrixAt(i,helper.matrix);
   }grain.instanceMatrix.needsUpdate=true;
  }else if(code==="Digit2"){
   const lift=T.MathUtils.smoothstep(t,.44,1.16),tilt=Math.sin(Math.PI*lift*.5);
   const anchor=p.clone().addScaledVector(dir,.48+.12*lift).addScaledVector(right,.16).addScaledVector(up,.84+.16*lift);
   const palm=hand("r",anchor,right,w,.97);
   hand("l",anchor.clone().addScaledVector(right,-.34).addScaledVector(up,-.13),right,w,.84);
   pail.visible=w>.06;pail.position.copy(palm).addScaledVector(up,-.26).addScaledVector(dir,.08);
   pail.rotation.set(0,Math.atan2(dir.x,dir.z),0);pail.rotateX(-.8*tilt);surface.visible=tilt<.65;
   drops.visible=t>1&&t<end-.45;
   if(drops.visible)for(let i=0;i<drops.count;i++){
    const u=((t*2-i*.037)%1+1)%1,q=pail.position.clone().addScaledVector(dir,.11).addScaledVector(up,.17).lerp(target,u);
    q.addScaledVector(right,.34*u*Math.sin(i*6));q.y=Math.max(target.y+.07,q.y-.17*u*u);
    helper.position.copy(q);helper.updateMatrix();drops.setMatrixAt(i,helper.matrix);
   }drops.instanceMatrix.needsUpdate=true;
  }else{
   const lifting=t>end-1.06;
   if(lifting){sickle.visible=false;carry(dir,w);return;}
   const swing=Math.sin(t*5.7),center=p.clone().addScaledVector(dir,.46).addScaledVector(up,.68+.10*swing);
   const palm=hand("r",center.clone().addScaledVector(right,.2+.18*swing),right,w,.98);
   hand("l",center.clone().addScaledVector(right,-.19),right,w,.66);
   sickle.visible=w>.08;sickle.position.copy(palm);sickle.rotation.set(.24,Math.atan2(dir.x,dir.z),-1.05+.6*swing);
   const o=ensureBasket();o.visible=true;o.position.copy(p).addScaledVector(right,-.56);o.position.y=target.y;o.rotation.set(0,job.yaw,0);
  }
 }
 function complete(){
  const {plot,code}=job,s=plot.state;
  if(code==="Digit1"){store.seeds--;Object.assign(s,fieldState(true,.045,.14));say("Millet planted — press 2 to water");}
  else if(code==="Digit2"){store.water--;s.moisture=1;say("Watered the millet bed — keep the soil moist");}
  else{store.millet+=6;store.seeds+=2;Object.assign(s,fieldState(false,0,0));store.dokoCarrying=true;say("+6 millet and +2 seeds — carrying the doko");}
  if(ui.chore===job)ui.chore=null;
  job=null;restore();pail.visible=drops.visible=grain.visible=sickle.visible=false;
  refresh(plot,true);save();dirty=saveClock=0;
 }
 function hint(plot){
  const s=plot.state;
  if(!s.planted)return "1 Plant millet ("+store.seeds+" seeds)";
  if(s.growth>=1)return "3 Harvest millet (+6 grain)";
  return "Millet "+Math.floor(s.growth*100)+"% • soil "+Math.round(s.moisture*100)+"% • 2 Water ("+store.water+" units)";
 }
 function update(dt,enabled,rain=0){
  init();ui.cropHint="";
  if(!ui.paused&&!ui.menuReplay&&!ui.cinematic&&!ui.titleOpen&&!ui.photo&&valid(dt)&&dt>0){
   for(const plot of plots)if(advanceCrop(plot.state,dt,typeof rain==="number"?rain:0)){refresh(plot);dirty+=dt;}
   if(dirty&&(saveClock+=dt)>12){save();dirty=saveClock=0;}
  }
  if(!enabled||ui.recovery||ui.boat?.aboard){
   if(job)cancel();if(basket)basket.visible=false;return;
  }
  if(job){
   if(ui.chore!==job){cancel();return;}
   const names={Digit1:"Planting millet",Digit2:"Watering millet",Digit3:"Harvesting millet"};
   ui.cropHint=names[job.code]+" • X Cancel";
   job.t+=dt;
   if(!job.started){
    if(job.t>3.5){cancel();say("Path blocked — try from closer");return;}
    if(between(p,job.goal)>.095||ui.equip>0)return;
    job.started=true;job.t=0;
   }
   if(job.t>=job.end){complete();return;}
   pose();return;
  }
  if(store.dokoCarrying){
   if(!ui.chore&&!ui.aim&&!ui.equip&&!ui.torchActive){const dir=new V(Math.sin(hero.root.rotation.y),0,Math.cos(hero.root.rotation.y));carry(dir);ui.cropHint="Carrying doko ("+store.millet+" millet) • 3 Stow";}
   else if(basket)basket.visible=false;
  }else if(basket)basket.visible=false;
  const plot=nearby();
  if(plot&&!store.dokoCarrying&&!ui.chore)ui.cropHint=hint(plot);

 }
 function flush(){if(dirty&&!ui.menuReplay&&!ui.titleOpen){save();dirty=saveClock=0;}}
 return {begin,update,cancel,plots:()=>{init();return plots;},stow,flush};
}