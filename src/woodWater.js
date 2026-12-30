import * as T from "three";
import {metalMaterial} from "./pbrMaterials.js";
import {installCuttableTree} from "./treeFelling.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {solveOarGrip,solveToolGrip,palmInHand} from "./rowingGrip.js";
import {waterLevel} from "./land.js";
import {waterFetchPose,scoopTarget,vesselHandle} from "./waterFetchPose.js";
const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ease=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
export const waterCapacity=8,waterFill=4,woodYield=6,woodRespawn=600000;
const yieldFor=store=>woodYield+(store.hatchet?2:0);
export const workSites=Object.freeze({
 wood:[["village-east",9.5,-7.5],["village-west",-14.5,-22],["trail",-25,-42],["lower",14,-5],["west-bank",-22,-30],["ridge-tree",18,-34],["hut-tree",-45,-51],["landing-tree",25,-76]],
 stone:[["quartz",-4.6,-2.5],["granite",5.6,-3.7],["slate",-15,-31],["gneiss",17,-13],["bank-rock",31,-76]],
 water:[["village",6,-14.5],["lakeside",-9,-99],["far-shore",-213,-227]]
});
const mats={
 bark:new T.MeshStandardMaterial({color:0x4e3828,roughness:.97}),
 wood:new T.MeshStandardMaterial({color:0x9c673b,roughness:.82}),
 grain:new T.MeshStandardMaterial({color:0xb88b54,roughness:.92}),
 ring:new T.MeshStandardMaterial({color:0x7d552f,roughness:.95}),
 stone:new T.MeshStandardMaterial({color:0x767367,roughness:.95}),
 mortar:new T.MeshStandardMaterial({color:0x544d41,roughness:.98}),
 metal:metalMaterial(0x9aacae,{roughness:.83}),
 brass:metalMaterial(0x967139,{roughness:.9,metalness:.94}),
 water:new T.MeshStandardMaterial({color:0x6eaeaf,roughness:.18,metalness:0,transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide})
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
function resource(parent,kind,index){
 const intact=new T.Group(),split=new T.Group();
 let fallbackStump=null,fallbackTrunk=null;
 parent.add(intact,split);
 if(kind==="stone"){
  const rock=new T.DodecahedronGeometry(1,1);
  const verts=rock.attributes.position;for(let i=0;i<verts.count;i++){const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);const r=1+.094*Math.sin(x*31+y*19+z*28)+.05*Math.cos(z*38-y*22);verts.setXYZ(i,x*r,y*r,z*r);}rock.computeVertexNormals();
  for(let i=0;i<6;i++){
   const a=i*2.4;
   const r=piece(i<3?intact:parent,rock,i%2?mats.stone:mats.mortar,Math.sin(a)*.23,i<3?.38:.035,Math.cos(a)*.21,.41,.54-i*.064,.42);
   r.rotation.set(a,.6*i,a*.25);
  }
  for(let i=0;i<6;i++)piece(split,rock,mats.stone,.44*Math.sin(i),.1,.44*Math.cos(i),.13,.17,.16);
 }else{
  fallbackStump=new T.Group();parent.add(fallbackStump);
  cylinder(fallbackStump,.15,.23,.46,mats.bark,0,.22,0);
  cylinder(fallbackStump,.15,.15,.012,mats.grain,0,.45,0);
  for(let i=1;i<=4;i++)torus(fallbackStump,i*.031,.0018,mats.ring,0,.458,0,24);
  intact.position.y=.44;
  fallbackTrunk=cylinder(intact,.093,.152,1.65,mats.bark,0,.82,0);
  // One reusable imported canopy and stem per tree. Load after the forest is ready.
  intact.rotation.order="YXZ";
  for(let i=0;i<2;i++)cylinder(split,.105,.11,.95,mats.bark,.24+i*.22,.12,0).rotation.x=1.57;
 }
 return {intact,split,index,fallbackStump,fallbackTrunk,cutHeight:.7,cutRadius:.15};
}
function crown(s,realisticTree){
 if(!realisticTree||s.loaded)return;
 const tree=realisticTree(s.index%2?2:3);
 if(!tree||s.loaded)return;
 installCuttableTree(s,tree,.52+s.index%3*.065);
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
 const ripple=torus(parent,.18,.004,mats.water,0,.493,0);ripple.name="Vessel water ripple";ripple.castShadow=false;ripple.visible=false;
 return {water,marker,ripple};
}
function axeModel(parent,mining=false){
 const a=new T.Group();a.name=mining?"Mining pickaxe":"Woodcutting axe";parent.add(a);
 // Handle axis is +Y; model origin is the bottom hand's grip.
 cylinder(a,.017,.019,.66,mats.wood,0,.265,0,16);
 cylinder(a,.020,.021,.32,mats.ring,0,.22,0,16);
 cylinder(a,.021,.022,.11,mats.ring,0,.005,0,16);
 const shape=new T.Shape();shape.moveTo(-.032,-.042);shape.lineTo(.057,-.055);shape.lineTo(.162,-.105);
 shape.quadraticCurveTo(.198,-.065,.205,.035);shape.quadraticCurveTo(.197,.087,.161,.109);
 shape.lineTo(.055,.057);shape.lineTo(-.032,.050);shape.closePath();
 const steel=new T.ExtrudeGeometry(shape,{depth:.041,bevelEnabled:true,bevelSize:.008,bevelThickness:.004,bevelSegments:2,steps:1});
 steel.translate(0,0,-.0205);const head=a.userData.head=new T.Group();head.position.y=.59;a.add(head);
 if(mining){
  for(const s of [-1,1]){
   const tooth=cylinder(head,.009,.052,.29,mats.metal,s*.14,-.033,0,8);
   tooth.rotation.z=-s*1.79;
  }
  piece(head,box,mats.metal,0,0,0,.099,.104,.084);
 }else piece(head,steel,mats.metal);
 piece(head,box,mats.ring,-.043,0,0,.07,.082,.06);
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
export function woodWater(world,hero,ui,store,save,say,camera=null){
 // Reuse the already-loaded bark and rock PBR scans. No extra file assets.
 if(world.workSurfaces){
  const {pine,rock}=world.workSurfaces;
  for(const [m,maps,tint] of [[mats.bark,pine,0xd7bf99],[mats.stone,rock,0xc5c3b7],[mats.mortar,rock,0x9c9589]]){
   m.setValues({...maps,color:new T.Color(tint),metalness:0,aoMapIntensity:.65,normalScale:new T.Vector2(.87,.87)});m.needsUpdate=true;
  }
 }
 store.water=clamp(Number.isFinite(store.water)?Math.floor(store.water):0,0,waterCapacity);
 store.woodCutAt=store.woodCutAt&&typeof store.woodCutAt==="object"&&!Array.isArray(store.woodCutAt)?store.woodCutAt:{};
 store.wood??=0;
 const root=hero.root,b=hero.boneByName,scene=world.scene;
 const height=(x,z)=>world.heightAt?.(x,z)??world.sample(x,z).h;
 const stations=[];
 for(const kind of ["wood","stone","water"])for(const [id,x,z] of workSites[kind]){
  const node=new T.Group();node.name=kind==="wood"?"Timber tree":kind==="stone"?"Stone outcrop":"Village water stand";node.position.set(x,height(x,z),z);scene.add(node);
  let model;if(kind!=="water")model=resource(node,kind,stations.length);else {model=basin(node);batch(node,[model.water,model.marker,model.ripple]);}
  const site={id,kind,node,p:node.position,rad:kind==="wood"?.36:.61,...model};
  stations.push(site);
  // Small obstacle only at this new prop, never on the trail itself.
  site.collider=[x,node.position.y,z,site.rad,kind==="wood"?5:.9];world.landmarks?.push(site.collider);
 }
 world.woodWaterClear=(x,z)=>stations.some(s=>Math.hypot(x-s.p.x,z-s.p.z)<(s.kind==="wood"?.95:.75));
 const props=new T.Group();props.name="Village work tools";scene.add(props);
 const axe=axeModel(props),pick=axeModel(props,true),pail=pailModel(props);
 const chips=Array.from({length:9},(_,i)=>{const m=piece(props,box,mats.grain,0,0,0,.015,.008,.03+i*.002);m.visible=false;return m});
 axe.visible=pick.visible=pail.root.visible=props.visible=false;
 const joints=["spine_02","spine_03","neck_01","head","upperarm_l","lowerarm_l","hand_l","upperarm_r","lowerarm_r","hand_r"].map(n=>b[n]).filter(Boolean);
 const saved=joints.map(()=>new Q());let posed=false,job=null,restoreWater=null;
 function restoreLocal(){
  if(!posed)return;
  restoreWater?.();restoreWater=null;
  hero.visual?.setHaft?.(false);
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
  const p=root.position,angle=Math.atan2(p.x-site.p.x,p.z-site.p.z),r=site.kind==="wood"?1.055:site.kind==="water"?.965:1.03;
  const angles=[0,.35,-.35,.75,-.75,1.25,-1.25,1.57,-1.57,2.1,-2.1,Math.PI];
  const score=d=>Math.abs(height(site.p.x+Math.sin(angle+d)*r,site.p.z+Math.cos(angle+d)*r)-site.p.y)+Math.abs(d)*.055;
  if(site.kind==="stone"||site.kind==="water")angles.sort((a,b)=>score(a)-score(b));
  for(const delta of angles){
   const a=angle+delta,x=site.p.x+Math.sin(a)*r,z=site.p.z+Math.cos(a)*r;
   // The back of the stand holds the bronze spout and stone support.
   if(site.kind==="water"&&(Math.cos(a)<-.12||Math.abs(height(x,z)-site.p.y)>.34))continue;
   if(!safe(x,z))continue;
   let clear=true;
   const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.22);
   for(let i=1;i<=n;i++)if(!safe(T.MathUtils.lerp(p.x,x,i/n),T.MathUtils.lerp(p.z,z,i/n))){clear=false;break}
   if(clear)return new V(x,height(x,z),z);
  }
 }
 function cancel(){
  if(!job)return;
  restoreLocal();if(camera&&job.viewBefore){camera.position.copy(job.viewBefore.position);camera.quaternion.copy(job.viewBefore.rotation);camera.updateMatrixWorld(true);}if(job.site.marker)job.site.marker.scale.setScalar(1);if(job.site.ripple)job.site.ripple.visible=false;if(ui.chore===job)ui.chore=null;job=null;
  props.visible=false;axe.visible=pick.visible=false;pail.root.visible=false;
  chips.forEach(c=>c.visible=false);ui.woodWaterHint="";
 }
 function closest(){
  return [nearest("wood"),nearest("stone")].filter(Boolean).sort((a,b)=>flat(a.p,root.position)-flat(b.p,root.position))[0];
 }
 const toolName=k=>k==="stone"?"pickaxe":"axe";
 const hasTool=k=>store[toolName(k)]===true;
 function begin(code){
  const kind=code==="Digit5"?"water":code==="KeyG"||code==="Digit4"?closest()?.kind||"wood":null;
  if(!kind)return false;
  if(job||ui.chore){say("Finish your current task first");return true}
  const site=nearest(kind);
  if(!site){say(kind==="wood"?"Find a timber tree or stone outcrop by the village gate":"Find the stone water stand or lakeside source");return true}
  if(kind!=="water"&&!available(site)){say("Already harvested. Try another site.");return true}
  if(kind==="water"&&store.water>=waterCapacity){say("Water vessel full (8/8)");return true}
  const goal=approach(site);
  if(!goal){say("Approach from the open side");return true}
  const dir=site.p.clone().sub(goal).setY(0).normalize();
  const assembly=kind!=="water"&&!hasTool(kind);
  job={kind,assembly,site,goal,dir,yaw:Math.atan2(dir.x,dir.z),t:0,wait:0,end:assembly?3.25:kind==="water"?4.5:5.7,started:false,crouch:false,woodWater:true};
  ui.chore=job;return true;
 }
 function pose(j){
  if(!joints.length)return;
  joints.forEach((bone,i)=>saved[i].copy(bone.quaternion));posed=true;
  const p=root.position,dir=j.dir,right=new V(-dir.z,0,dir.x);
  const local=(r,h,f)=>p.clone().addScaledVector(right,r).addScaledVector(up,h).addScaledVector(dir,f);
  const t=j.t,weight=ease(t,0,.36)*(1-ease(t,j.end-.42,j.end));
  const rotate=(bone,axis,r)=>{if(!bone)return;const q=axis.clone().applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert());bone.quaternion.premultiply(new Q().setFromAxisAngle(q,r));};
  const haft=true;hero.visual?.setHaft?.(haft);
  const grip=(side,target,axis,strength=1)=>{
   if(!b["hand_"+side])return target.clone();
   const bones=["upperarm_","lowerarm_","hand_"].map(k=>b[k+side]),old=bones.map(x=>x.quaternion.clone());
   (haft?solveToolGrip:solveOarGrip)(b,side,target,axis,root);bones.forEach((bone,i)=>bone.quaternion.slerp(old[i],1-weight));
   hero.setVisualGrip?.(side,strength*weight);const sign=side==="l"?1:-1;return bones[2].localToWorld(haft?new V(sign*.091,sign*.031,0):palmInHand(side));
  };
  const tool=j.kind==="stone"?pick:axe;
  props.visible=true;axe.visible=pick.visible=false;pail.root.visible=j.kind==="water";
  if(j.kind!=="water"){
   tool.visible=weight>.84;
   const head=tool.userData.head;
   if(j.assembly){
    const fit=ease(t,.48,1.84),bind=ease(t,1.85,2.86);
    // Slide the collar onto the haft while both hands brace the wood.
    rotate(b.neck_01,right,-.32*weight);
    rotate(b.spine_03,right,-.12*weight);
    const axis=dir.clone().multiplyScalar(.32).addScaledVector(up,.86).addScaledVector(right,-.33).normalize();
    const palm=grip("r",local(.065,.96+.075*fit,.29),axis);
    tool.position.copy(palm);tool.quaternion.setFromUnitVectors(up,axis);
    head.position.set(0,.59+.085*(1-fit),0);
    grip("l",palm.clone().addScaledVector(axis,.265+.071*fit+.012*Math.sin(bind*12)),axis);
    return;
   }
   head.position.set(0,.59,0);
   // Wood uses a lateral waist-height swing: wind up, lead with the
   // shoulder and torso, strike the actual bark, then recover. Mining
   // keeps its distinct downward stone stroke.
   const u=clamp((t-.3)/1.46,0,3),n=Math.min(2,Math.floor(u)),f=clamp(u-n,0,1);
   const raising=ease(f,0,.47),strike=ease(f,.47,.73),recovery=ease(f,.73,1);
   const lift=raising*(1-strike),hit=strike*(1-recovery);
   let axis,wanted,bladeForward,contactPoint=null;
   if(j.kind==="wood"){
    const restAxis=dir.clone().multiplyScalar(.64).addScaledVector(right,-.58).addScaledVector(up,.37).normalize();
    const windAxis=right.clone().multiplyScalar(-.80).addScaledVector(dir,.34).addScaledVector(up,.34).normalize();
    const hitAxis=dir.clone().multiplyScalar(.855).addScaledVector(right,-.502).addScaledVector(up,-.14).normalize();
    axis=restAxis.clone().lerp(windAxis,raising).lerp(hitAxis,strike).lerp(restAxis,recovery).normalize();
    const bladeAtHit=dir.clone().projectOnPlane(hitAxis).normalize();
    const center=j.site.cutCenter?.clone()??new V(0,j.site.cutHeight,0);let radius=j.site.cutRadius;
    if(j.site.cutHull){const d=dir.clone().negate(),h=j.site.cutHull;let dist=Infinity;for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],ex=b[0]-a[0],ez=b[1]-a[1],qx=a[0]-center.x,qz=a[1]-center.z,det=d.x*ez-d.z*ex;if(Math.abs(det)<1e-6)continue;const r=(qx*ez-qz*ex)/det,u=(qx*d.z-qz*d.x)/det;if(r>0&&u>=0&&u<=1)dist=Math.min(dist,r);}if(Number.isFinite(dist))radius=dist;}
    contactPoint=j.site.p.clone().add(center).addScaledVector(dir,-Math.min(.45,radius)).addScaledVector(up,.215);
    const hitPalm=contactPoint.clone().addScaledVector(hitAxis,-.59).addScaledVector(bladeAtHit,-.198);
    wanted=local(.045,1.03,.32).lerp(local(.31,1.12,.24),raising).lerp(hitPalm,strike).lerp(local(.045,1.03,.32),recovery);
    rotate(b.spine_02,up,(-.32*lift+.28*hit)*weight);
    rotate(b.spine_02,right,-(.04+.16*hit)*weight);rotate(b.spine_03,right,-(.10+.19*hit)*weight);
    rotate(b.neck_01,right,-.08*hit*weight);
    // Keep the blade perpendicular to the shaft and pointing along the
    // swing's direction; both fists are coaxial with the handle.
    bladeForward=dir.clone().projectOnPlane(axis).normalize();
   }else{
    // Aim the leading point downward. The surface drops after each strike.
    const slope=clamp(p.y-j.site.p.y,-.1,.1);
    const a=.16+lift*.96-hit*(.35+.084*n+slope);
    axis=dir.clone().multiplyScalar(.49+hit*.25).addScaledVector(right,-.11).addScaledVector(up,Math.sin(a)).normalize();
    wanted=local(.025,1.11+.28*lift+(.052-.032*n)*hit,.305-.12*hit-.105*lift);
    rotate(b.spine_03,right,-(.07+.22*hit)*weight);rotate(b.neck_01,right,-.10*hit*weight);
    bladeForward=up.clone().negate().projectOnPlane(axis).normalize();
   }
   const palm=grip("r",wanted,axis);
   const upperGrip=j.kind==="wood"?.285-.055*hit:.245-.045*hit;
   const upperTarget=palm.clone().addScaledVector(axis,upperGrip);const upperPalm=grip("l",upperTarget,axis);j.leftGripError=upperPalm.distanceTo(upperTarget);
   tool.position.copy(palm);tool.quaternion.setFromUnitVectors(up,axis);
   if(bladeForward.lengthSq()>.001){
    const basis=new T.Matrix4().makeBasis(bladeForward,axis.clone(),bladeForward.clone().cross(axis).normalize());
    tool.quaternion.setFromRotationMatrix(basis);
   }
   if(j.kind==="stone")contactPoint=tool.localToWorld(new V(.282,.525,0));
   if(j.kind==="wood"&&contactPoint){const tip=tool.localToWorld(new V(.198,.59,0));j.contactError=tip.distanceTo(contactPoint);j.strikePhase=f;j.strikePoint=contactPoint;j.strikeTip=tip;j.gripTarget=wanted.clone();}
   const age=(f-.70)*1.46;
   if(age>=0&&j.lastHit!==n){world.workImpact?.(j.kind);j.lastHit=n;}
   chips.forEach((chip,i)=>{
    chip.material=j.kind==="stone"?mats.stone:mats.grain;
    chip.visible=age>=0&&age<.39&&hit>.14;
    if(chip.visible){chip.position.copy(contactPoint??j.site.p.clone().addScaledVector(up,.68)).addScaledVector(up,age*(.48+i*.035)-4.1*age*age).addScaledVector(right,age*(i%2?1:-1)*(.35+.035*i)).addScaledVector(dir,.08*Math.sin(i)+age*.12);chip.rotation.set(i+age*9,age*7+i,.8+i);}
   });
   const fall=clamp((t-4.3)/1.15,0,1),tree=j.kind==="wood";
   if(tree){if(j.site.whole)j.site.whole.visible=false;if(j.site.stump)j.site.stump.visible=true;j.site.intact.quaternion.setFromAxisAngle(new V(j.dir.z,0,-j.dir.x),fall*fall*1.55);if(j.site.stumpCap)j.site.stumpCap.visible=fall>.018;if(j.site.upperCap)j.site.upperCap.visible=fall>.018;}
   else j.site.intact.scale.y=1-.10*(n+hit);
   j.site.intact.visible=t<(tree?j.end:4.45);j.site.split.visible=!j.site.intact.visible;
  }else{
   // Stationary scoop: both shoes stay on the bank, hips lower naturally,
   // and both gripping palms are solved on the real curved vessel handle.
   j.crouch=false;restoreWater=waterFetchPose(hero,world,j,t);
   const yaw=new Q().setFromAxisAngle(up,Math.atan2(dir.x,dir.z));
   const wanted=scoopTarget(p,j.site.p,dir,t);
   const r=vesselHandle("r"),l=vesselHandle("l");
   const rOffset=r.anchor.clone().applyQuaternion(yaw),lOffset=l.anchor.clone().applyQuaternion(yaw);
   const rAxis=r.tangent.clone().applyQuaternion(yaw),lAxis=l.tangent.clone().applyQuaternion(yaw);
   const palm=grip("r",wanted.clone().add(rOffset),rAxis,.97);
   pail.root.position.copy(palm).sub(rOffset);
   pail.root.quaternion.copy(yaw);
   const leftTarget=pail.root.position.clone().add(lOffset);
   const leftPalm=grip("l",leftTarget,lAxis,.9);
   j.vesselError=pail.root.position.distanceTo(wanted);j.leftGripError=leftPalm.distanceTo(leftTarget);
   // The pail fills only once its rim actually reaches the basin surface.
      const mouth=pail.root.position.y+.25,overBasin=flat(pail.root.position,j.site.p)<.285;
   const elapsed=Math.max(0,t-(j.lastWaterT??t));j.lastWaterT=t;
   if(overBasin&&mouth<=j.site.p.y+.482+.003)j.waterDwell=(j.waterDwell||0)+elapsed;
   const fill=ease(j.waterDwell||0,0,.58);
   pail.root.visible=weight>.985;
   pail.water.visible=fill>.015;pail.water.position.y=.032+.158*fill;
   const ripple=j.site.ripple;
   if(ripple){ripple.visible=t>1.42&&t<3.01&&pail.root.position.y<j.site.p.y+.37;
    ripple.position.set(-dir.x*.18,.493,-dir.z*.18);
    ripple.scale.setScalar(1+.22*Math.sin(t*8));}
   chips.forEach(c=>c.visible=false);
  }
 }
 function finish(j){
  if(j.assembly){
   store[toolName(j.kind)]=true;save();cancel();say("Crafted "+toolName(j.kind)+" • G to use");return;
  }
  if(j.kind!=="water"){
   if(!available(j.site)){cancel();return}
   const units=j.kind==="stone"?4:yieldFor(store);
   store[j.kind]=(store[j.kind]||0)+units;
   store.woodCutAt[j.site.id]=Date.now()+woodRespawn;
   ui.missionGather?.(units,j.kind);save();cancel();say("+"+units+" "+j.kind);
  }else{
   if((j.waterDwell||0)<.4){cancel();say("Could not reach the water safely - approach from the open side");return;}
   const units=Math.min(waterFill,waterCapacity-store.water);
   if(units){store.water+=units;save()}
   cancel();say(units?"+"+units+" water ("+store.water+"/8) - ready for crops":"Water vessel full");
  }
 }
 function workView(j,dt){
  if(!camera||j.kind==="water")return; hero.root.visible=true; if(!j.viewBefore)j.viewBefore={position:camera.position.clone(),rotation:camera.quaternion.clone()};
  const p=root.position,side=new V(-j.dir.z,0,j.dir.x),focus=p.clone().addScaledVector(j.dir,.44).addScaledVector(up,1.05);
  // Choose a safe side shot that includes both the worker and target.
  let eye;for(const sign of [1,-1]){const c=focus.clone().addScaledVector(side,sign*3.1).addScaledVector(j.dir,-1.05).addScaledVector(up,.66);
   c.y=Math.max(c.y,height(c.x,c.z)+1.36);
   if(!world.blocked?.(c.x,c.y,c.z,.2,.22)){eye=c;break;}
  }
  eye??=focus.clone().addScaledVector(up,2.2).addScaledVector(j.dir,-2.5);eye.y=Math.max(eye.y,height(eye.x,eye.z)+1.1);
  const blend=ease(j.t,0,.6)*(1-ease(j.t,j.end-.4,j.end));
  camera.position.lerp(eye,blend);camera.quaternion.slerp(new Q().setFromRotationMatrix(new T.Matrix4().lookAt(camera.position,focus,up)),blend);camera.updateMatrixWorld(true);
 }
 function update(dt,enabled){
  for(const s of stations){
   s.node.visible=flat(s.p,root.position)<115;if(s.node.visible){s.node.position.y=height(s.p.x,s.p.z);s.collider[1]=s.node.position.y;}
   if(s.kind==="wood"&&s.node.visible)crown(s,world.realisticTree);
   if(s.kind!=="water"&&job?.site!==s){s.intact.quaternion.identity();s.intact.scale.y=1;const standing=available(s);s.intact.visible=standing&&!s.whole;s.split.visible=!standing;if(s.whole)s.whole.visible=standing;if(s.stump)s.stump.visible=!standing;if(s.stumpCap)s.stumpCap.visible=!standing;if(s.upperCap)s.upperCap.visible=false;s.collider[4]=s.kind==="wood"?(standing?5:.48):(standing?.9:.25)}
  }
  if(job&&ui.chore!==job){cancel();return}
  if(!enabled){if(job)cancel();ui.woodWaterHint="";return}
  if(!job){
   const water=nearest("water"),wood=closest(),hints=[];
   if(wood)hints.push(!available(wood)?"Harvested":!hasTool(wood.kind)?"G Craft "+toolName(wood.kind)+" • salvaged head + handle":wood.kind==="stone"?"G Mine rock (+4 stone)":"G Chop tree (+"+yieldFor(store)+" wood)");
   if(water)hints.push(store.water<waterCapacity?"5 Fetch water ("+store.water+"/8)":"Water full (8/8)");
   ui.woodWaterHint=hints.join(" | ");return;
  }
  const j=job;
  ui.woodWaterHint=(j.assembly?"Fitting "+toolName(j.kind)+" head":j.kind==="wood"?"Felling tree":j.kind==="stone"?"Mining stone":"Filling vessel")+" | "+(j.started?Math.min(99,Math.floor(j.t/j.end*100))+"%":"Approaching")+" | X Cancel";
  if(!j.started){
   if((j.wait+=dt)>6){cancel();say("Path blocked - try from closer");return}
   if(flat(root.position,j.goal)>.10||(ui.equip??0)>.01)return;
   j.started=true;
  }
  if(flat(root.position,j.goal)>.52){cancel();say("Moved away from workstation");return}
  j.t+=Math.max(0,dt);
  if(j.t>=j.end){finish(j);return}
  pose(j);workView(j,dt);
 }
 function target(kind){
  const site=stations.filter(s=>s.kind===kind&&available(s)).sort((a,b)=>flat(root.position,a.p)-flat(root.position,b.p))[0];
  return site?[site.p.x,site.p.z]:null;
 }
 return {begin,update,cancel,stations,target};
}