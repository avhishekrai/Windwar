// Village woodcutting and water collection. Only designated fallen wood is harvested;
// the player's existing wood inventory, campfire/crafting and quest tally are reused.
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {solveOarGrip,palmInHand} from "./rowingGrip.js";
import {waterLevel} from "./land.js";
const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ease=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
export const waterCapacity=8,waterFill=4,woodYield=6,woodRespawn=90000;
const yieldFor=store=>woodYield+(store.hatchet?2:0);
export const workSites=Object.freeze({
 wood:[["village-east",9.5,-7.5],["village-west",-14.5,-22],["trail",-25,-42]],
 water:[["village",6,-14.5],["lakeside",-9,-99],["far-shore",-213,-227]]
});
const mats={
 bark:new T.MeshStandardMaterial({color:0x4e3828,roughness:.97}),
 wood:new T.MeshStandardMaterial({color:0x9c673b,roughness:.82}),
 grain:new T.MeshStandardMaterial({color:0xb88b54,roughness:.92}),
 ring:new T.MeshStandardMaterial({color:0x7d552f,roughness:.95}),
 stone:new T.MeshStandardMaterial({color:0x767367,roughness:.95}),
 mortar:new T.MeshStandardMaterial({color:0x544d41,roughness:.98}),
 metal:new T.MeshStandardMaterial({color:0x9aacae,metalness:.72,roughness:.4}),
 brass:new T.MeshStandardMaterial({color:0x967139,metalness:.65,roughness:.38}),
 water:new T.MeshStandardMaterial({color:0x6eaeaf,roughness:.18,metalness:.14,transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide})
};
const box=new T.BoxGeometry();
// Static meshes of the same material share one draw call per workstation.
function batch(parent,keep=[]){
 const groups=new Map();for(const mesh of parent.children){if(!mesh.isMesh||keep.includes(mesh))continue;const key=mesh.material; if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);}
 for(const [material,meshes] of groups){if(meshes.length<2)continue;const geos=meshes.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix)});const g=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(!g)continue;const merged=new T.Mesh(g,material);merged.castShadow=meshes.some(m=>m.castShadow);merged.receiveShadow=true;parent.add(merged);for(const mesh of meshes)parent.remove(mesh);}
}
function piece(parent,g,mat,x=0,y=0,z=0,w=1,h=1,d=1){
 const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function cylinder(parent,r0,r1,h,mat,x=0,y=0,z=0,rad=18,open=false){return piece(parent,new T.CylinderGeometry(r0,r1,h,rad,1,open),mat,x,y,z)}
function torus(parent,r,wire,mat,x,y,z){const ring=piece(parent,new T.TorusGeometry(r,wire,5,28),mat,x,y,z);ring.rotation.x=Math.PI/2;return ring}
function stump(parent){
 cylinder(parent,.30,.37,.54,mats.bark,0,.27,0,15);
 cylinder(parent,.29,.29,.018,mats.grain,0,.545,0,24);
 for(let i=1;i<5;i++)torus(parent,i*.053,.0035,mats.ring,.008,.556,-.006);
 for(let i=0;i<9;i++){
  let a=i*Math.PI*2/9;
  const r=piece(parent,box,mats.bark,Math.sin(a)*.26,.045,Math.cos(a)*.26,.11,.10,.19);r.rotation.y=a;
 }
}
function firewood(parent){
 const intact=new T.Group(),split=new T.Group();parent.add(intact,split);
 cylinder(intact,.124,.157,.31,mats.bark,0,.715,0,12);
 cylinder(intact,.126,.126,.009,mats.grain,0,.875,0,20);
 for(let i=1;i<=3;i++)torus(intact,i*.032,.0025,mats.ring,.008,.88,0);
 for(let i=0;i<4;i++){
  // Wedge-shaped pieces visibly replace the round when chopped.
  const a=i*Math.PI/2,g=new T.CylinderGeometry(.13,.16,.30,5,1,false,0,Math.PI/2);
  const billet=piece(split,g,i%2?mats.wood:mats.grain,Math.sin(a)*.13,.65,Math.cos(a)*.13);
  billet.rotation.set(.14*Math.sin(a),a,.14*Math.cos(a));
 }
 // A couple of unsplit spare rounds resting beside the stump.
 for(let i=0;i<2;i++){
  const log=cylinder(parent,.102,.124,.55,mats.bark,.47,.12,-.12+i*.22,12);log.rotation.z=Math.PI*.5;
  const end=cylinder(parent,.106,.106,.015,mats.grain,.745,.12,-.12+i*.22,16);end.rotation.z=Math.PI*.5;
 }
 return {intact,split};
}
function basin(parent){
 // Low stone village water stand: layered circular masonry surrounds a visible
 // water surface and is deliberately separate from the ritual shrine.
 cylinder(parent,.59,.65,.13,mats.stone,0,.065,0,24);
 cylinder(parent,.47,.53,.45,mats.mortar,0,.285,0,24,true);
 for(let row=0;row<3;row++)for(let i=0;i<12;i++){
  const a=(i+row*.5)*Math.PI*2/12,r=.47-row*.012;
  const stone=piece(parent,box,mats.stone,Math.cos(a)*r,.17+row*.127,Math.sin(a)*r,.235,.121,.15);
  stone.rotation.y=-a-Math.PI/2;
 }
 const liner=cylinder(parent,.455,.42,.1,mats.stone,0,.515,0,28,true);liner.material.side=T.DoubleSide;
 torus(parent,.49,.052,mats.stone,0,.56,0);
 const water=cylinder(parent,.43,.43,.009,mats.water,0,.482,0,40);water.castShadow=false;
 // A small wooden backstone and bronze spout visually identify the source.
 piece(parent,box,mats.stone,0,.7,-.47,.22,.45,.24);
 const spout=cylinder(parent,.017,.021,.17,mats.brass,0,.76,-.33,10);spout.rotation.x=Math.PI/2;
 const stream=cylinder(parent,.011,.016,.22,mats.water,0,.625,-.247,9);stream.castShadow=false;
 const marker=torus(parent,.075,.005,mats.water,0,.493,-.247);marker.castShadow=false;
 return {water,marker};
}
function axeModel(parent){
 const a=new T.Group();a.name="Woodcutting axe";parent.add(a);
 // Handle axis is +Y; model origin is the bottom hand's grip.
 const handle=cylinder(a,.022,.028,.68,mats.wood,0,.255,0,10);
 handle.rotation.z=-.035;
 cylinder(a,.031,.031,.105,mats.ring,0,.016,0,12);
 const shape=new T.Shape();shape.moveTo(-.032,-.042);shape.lineTo(.057,-.055);shape.lineTo(.162,-.105);
 shape.quadraticCurveTo(.198,-.065,.205,.035);shape.quadraticCurveTo(.197,.087,.161,.109);
 shape.lineTo(.055,.057);shape.lineTo(-.032,.050);shape.closePath();
 const steel=new T.ExtrudeGeometry(shape,{depth:.041,bevelEnabled:true,bevelSize:.008,bevelThickness:.004,bevelSegments:2,steps:1});
 steel.translate(0,0,-.0205);piece(a,steel,mats.metal,0,.59,0);
 piece(a,box,mats.ring,-.043,.59,0,.07,.082,.06);
 return a;
}
function pailModel(parent){
 const p=new T.Group();p.name="Water collection vessel";parent.add(p);
 const profile=[new T.Vector2(0,0),new T.Vector2(.105,0),new T.Vector2(.14,.035),new T.Vector2(.158,.145),new T.Vector2(.133,.235),new T.Vector2(.112,.25),new T.Vector2(.103,.245),new T.Vector2(.119,.211),new T.Vector2(.146,.14),new T.Vector2(.128,.045),new T.Vector2(.091,.012),new T.Vector2(0,.012)];
 piece(p,new T.LatheGeometry(profile,24),mats.brass);
 torus(p,.116,.008,mats.metal,0,.246,0);
 torus(p,.15,.006,mats.brass,0,.139,0);
 const curve=new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{const a=i*Math.PI/12;return new V(Math.cos(a)*.155,.197+.17*Math.sin(a),0)}));
 piece(p,new T.TubeGeometry(curve,24,.008,5,false),mats.metal);
 const water=cylinder(p,.117,.117,.008,mats.water,0,.05,0,28);water.castShadow=false;water.visible=false;
 return {root:p,water};
}
export function woodWater(world,hero,ui,store,save,say){
 store.water=clamp(Number.isFinite(store.water)?Math.floor(store.water):0,0,waterCapacity);
 store.woodCutAt=store.woodCutAt&&typeof store.woodCutAt==="object"&&!Array.isArray(store.woodCutAt)?store.woodCutAt:{};
 store.wood??=0;
 const root=hero.root,b=hero.boneByName,scene=world.scene;
 const height=(x,z)=>world.heightAt?.(x,z)??world.sample(x,z).h;
 const stations=[];
 for(const kind of ["wood","water"])for(const [id,x,z] of workSites[kind]){
  const node=new T.Group();node.name=kind==="wood"?"Deadwood chopping station":"Village water stand";node.position.set(x,height(x,z),z);scene.add(node);
  let model;if(kind==="wood"){stump(node);model=firewood(node);batch(model.intact);batch(model.split);batch(node)}else {model=basin(node);batch(node,[model.water,model.marker]);}
  const site={id,kind,node,p:node.position,rad:kind==="wood"?.36:.61,...model};
  stations.push(site);
  // Small obstacle only at this new prop, never on the trail itself.
  site.collider=[x,node.position.y,z,site.rad,kind==="wood"?.91:.9];world.landmarks?.push(site.collider);
 }
 world.woodWaterClear=(x,z)=>stations.some(s=>Math.hypot(x-s.p.x,z-s.p.z)<(s.kind==="wood"?.95:.75));
 const props=new T.Group();props.name="Village work tools";scene.add(props);
 const axe=axeModel(props),pail=pailModel(props);
 const chips=Array.from({length:9},(_,i)=>{const m=piece(props,box,mats.grain,0,0,0,.015,.008,.03+i*.002);m.visible=false;return m});
 axe.visible=pail.root.visible=props.visible=false;
 const joints=["spine_02","spine_03","neck_01","head","upperarm_l","lowerarm_l","hand_l","upperarm_r","lowerarm_r","hand_r"].map(n=>b[n]).filter(Boolean);
 const saved=joints.map(()=>new Q());let posed=false,job=null;
 function restoreLocal(){
  if(!posed)return;
  joints.forEach((bone,i)=>bone.quaternion.copy(saved[i]));
  hero.setVisualGrip?.("r",0);hero.setVisualGrip?.("l",0);posed=false;
 }
 const restore=ui.restorePose;ui.restorePose=()=>{restoreLocal();restore?.()};
 const available=s=>!Number.isFinite(store.woodCutAt[s.id])||store.woodCutAt[s.id]<=Date.now();
 function nearest(kind,max=2.85){
  return stations.filter(s=>s.kind===kind&&Math.abs(s.p.y-root.position.y)<1.4&&flat(s.p,root.position)<=max).sort((a,b)=>flat(root.position,a.p)-flat(root.position,b.p))[0];
 }
 function safe(x,z){
  const q=world.sample?.(x,z)??{h:height(x,z),slope:0},h=q.h;
  if(!Number.isFinite(h)||h<waterLevel(x,z)+.05||Math.abs(h-root.position.y)>.8||(q.slope??0)>1)return false;
  return !world.blocked?.(x,h+.22,z,.29,1.45)&&!world.personBlocked?.(root.position.x,root.position.z,x,h+.16,z,.29,1.55);
 }
 function approach(site){
  const p=root.position,angle=Math.atan2(p.x-site.p.x,p.z-site.p.z),r=site.kind==="wood"?.98:1.03;
  for(const delta of [0,.35,-.35,.75,-.75,1.25,-1.25,2.1,-2.1,Math.PI]){
   const a=angle+delta,x=site.p.x+Math.sin(a)*r,z=site.p.z+Math.cos(a)*r;
   if(!safe(x,z))continue;
   let clear=true;
   const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.22);
   for(let i=1;i<=n;i++)if(!safe(T.MathUtils.lerp(p.x,x,i/n),T.MathUtils.lerp(p.z,z,i/n))){clear=false;break}
   if(clear)return new V(x,height(x,z),z);
  }
 }
 function cancel(){
  if(!job)return;
  restoreLocal();if(job.site.marker)job.site.marker.scale.setScalar(1);if(ui.chore===job)ui.chore=null;job=null;
  props.visible=false;axe.visible=false;pail.root.visible=false;
  chips.forEach(c=>c.visible=false);ui.woodWaterHint="";
 }
 function begin(code){
  const kind=code==="Digit4"?"wood":code==="Digit5"?"water":null;
  if(!kind)return false;
  if(job||ui.chore){say("Finish your current task first");return true}
  const site=nearest(kind);
  if(!site){say(kind==="wood"?"Find a chopping stump by the village":"Find the stone water stand or lakeside source");return true}
  if(kind==="wood"&&!available(site)){say("This round has been split - try another stump or wait");return true}
  if(kind==="water"&&store.water>=waterCapacity){say("Water vessel full (8/8)");return true}
  const goal=approach(site);
  if(!goal){say("Approach from the open side");return true}
  const dir=site.p.clone().sub(goal).setY(0).normalize();
  job={kind,site,goal,dir,yaw:Math.atan2(dir.x,dir.z),t:0,wait:0,end:kind==="wood"?5.5:4.5,started:false,crouch:false,woodWater:true};
  ui.chore=job;return true;
 }
 function pose(j){
  if(!joints.length)return;
  joints.forEach((bone,i)=>saved[i].copy(bone.quaternion));posed=true;
  const p=root.position,dir=j.dir,right=new V(-dir.z,0,dir.x);
  const local=(r,h,f)=>p.clone().addScaledVector(right,r).addScaledVector(up,h).addScaledVector(dir,f);
  const t=j.t,weight=ease(t,0,.36)*(1-ease(t,j.end-.42,j.end));
  const rotate=(bone,axis,r)=>{if(!bone)return;const q=axis.clone().applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert());bone.quaternion.premultiply(new Q().setFromAxisAngle(q,r));};
  const grip=(side,target,axis,strength=1)=>{
   if(!b["hand_"+side])return target.clone();
   const bones=["upperarm_","lowerarm_","hand_"].map(k=>b[k+side]),old=bones.map(x=>x.quaternion.clone());
   solveOarGrip(b,side,target,axis,root);bones.forEach((bone,i)=>bone.quaternion.slerp(old[i],1-weight));
   hero.setVisualGrip?.(side,strength*weight);return bones[2].localToWorld(palmInHand(side));
  };
  props.visible=true;axe.visible=j.kind==="wood";pail.root.visible=j.kind==="water";
  if(j.kind==="wood"){
   // Three distinct overhead-to-downward strokes. Position the axe from the
   // actual right palm and use the same shaft for the upper left-hand grip.
   const u=clamp((t-.3)/1.46,0,3),n=Math.min(2,Math.floor(u)),f=clamp(u-n,0,1);
   const raising=ease(f,0,.47),strike=ease(f,.47,.73),recovery=ease(f,.73,1);
   const lift=raising*(1-strike),hit=strike*(1-recovery);
   const a=.12+lift*.97-hit*.93,axis=dir.clone().multiplyScalar(.48+hit*.25).addScaledVector(up,Math.sin(a)).normalize();
   const wanted=local(-.08,1.17+.35*lift-.10*hit,.33+.16*hit-.10*lift);
   rotate(b.spine_03,right,-(.05+.23*hit)*weight);
   rotate(b.neck_01,right,-.10*hit*weight);
   const palm=grip("r",wanted,axis);
   grip("l",palm.clone().addScaledVector(axis,.16).addScaledVector(right,.055),axis);
   axe.position.copy(palm);axe.quaternion.setFromUnitVectors(up,axis);
   // Orient the axe's blade into the swing plane; the cutting face follows direction.
   const bladeForward=dir.clone().projectOnPlane(axis).normalize();
   if(bladeForward.lengthSq()>.001){
    const basis=new T.Matrix4().makeBasis(bladeForward,axis.clone(),bladeForward.clone().cross(axis).normalize());
    axe.quaternion.setFromRotationMatrix(basis);
   }
   const age=(f-.70)*1.46;
   chips.forEach((chip,i)=>{
    chip.visible=age>=0&&age<.39&&hit>.14;
    if(chip.visible){chip.position.copy(j.site.p).addScaledVector(up,.87+age*(.48+i*.035)-4.1*age*age).addScaledVector(right,age*(i%2?1:-1)*(.35+.035*i)).addScaledVector(dir,.08*Math.sin(i)+age*.12);chip.rotation.set(i+age*9,age*7+i,.8+i);}
   });
   j.site.intact.visible=t<4.5;j.site.split.visible=t>=4.5;
  }else{
   const dip=ease(t,.28,1.2)*(1-ease(t,2.55,3.12));
   const lift=ease(t,2.55,3.38);
   j.crouch=t>.3&&t<3.05;
   rotate(b.spine_03,right,-.37*dip*weight);
   rotate(b.neck_01,right,-.13*dip*weight);
   const target=local(-.13,.94-.16*dip+.23*lift,.30+.37*dip-.11*lift);
   const palm=grip("r",target,right);
   grip("l",local(.21,.82+.24*lift-.09*dip,.30+.31*dip),right,.55);
   pail.root.position.copy(palm).addScaledVector(up,-.367);
   pail.root.quaternion.setFromAxisAngle(up,Math.atan2(dir.x,dir.z));
   pail.water.visible=t>1.52;pail.water.position.y=.025+.16*ease(t,1.53,2.54);
   j.site.marker.scale.setScalar(1+.3*Math.sin(t*7));
   chips.forEach(c=>c.visible=false);
  }
 }
 function finish(j){
  if(j.kind==="wood"){
   if(!available(j.site)){cancel();say("Already chopped");return}
   const units=yieldFor(store);store.wood+=units;store.woodCutAt[j.site.id]=Date.now()+woodRespawn;
   ui.missionGather?.(units,"wood");save();cancel();say("+"+units+" wood - split deadwood");
  }else{
   const units=Math.min(waterFill,waterCapacity-store.water);
   if(units){store.water+=units;save()}
   cancel();say(units?"+"+units+" water ("+store.water+"/8) - ready for crops":"Water vessel full");
  }
 }
 function update(dt,enabled){
  for(const s of stations){
   s.node.visible=flat(s.p,root.position)<115;if(s.node.visible){s.node.position.y=height(s.p.x,s.p.z);s.collider[1]=s.node.position.y;}
   if(s.kind==="wood"&&job?.site!==s){s.intact.visible=available(s);s.split.visible=!s.intact.visible}
  }
  if(job&&ui.chore!==job){cancel();return}
  if(!enabled){if(job)cancel();ui.woodWaterHint="";return}
  if(!job){
   const water=nearest("water"),wood=nearest("wood"),hints=[];
   if(wood)hints.push(available(wood)?"4 Chop wood (+"+yieldFor(store)+")":"Deadwood replenishing");
   if(water)hints.push(store.water<waterCapacity?"5 Fetch water ("+store.water+"/8)":"Water full (8/8)");
   ui.woodWaterHint=hints.join(" | ");return;
  }
  const j=job;
  ui.woodWaterHint=(j.kind==="wood"?"Chopping deadwood":"Filling vessel")+" | "+(j.started?Math.min(99,Math.floor(j.t/j.end*100))+"%":"Approaching")+" | X Cancel";
  if(!j.started){
   if((j.wait+=dt)>6){cancel();say("Path blocked - try from closer");return}
   if(flat(root.position,j.goal)>.10||(ui.equip??0)>.01)return;
   j.started=true;
  }
  if(flat(root.position,j.goal)>.52){cancel();say("Moved away from workstation");return}
  j.t+=Math.max(0,dt);
  if(j.t>=j.end){finish(j);return}
  pose(j);
 }
 return {begin,update,cancel,stations};
}