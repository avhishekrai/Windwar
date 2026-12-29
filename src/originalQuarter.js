import * as T from "three";
import {houseGeometry,houseMaterial,surfaceUV} from "./houseMaterials.js";
import {oldTown} from "./district.js";
import {rooms} from "./interiors.js";
import {registerRectWeatherRoof} from "./roofWeather.js";

// Original modular streetscape. All buildings, pavement, balconies, and
// street details are built from simple geometric primitives and existing PBR
// surface maps. No third-party city mesh or texture is loaded.
export function originalQuarter(world,root,colliders){
 const parts=[],structures=[];
 let seed=83521;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const ox=oldTown.x,oy=oldTown.y,oz=oldTown.z;
 const trim=0xc4bba4,iron=0x403d39,glass=0x24383b,grout=0x60615a,wood=0x805335;
 const palette=[0x9f765d,0x797e79,0xb2a18a,0x91685f,0x8d9387,0xb49b7e];
 function piece(kind,color,x,y,z,w,h,d,solid=false,rz=0,ry=0){
  let g=new T.BoxGeometry(w,h,d);
  surfaceUV(g,kind,w,h,d,parts.length,rz<0);
  const col=new T.Color(color);
  if(kind==="plaster")col.multiplyScalar(1.6);
  if(kind==="stone")col.multiplyScalar(1.15);
  const colors=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<colors.length;i+=3)col.toArray(colors,i);
  g.setAttribute("color",new T.BufferAttribute(colors,3));
  if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);
  g.translate(ox+x,oy+y,oz+z);parts.push(g);
  if(solid)colliders.push(g);
  return g;
 }
 const box=(color,x,y,z,w,h,d,solid=false,rz=0,ry=0)=>piece("plain",color,x,y,z,w,h,d,solid,rz,ry);
 const stone=(color,x,y,z,w,h,d,solid=false)=>piece("stone",color,x,y,z,w,h,d,solid);
 const wall=(color,x,y,z,w,h,d,solid=false)=>piece("plaster",color,x,y,z,w,h,d,solid);
 const timber=(color,x,y,z,w,h,d,solid=false,rz=0,ry=0)=>piece("wood",color,x,y,z,w,h,d,solid,rz,ry);
 // Paved inner yards and the two long, connected streets. Keep surfaces
 // exactly at the survey grade; no floating slabs or invisible walls.
 stone(0x7c786b,-12.5,.016,-23.5,143,.058,173);
 const avenue=[[-19,11],[7.5,11],[25,8.5]];
 const cross=[[-87,8],[-46,7],[3.5,9],[52,8]];
 for(const [x,w] of avenue){
  stone(0x45484a,x,.053,-23,w,.035,171);
  for(let z=-103;z<61;z+=4.8){
   if(cross.some(([a,b])=>Math.abs(z-a)<b/2+1.5))continue;
   if(rng()>.12)box(0xc4a96d,x,.075,z,.13,.013,2.2);
   for(let s of [-1,1]){
    stone(0x928c7c,x+s*(w/2+.24),.095,z,.48,.15,4.68);
    for(let k=0;k<3;k++)stone(0x777367,x+s*(w/2+.88),.077,z-1.55+k*1.55,.9,.105,1.45);
   }
  }
 }
 for(const [z,d] of cross){
  stone(0x484b4a,-12.5,.057,z,142,.04,d);
  for(let x=-80;x<56;x+=5)if(!avenue.some(([a,b])=>Math.abs(x-a)<b/2+1.5)&&rng()>.22)box(0xc6bda1,x,.084,z,2,.014,.11);
 }
 // A window has separate recess colour, glazing, stone lintel, timber sash
 // and chipped sill. Choose some boarded-up windows without cloning a facade.
 function windowFace(x,y,z,side,axis,boarded=false){
  const alongX=axis==="z";
  const paint=(kind,c,dx,dy,dz,w,h,d)=>piece(kind,c,x+dx,y+dy,z+dz,w,h,d);
  if(alongX){
   paint("stone",trim,0,0,0,1.53,1.86,.18);
   paint("plain",glass,0,0,side*.105,1.23,1.55,.06);
   for(const u of [-.65,.65])paint("wood",wood,u,0,side*.15,.09,1.68,.09);
   paint("wood",wood,0,0,side*.16,.065,1.52,.07);paint("wood",wood,0,-.08,side*.16,1.24,.075,.08);
   paint("stone",trim,0,-.91,side*.10,1.74,.17,.31);
   if(boarded)for(let j=0;j<3;j++)paint("wood",0x675b47,0,-.53+j*.53,side*.21,1.45,.24,.09);
  }else{
   paint("stone",trim,0,0,0,.18,1.86,1.53);
   paint("plain",glass,side*.105,0,0,.06,1.55,1.23);
   for(const u of [-.65,.65])paint("wood",wood,side*.15,0,u,.09,1.68,.09);
   paint("wood",wood,side*.16,0,0,.07,1.52,.065);paint("wood",wood,side*.16,-.08,0,.08,.075,1.24);
   paint("stone",trim,side*.10,-.91,0,.31,.17,1.74);
   if(boarded)for(let j=0;j<3;j++)paint("wood",0x675b47,side*.21,-.53+j*.53,0,.09,.24,1.45);
  }
 }
 function roof(x,z,w,d,h,flat){
  piece("slate",0xb1b6ae,x,h+.14,z,w+.62,.28,d+.62,true);
  if(flat){
   for(const s of [-1,1]){
    stone(trim,x+s*(w/2-.1),h+.48,z,.24,.56,d);
    stone(trim,x,h+.48,z+s*(d/2-.1),w,.56,.24);
   }
  }else{
   for(const s of [-1,1])piece("slate",0x9a9d91,x,h+.59,z+s*d*.25,w+.68,.16,d*.57,false,s*.22);
   stone(trim,x,h+1.05,z,w+.76,.16,.19);
  }
  // Individual vent and rain-streaked chimney silhouettes.
  stone(0x9c8f7c,x+w*.29,h+.65,z-d*.25,.55,1.1,.66);
  stone(iron,x+w*.29,h+1.23,z-d*.25,.77,.13,.79);
 }
 function register(x,z,w,d,h){
  const object={position:{x:ox+x,y:oy,z:oz+z}};
  registerRectWeatherRoof(world,()=>object,w,d,()=>h);
 }
 // The eleven original gameplay rooms retain their coordinates, IDs, doors,
 // interior walls and loot cases. Build distinct upper levels above them.
 for(const [i,r] of rooms.entries()){
  const fx=r.x-ox,z=r.z-oz,s=r.s,x=fx+s*3.87,w=7.8,d=7.66;
  const floors=i%4===2?1:i%3===0?3:2,base=3.86,h=base+floors*2.85,col=palette[i%palette.length];
  wall(col,x,base+floors*2.85/2,z,w,floors*2.85,d,true);
  for(let floor=0;floor<floors;floor++){
   const y=base+1.43+2.85*floor;
   stone(trim,x,y-1.31,z,w+.24,.16,d+.24);
   for(const zz of [-2.49,0,2.49])windowFace(fx-s*.05,y,z+zz,-s,"x",rng()<.17);
   for(const t of [-1,1])for(const xx of [-2.35,.1,2.35])windowFace(x+xx,y,z+t*(d/2+.04),t,"z",rng()<.15);
   if((i+floor)%3===0){
    const balconyX=fx-s*.52;
    stone(trim,balconyX,y-1.04,z,1.35,.18,3.7);
    box(iron,fx-s*1.14,y-.22,z,.095,.09,3.67);
    for(let j=-4;j<=4;j++)box(iron,fx-s*1.14,y-.66,z+j*.43,.06,.82,.055);
   }
  }
  for(let j of [-1,1])stone(trim,fx+.03*s,base+.18,z+j*3.68,.33,.42,.28);
  roof(x,z,w,d,h,i%3!==1);
  register(x,z,w+.32,d+.25,h);
  structures.push({type:"shop",name:r.name,x:fx,z,w,d,levels:floors+1});
 }
 // Perimeter workshops and compact tenements create alleys, squares, and
 // a different original town silhouette without touching saved shop locations.
 const blocks=[
 [-60,43,16,12,2],[-58,22,14,13,2],[-61,-1,14,15,3],[-60,-25,14,13,2],[-61,-48,15,13,3],[-62,-76,16,15,2],[-60,-99,15,11,1],
 [50,43,13,13,2],[50,19,12,13,3],[50,-8,13,12,2],[48,-34,15,12,2],[49,-65,13,14,3],[48,-95,15,16,2],
 [-35,-66,12,13,2],[-35,-96,14,13,3],[-3,-66,12,14,2],[-3,-96,14,13,2],[19,-66,12,13,2],[20,-96,14,14,3],
 [-70,59,8,7,1]
 ];
 for(const [i,[x,z,w,d,floors]] of blocks.entries()){
  const col=palette[(i+2)%palette.length],h=floors*3.1;
  stone(0x9c9281,x,.19,z,w+.36,.36,d+.36,true);
  wall(col,x,h/2+.32,z,w,h,d,true);
  for(let f=0;f<floors;f++){
   const y=.32+1.68+f*3.1;
   stone(trim,x,y-1.38,z,w+.3,.19,d+.3);
   for(const s of [-1,1]){
    for(let a=-w/2+1.7;a<=w/2-1.5;a+=2.65)windowFace(x+a,y,z+s*(d/2+.045),s,"z",f===0&&rng()<.44);
    for(let a=-d/2+1.6;a<=d/2-1.4;a+=2.65)windowFace(x+s*(w/2+.045),y,z+a,s,"x",f===0&&rng()<.39);
   }
  }
  // Ground-level boarded freight doors and faded signs.
  const side=z<0?1:-1;
  timber(0x675a48,x,1.63,z+side*(d/2+.15),2.05,2.42,.14);
  stone(trim,x,2.95,z+side*(d/2+.19),2.54,.23,.42);
  for(const j of [-1,1])stone(trim,x+j*1.15,1.59,z+side*(d/2+.12),.19,2.58,.33);
  roof(x,z,w,d,h+.32,i%3===0);
  register(x,z,w+.4,d+.4,h+.5);
  structures.push({type:"building",x,z,w,d,levels:floors});
 }
 // Street furniture and litter remain outside walking lanes and shop doors.
 for(const z of [-102,-78,-57,-33,-12,14,42,59]){
  for(const x of [-25.3,13.8]){
   if(rooms.some(r=>Math.hypot(r.x-ox-x,r.z-oz-z)<5.5))continue;
   stone(grout,x,.18,z,.49,.34,.49,true);
   box(iron,x,2.45,z,.11,4.6,.11,true);
   box(iron,x+.35,4.68,z,.78,.09,.12);
   box(0xe2c88b,x+.69,4.55,z,.37,.22,.43);
  }
 }
 for(const [x,z] of [[-43,-14],[-43,48],[15,-43],[-48,-75],[56,-52],[-9,-48],[36,51]]){
  for(let k=0;k<4;k++){
   const xx=x+(rng()-.5)*1.25,zz=z+(rng()-.5)*1.15;
   timber(k%2?0xa58255:0x836847,xx,.24+rng()*.20,zz,.55+rng()*.35,.53+rng()*.25,.53+rng()*.33,true,0,(rng()-.5)*.3);
  }
 }
 for(let i=0;i<150;i++){
  const x=-74+rng()*128,z=-106+rng()*166;
  if(rooms.some(r=>r.box.containsPoint(new T.Vector3(ox+x,oy+.05,oz+z))))continue;
  box(i%2?0x51504a:0x86847a,x,.086,z,.12+rng()*.4,.012,.22+rng()*.65,false,0,rng()*Math.PI);
 }
 const mesh=new T.Mesh(houseGeometry(parts),houseMaterial());mesh.name="Original Old Quarter • PBR architecture";
 mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 root.userData.originalQuarter=true;root.userData.structures=structures;
 // The merged render mesh owns copies. Keep only the collision geometries.
 const keep=new Set(colliders);for(const g of parts)if(!keep.has(g))g.dispose();
 return {mesh,structures};
}
