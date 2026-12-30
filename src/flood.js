import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {random} from "./land.js";
import {strand} from "./kirat.js";
import {houseMaterial} from "./houseMaterials.js";
import {palmInHand,solveOarGrip} from "./rowingGrip.js";
import {satchelPose} from "./satchelPose.js";
const V=T.Vector3,ease=T.MathUtils.smoothstep;
function part(parent,g,color,x,y,z){
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.76}));
 parent.add(m);m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);return m;
}
export function satchel(){
 const group=new T.Group();
 const box=(c,x,y,z,w,h,d,r=.009)=>part(group,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z);
 box(0x482819,0,.176,0,.46,.34,.19,.05);
 box(0x804421,0,.265,.016,.47,.18,.21,.025);
 for(const s of [-1,1]){
  box(0x311c12,s*.147,.19,.123,.04,.285,.018);
  box(0xc59852,s*.147,.173,.137,.052,.05,.012);
  box(0x392416,s*.147,.173,.145,.031,.028,.006);
 }
 const line=(pts,c,r)=>part(group,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),32,r,7,false),c,0,0,0);
 line([[-.15,.33,0],[-.09,.436,0],[.09,.436,0],[.15,.33,0]],0x432519,.017);
 for(let i=0;i<4;i++)line([[.12,.375+i*.009,-.02],[.13,.389+i*.009,.022],[.145,.392+i*.009,-.019]],0x2b9fea,.007);
 line([[.13,.4,0],[.21,.32,.15],[.25,.16,.157],[.223,.084,.14]],0x288cdd,.009);
 const g=new T.BufferGeometry(),indices=[];
 g.setAttribute("position",new T.BufferAttribute(new Float32Array(66*3),3));
 for(let i=0;i<64;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
 g.setIndex(indices);
 const strap=group.userData.strap=part(group,g,0x593421,0,0,0);
 strap.userData.path=new T.CatmullRomCurve3();
 strap.material.side=T.DoubleSide;strap.visible=false;
 group.traverse(m=>{if(m.isMesh){m.material.roughness=.53;m.material.color.multiplyScalar(.91);}});
 const paper=box(0xdabc84,-.103,.362,.043,.193,.084,.018);
 paper.rotation.z=.12;
 for(let i=0;i<5;i++)box(0x6a4b30,-.16+i*.025,.363+i*.008,.055,.029,.004,.003).rotation.z=.35;
 return group;
}

// An irregular dried high-water mark on the actual outside plaster. UV
// alpha carries the finer sediment and downward streaks; never block doors.
export function floodHouseStains(doors){
 const w=128,h=64,rgba=new Uint8Array(w*h*4),rand=random(8031);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/(h-1),edge=.66+.105*Math.sin(u*31)+.052*Math.sin(u*81)+.028*Math.sin(u*149);
  const sediment=Math.max(0,Math.min(1,(edge-v)*10)),streak=.65+.23*Math.sin(u*91)+.10*Math.sin(u*201);
  const noise=rand(),a=sediment*(.29+.20*streak+.11*noise)*(1-ease(v,.58,.95));
  const k=(y*w+x)*4,shade=104+19*noise+13*streak;
  rgba.set([shade,shade*.72,shade*.44,Math.round(a*255)],k);
 }
 const tex=new T.DataTexture(rgba,w,h);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,roughness:.88,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const decals=[];
 for(const d of doors){
  if(!d.house||!(d.z>-45&&d.x>-25&&d.x<30||d.z<-97&&d.z>-115&&Math.abs(d.x)<20))continue;
  const root=new T.Group();root.name="Flood mud watermark and silt";d.house.add(root);decals.push(root);
  const face=(x,z,width,yaw)=>{
   const geo=new T.PlaneGeometry(width,.86);const uv=geo.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*Math.max(1,width/1.8));
   const m=new T.Mesh(geo,mat);m.position.set(x,.72,z);m.rotation.y=yaw;m.receiveShadow=true;root.add(m);
  };
  face(-3.95,1.742,3.24,0);face(-1.53,1.742,1.25,0);face(1.53,1.742,1.25,0);
  face(-5.67,0,3.1,-Math.PI/2);face(2.28,0,3.1,Math.PI/2);
  face(-4.78,-1.744,1.45,Math.PI);face(-.1,-1.744,4.42,Math.PI);
 }
 return decals;
}

// Scour marks follow the terrain instead of raising the lake over the entire village.
let edgeMap;
function floodEdgeMap(){
 if(edgeMap)return edgeMap;
 const n=64,rgba=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/(n-1)*2-1,v=y/(n-1)*2-1,r=Math.hypot(u,v),a=Math.atan2(v,u),edge=.93+.055*Math.sin(a*7)+.04*Math.cos(a*13),k=Math.round((1-ease(r,edge-.21,edge))*255);
  rgba.set([k,k,k,255],(y*n+x)*4);
 }
 edgeMap=new T.DataTexture(rgba,n,n);edgeMap.minFilter=edgeMap.magFilter=T.LinearFilter;edgeMap.needsUpdate=true;return edgeMap;
}
export function aftermath(world,doors=[]){
 const group=new T.Group(),rand=random(4782),debris=[],silt=[],wet=[];
 group.name="Flood line • Udhauli to Alder Lake";world.scene.add(group);
 const ground=(x,z)=>world.heightAt(x,z);
 world.floodAftermath=group;
 function tint(g,c,list){
  const col=new T.Color(c).multiplyScalar(list===debris?2.55:1),n=g.attributes.position.count,a=new Float32Array(n*3);
  for(let i=0;i<n;i++)col.toArray(a,i*3);
  g.setAttribute("color",new T.BufferAttribute(a,3));list.push(g);
 }
 function board(x,z,h,w,d,l,yaw,lean,c){
  const g=new T.BoxGeometry(w,d,l,1,1,4);
  const pos=g.attributes.position;
  // Split, uneven ends and grain-following cracks disguise perfect boxes.
  for(let i=0;i<pos.count;i++){
   const u=pos.getX(i),v=pos.getY(i),a=pos.getZ(i),edge=Math.abs(a)>l*.48;
   if(edge)pos.setZ(i,a-Math.sign(a)*Math.min(l*.12,.15)*(.35+.65*Math.sin(u*53+v*19)**2));
   pos.setY(i,v+Math.min(d*.19,.034)*Math.sin(a*16+u*23));
  }
  g.computeVertexNormals();
  if(z< -90||z> -8){
   const slope=Math.atan((ground(x,z+.24)-ground(x,z-.24))/.48);
   if(Math.abs(slope)>.23&&w>.42)return;
   g.rotateZ(lean).rotateY(yaw).rotateX(-slope).translate(x,ground(x,z)+h,z);
   tint(g,c,debris);return;
  }
  g.rotateZ(lean).rotateY(yaw).translate(x,ground(x,z)+h,z);
  tint(g,c,debris);
 }
 function pool(x,z,w,d,list){
  const g=new T.CircleGeometry(1,48);g.rotateX(-Math.PI/2);
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
   const k=.84+.21*rand()+.08*Math.sin(i*1.8);
   const u=x+w*k*a.getX(i),v=z+d*k*a.getZ(i);
   a.setXYZ(i,u,ground(u,v)+(list===wet?.039:.021),v);
  }
  g.computeVertexNormals();tint(g,list===wet?0x886e51:0x563c27,list);
 }
 for(const [x,z] of [[2,-6],[4,-11],[1,-15],[7,-16],[6,-20],[12,-19],[15,-14],[-4,-19],[-5,-24],[3,-27],[1,-32],[-3,-101],[-1,-115],[3,-116],[-6,-116]]){
  if(ground(x,z)<.12)continue;
  pool(x,z,z< -90?1.2:2.6,z< -90?.58:1.65,silt);
  if(z> -90&&z< -8)pool(x,z,1.85,1.1,wet);
  for(let i=0;i<12;i++){
   const a=x+rand()*4-2,b=z+rand()*2-1;
   board(a,b,.071,.04+rand()*.1,.05,.12+rand()**3*1.4,rand()*1.7-.7,rand()*.32,i%2?0x553422:0x926445);
  }
 }
 for(const [x,z] of [[-2,-7],[10,-11],[2,-18],[15,-22],[-4,-30],[-1,-26]]){
  for(let i=0;i<4;i++){
   const angle=[.13,.56,1.38,-.29][i];
   board(x+i*.84,z,.52*Math.cos(angle),.112,1.12,.115,0,angle,0x493328);
  }
  board(x+.62,z,.56,1.92,.11,.07,.03,-.31,0x825237);
  board(x+1.8,z+.48,.11,1.84,.12,.09,.42,.04,0x59361e);
 }
 for(const [x,z] of [[-3,-15],[6,-13],[12,-17],[1,-22],[4,-30]]){
  for(const s of [-1,1])board(x+s*.35,z,.25,.075,.52,.56,0,.1,0x6b4125);
  for(let i=0;i<4;i++)board(x,z+.07,.072+i*.124,.79,.105,.068,.02,.07,0x8a6039);
 }
 // Scoured mud, snapped driftwood and sticks trapped at the receding
 // shoreline. Keep the walking line and the satchel approach unobstructed.
 for(const [x,z] of [[1,-42],[-2,-49],[3,-58],[1,-66],[-4,-73],[2,-84],[-3,-93],[3,-103],[1,-111],[-4,-116],[1,-117.5]]){
  if(ground(x,z)<.17)continue;
  pool(x,z,1.25,.62,silt);
  for(let i=0;i<4;i++){
   const a=x+(rand()-.5)*1.7,b=z+(rand()-.5)*.65;
   if(ground(a,b)>.12)board(a,b,.09,.065,.075,.44+rand()*.75,rand()*Math.PI,.13*(rand()-.5),i%2?0x664e39:0x8e765b);
  }
 }
 for(const [x,z] of [[-4,-115.6],[1.5,-117.05],[-4.5,-116.8],[3.4,-116.1]]){
  if(ground(x,z)>.2)board(x,z,.16,.19,.26,1.65,.4+rand(),.08,0x594435);
 }
 for(const [list,opacity,roughness] of [[debris,1,.87],[silt,.76,.88],[wet,.72,.11]]){
  const wood=houseMaterial()[0];
  const surface=list===debris?{map:wood.map,normalMap:wood.normalMap,normalScale:new T.Vector2(.58,.58),roughnessMap:wood.roughnessMap,aoMap:wood.aoMap,aoMapIntensity:.6}:{alphaMap:floodEdgeMap()};
  const mesh=new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({...surface,vertexColors:true,roughness,transparent:opacity<1,opacity,depthWrite:opacity===1}));
  mesh.receiveShadow=true;mesh.renderOrder=list===wet?2:1;group.add(mesh);list.forEach(g=>g.dispose());
 }
 for(const side of [-1,1]){
  for(let i=0;i<9;i++){
   const x=strand[0]+side*(1.07+rand()*2.5),z=strand[1]+rand()*.73;
   const stick=part(group,new T.CylinderGeometry(.014,.034,.4+rand()*.62,7),0x67452b,x,ground(x,z)+.025,z);
   stick.rotation.z=1.57;stick.rotation.y=side*rand()*.22;
  }
 }
 const stains=floodHouseStains(doors);group.userData.stains=stains;world.floodStains=stains;
 return group;
}

// Refit the ribbon to the live shoulder line, including crouch and walking sway.
function carryBag(bag,b,root,handoff){
 const point=key=>b[key].getWorldPosition(new V());
 const hip=point("pelvis"),neck=point("neck_01");
 const up=neck.clone().sub(hip).normalize();
 const side=point("upperarm_l").sub(point("upperarm_r")).projectOnPlane(up).normalize();
 const forward=side.clone().cross(up).normalize();
 const r=new V(1,0,0).applyQuaternion(root.quaternion);
 const front=new V(0,0,1).applyQuaternion(root.quaternion);
 const x=r.clone().lerp(side,.45).normalize(),z=x.clone().cross(up).normalize();
 const at=(origin,s,h,f)=>origin.clone().addScaledVector(side,s).addScaledVector(up,h).addScaledVector(forward,f);
 bag.position.copy(hip).addScaledVector(x,.202).addScaledVector(z,-.213).addScaledVector(up,-.267);
 const outward=x.clone().multiplyScalar(.63).addScaledVector(z,-.78).normalize();
 bag.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(up.clone().cross(outward).normalize(),up,outward));
 if(handoff){
  bag.position.lerp(root.position.clone().addScaledVector(front,.4).add(new V(0,.92,0)),handoff);
  bag.quaternion.slerp(root.quaternion,handoff);
 }
 const strap=bag.userData.strap;
 strap.visible=handoff<.97;
 if(!strap.visible)return;
 const path=strap.userData.path;
 const a=new V(-.21,.27,0),end=new V(.21,.27,0);
 const anchors=[at(hip,.225,.07,.068),at(hip,.129,.23,.206),at(neck,-.04,-.148,.194),
  at(neck,-.13,-.016,.111),at(neck,-.135,.009,-.018),at(neck,-.135,-.024,-.121),
  at(neck,-.075,-.175,-.188),at(hip,.022,.176,-.194)];
 path.points=[a,...anchors.map((v,i)=>bag.worldToLocal(v).lerp(a.clone().lerp(end,(i+1)/9).add(new V(0,.21,0)),handoff)),end];
 const g=strap.geometry,pos=g.attributes.position;
 for(let i=0;i<=32;i++){
  const t=i/32,p=path.getPoint(t),tan=path.getTangent(t);
  const width=new V(1,0,0).applyQuaternion(bag.quaternion).lerp(side,.88).applyQuaternion(bag.quaternion.clone().invert()).projectOnPlane(tan).normalize().multiplyScalar(.018);
  for(let j=0;j<2;j++){
   const v=p.clone().addScaledVector(width,j?1:-1);
   pos.setXYZ(2*i+j,v.x,v.y,v.z);
  }
 }
 pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
}

// Only commit the quest after the satchel is in Kiran's hands.
export function recoveryScene(world,hero,ui,camera,bag){
 const p=hero.root.position,b=hero.boneByName;
 let job=null,restore=null;
 const saved=ui.restorePose;
 ui.restorePose=()=>{restore?.();restore=null;saved?.()};
 const reset=()=>{bag.userData.strap.visible=false;bag.position.set(strand[0],world.heightAt(...strand),strand[1]);bag.rotation.set(-.22,-.42,.08)};
 function cancel(){
  if(!job)return;
  if(ui.chore===job)ui.chore=null;
  restore?.();restore=null;job=null;ui.satchelHint="";reset();
 }
 function begin(){
  if(ui.chore||ui.recovery||ui.boat.aboard||ui.handsBusy||ui.aim)return;
  reset();
  const goal=new V(strand[0],0,strand[1]+.51);
  goal.y=world.heightAt(goal.x,goal.z);
  if(goal.y<.12||world.blocked?.(goal.x,goal.y+.1,goal.z,.25,1.45)){ui.satchelHint="Approach the satchel from the dry bank";return;}
  ui.lowerBow?.();ui.cancelVillageWork?.();
  job=ui.chore={goal,yaw:Math.PI,started:false,t:0,end:6.6,crouch:false,satchel:true,wait:0};
 }
 function update(dt,step){
  if(!job){
   ui.satchelHint="";
   if(step==="bag")reset();
   if(step==="aama"||ui.cinematicActorName==="Aama"){
    // Shoulder strap keeps the recovered bag visible on the walk home.
    const a=hero.root.rotation.y;
    bag.visible=true;
    const handoff=ui.cinematicActorName==="Aama"?ease(ui.chapterTime||0,9,13):0;
    carryBag(bag,b,hero.root,handoff);
    if(handoff>0){
     const arms=["upperarm_r","lowerarm_r","hand_r","upperarm_l","lowerarm_l","hand_l"].map(k=>b[k]);
     const rest=arms.map(o=>o.quaternion.clone());
     restore=()=>arms.forEach((o,i)=>o.quaternion.copy(rest[i]));
     for(const side of ["l","r"]){
      const target=bag.localToWorld(new V(side==="r"?-.09:.19,side==="r"?.422:.08,0));
      solveOarGrip(b,side,target,new V(Math.cos(a),0,-Math.sin(a)),hero.root);
     }
     arms.forEach((o,i)=>o.quaternion.slerp(rest[i],1-handoff));
    }
   }
   return;
  }
  if(ui.chore!==job||ui.cinematic||ui.boat.aboard||step!=="bag"){cancel();return}
  if(!job.started){
   ui.satchelHint="Approaching the waterline  ·  X Cancel";
   if((job.wait+=dt)>5){cancel();ui.satchelHint="Approach the bag from the village side";return}
   if(Math.hypot(p.x-job.goal.x,p.z-job.goal.z)>.045)return;
   job.started=true;
  }
  const t=job.t+=dt,lift=ease(t,1.65,3.64),weight=ease(t,.3,1.52)*(1-ease(t,5.6,6.6));
  const restoreLegs=satchelPose(hero,world,job,t);
  const bones=["spine_03","neck_01","upperarm_r","lowerarm_r","hand_r","upperarm_l","lowerarm_l","hand_l"].map(k=>b[k]);
  const initial=bones.map(o=>o.quaternion.clone());
  restore=()=>{bones.forEach((o,i)=>o.quaternion.copy(initial[i]));restoreLegs();hero.setVisualGrip?.("r",0);hero.setVisualGrip?.("l",0)};
  for(const [i,angle] of [[0,.14*(1-lift)],[1,.12]]){
   const axis=new V(-1,0,0).applyQuaternion(bones[i].parent.getWorldQuaternion(new T.Quaternion()).invert());
   bones[i].quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,angle*weight));
  }
  reset();
  const grip=bag.localToWorld(new V(0,.43,0)).lerp(p.clone().add(new V(.04,1.32,-.38)),lift);
  solveOarGrip(b,"r",grip,new V(1,0,0),hero.root);
  solveOarGrip(b,"l",grip.clone().add(new V(.19,-.27,.03)),new V(0,0,1),hero.root);
  bones.slice(2).forEach((o,i)=>o.quaternion.slerp(initial[i+2],1-weight));
  hero.setVisualGrip?.("r",weight);hero.setVisualGrip?.("l",.57*weight);
  if(t>1.56){
   bag.rotation.set(-.22*(1-lift),-.42*(1-lift)+Math.PI*lift,.05*Math.sin(t*4));
   const palm=b.hand_r.localToWorld(palmInHand("r"));
   bag.position.lerp(palm.sub(new V(0,.43,0).applyQuaternion(bag.quaternion)),ease(t,1.56,1.9));
  }
  const blend=ease(t,0,.84)*(1-ease(t,5.65,6.6));
  const view=p.clone().add(new V(2.06-lift*1.44,1.27+lift*.29,-1.22));
  camera.position.lerp(view,blend);
  const start=camera.quaternion.clone();
  camera.lookAt(bag.position.clone().add(new V(0,.47,.08)));
  camera.quaternion.slerp(start,1-blend);camera.updateMatrixWorld();
  ui.satchelHint=t<2.45?"Recovering the satchel  ·  X Cancel":t<4.55?"Kiran   •   Baje’s blue thread…":"Kiran   •   He marked the spring above Whiteveil.";
  if(t>=job.end){cancel();return true}
 }
 return {begin,cancel,update};
}
