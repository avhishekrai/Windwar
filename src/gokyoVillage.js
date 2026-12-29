// An original, low-draw-call interpretation of Gokyo's high-alpine teahouses.
// Stone, slate and timber reuse Windward's existing PBR materials. No pickups.
import * as T from "three";
import { houseGeometry, houseMaterial, surfaceUV } from "./houseMaterials.js";
import {registerRectWeatherRoof} from "./roofWeather.js";
import { trekWaypoints, viewpointSite } from "./gokyoRoute.js";

const lodges = [
  {x:1027,z:-175,w:22,d:12,h:5.1,roof:"#47798c",name:"GOKYO LAKE LODGE",floors:2},
  {x:1067,z:-176,w:19,d:12,h:4.8,roof:"#587c9d",name:"CHO OYU TEAHOUSE",floors:2},
  {x:1027,z:-135,w:21,d:11,h:4.6,roof:"#4a718a",name:"THIRD LAKE GUEST HOUSE",floors:2},
  {x:1067,z:-135,w:18,d:11,h:3.5,roof:"#5e6570",name:"HIMALAYAN REST HOUSE",floors:1},
];
export const gokyoLodges = lodges;
const blue = "#245772", snow = "#ccdedf", timber = "#534b38";
const tcol = new T.Color();
const seedRand = (k)=>{let v=(Math.sin(k*91.724+17.3)*43758.5453);return v-Math.floor(v)};
function colored(g, color) {
  tcol.set(color);
  const c = new Float32Array(g.attributes.position.count*3);
  for (let i=0;i<c.length;i+=3) { c[i]=tcol.r;c[i+1]=tcol.g;c[i+2]=tcol.b; }
  g.setAttribute("color",new T.BufferAttribute(c,3));return g;
}
function piece(parts,g,kind,color,w,h,d,seed=0) {
  surfaceUV(g,kind,w,h,d,seed);colored(g,color);parts.push(g);return g;
}
function box(parts,x,y,z,w,h,d,kind,color,rx=0,ry=0,rz=0,seed=0) {
  const g=piece(parts,new T.BoxGeometry(w,h,d),kind,color,w,h,d,seed);
  if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
  g.translate(x,y,z);return g;
}
function pole(parts,a,b,r,kind,color) {
  const length=a.distanceTo(b),g=new T.CylinderGeometry(r,r,length,6,1);
  piece(parts,g,kind,color,r*2,length,r*2);
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
  g.applyQuaternion(q);const mid=a.clone().lerp(b,.5);g.translate(mid.x,mid.y,mid.z);
}
function gable(parts,x,y,z,d,h,side) {
  const p=[0,0,-d/2, 0,h,0, 0,0,d/2];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new T.Float32BufferAttribute([0,0,.5,1,1,0],2));
  g.setIndex(side>0?[0,1,2]:[2,1,0]);g.computeVertexNormals();
  piece(parts,g,"stone","#979e9b",d,h,.2,7);g.translate(x,y,z);
}
function windowUnit(p,x,y,z,side,width=1.1){
  const edge=z+side*.065, front=z+side*.115;
  box(p,x,y,edge,width+0.22,1.30,.15,"plain","#d9e3df");
  box(p,x,y,front,width,1.09,.16,"plain",blue);
  box(p,x,y,front+side*.065,width-.17,.91,.05,"plain","#233b49");
  // Reflected sky in glazing, split sash and deep blue frames.
  box(p,x-.18,y+.27,front+side*.094,.27,.20,.016,"plain","#658a9d");
  box(p,x,y,front+side*.105,.055,.97,.05,"plain","#adc4c6");
  box(p,x,y+.02,front+side*.105,width-.12,.065,.05,"plain","#adc4c6");
  box(p,x,y-.65,front+side*.065,width+.32,.14,.35,"stone","#aab2ae");
  box(p,x,y+.66,front+side*.03,width+.32,.16,.27,"stone","#bac4bf");
}
function lodge(p,s,y,boxes) {
  const {x,z,w,d,h,roof,floors}=s, front=z+(z<-155?d/2:-d/2),side=z<-155?1:-1;
  box(p,x,y+.18,z,w+.45,.41,d+.45,"stone","#8e918b",0,0,0,11);
  box(p,x,y+h/2,z,w,h,d,"stone","#b3b8b1",0,0,0,8);
  // Visible projecting masonry bands and corner quoins.
  for(let c=0;c<7;c++) {
    const yy=y+.55+c*.56;if(yy>y+h-.16)break;
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const tone=c%2?"#929b99":"#b8bdb6";
      box(p,x+sx*(w/2-.11),yy,z+sz*(d/2-.11),.55,.42,.55,"stone",tone,0,0,0,c);
    }
  }
  box(p,x,y+h-.15,z,w+.24,.3,d+.28,"wood",timber);
  const run=d/2+.52,rise=1.65,slope=Math.atan2(rise,run),len=Math.hypot(run,rise);
  for(const sgn of [-1,1]){
    const zz=z+sgn*run*.5, yy=y+h+rise*.5+.04;
    box(p,x,yy,zz,w+1,.18,len,"slate",roof,sgn*slope,0,0,2);
    // Blue/grey corrugated steel seam ridges follow the actual roof slope.
    for(let k=-Math.floor(w/.72/2);k<=Math.floor(w/.72/2);k++) {
      box(p,x+k*.72,yy+.115,zz,.07,.068,len,"plain",roof,sgn*slope);
    }
    box(p,x,y+h+.015,z+sgn*run,w+1.12,.21,.17,"plain",roof);
    box(p,x,y+h-.06,z+sgn*(d/2+.03),w+.1,.19,.22,"wood",timber);
  }
  box(p,x,y+h+rise+.13,z,w+1.05,.16,.36,"plain",roof);
  for(const sgn of [-1,1])gable(p,x+sgn*w/2,y+h,z,d,rise,sgn);
  // Chimney with dark flue cap, no fake smoke during cold/no-fire gameplay.
  box(p,x-w*.27,y+h+1.50,z-.55,.67,1.8,.69,"stone","#aaaa9e");
  box(p,x-w*.27,y+h+2.40,z-.55,.88,.12,.91,"stone","#696d6f");
  box(p,x-w*.27,y+h+2.49,z-.55,.40,.1,.42,"plain","#353b40");
  for(const sgn of [-1,1]){
    const zz=z+sgn*d/2;
    for(const k of [-2,-1,1,2])windowUnit(p,x+k*w*.17,y+1.38,zz,sgn,w>20?1.35:1.16);
    if(floors===2)for(const k of [-2,-1,0,1,2])windowUnit(p,x+k*w*.17,y+3.60,zz,sgn,1.2);
  }
  box(p,x,y+1.16,front+side*.1,1.55,2.32,.31,"plain",blue);
  box(p,x,y+1.15,front+side*.28,1.13,2.14,.16,"wood","#5d766e");
  box(p,x+.39,y+1.06,front+side*.40,.08,.12,.08,"plain","#b7ab7b");
  box(p,x,y+.13,front+side*.45,2.23,.27,.92,"stone","#a8aca8");
  box(p,x,y-.01,front+side*.94,2.65,.18,.80,"stone","#a8aca8");
  box(p,x,y+2.67,front+side*.46,2.35,.13,1.32,"plain",roof,-side*.12);
  boxes.push([x-w/2,y-.25,z-d/2,x+w/2,y+h+rise+.22,z+d/2]);
  return {x,y:y+3.03,z:front+side*.20,side,text:s.name,w:Math.min(5.8,w*.34)};
}
function sign(g,info) {
  const {x,y,z,side,text,w=3.8}=info;
  let material=new T.MeshStandardMaterial({color:"#142e4a",roughness:.85});
  if(typeof document!=="undefined"){
    const c=document.createElement("canvas");c.width=512;c.height=90;
    const ctx=c.getContext("2d");
    if(ctx){
      ctx.fillStyle="#16364c";ctx.fillRect(0,0,512,90);ctx.strokeStyle="#cddcc8";ctx.lineWidth=5;ctx.strokeRect(7,7,498,76);
      ctx.font="bold 25px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#f4f3df";
      ctx.fillText(text,256,46,469);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
      material=new T.MeshStandardMaterial({map:tex,roughness:.9});
    }
  }
  const m=new T.Mesh(new T.PlaneGeometry(w,w*90/512),material);m.position.set(x,y,z);
  m.rotation.y=info.rotation??(side<0?Math.PI:0);m.name=text;g.add(m);
}
function stonePath(p,x0,z0,x1,z1,y,width=4) {
  const dx=x1-x0,dz=z1-z0,dist=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);
  const N=Math.ceil(dist/1.45);
  for(let i=0;i<N;i++)for(let j=0;j<Math.ceil(width/.94);j++){
    const k=i*11+j, f=(i+.5)/N;
    const offset=(j-(Math.ceil(width/.94)-1)*.5)*.92;
    const x=x0+dx*f+Math.cos(angle)*offset, z=z0+dz*f-Math.sin(angle)*offset;
    const tone=["#8c9088","#adb1a4","#a3a59a","#9ca49a"][k%4];
    box(p,x,y+.051,z,.84+seedRand(k)*.04,.09,dist/N*.93,"stone",tone,.003,angle+(seedRand(k+3)-.5)*.045);
  }
}
function wall(p,x,z,len,y,byZ,boxes) {
  for(let i=0;i<Math.ceil(len/.93);i++){
    const k=i-(Math.ceil(len/.93)-1)*.5;
    for(let j=0;j<2;j++)box(p,x+(byZ?0:k*.93)+(byZ?0:(j%2)*.07),y+.2+j*.35,z+(byZ?k*.93:0),byZ?.52:.88,.34+seedRand(i+j)*.06,byZ?.88:.52,"stone",["#909890","#9da59f","#7f8989"][(i+j)%3],0,(seedRand(i)-.5)*.12,0,i+j);
  }
  boxes.push([x-(byZ?.28:len*.5),y,z-(byZ?len*.5:.28),x+(byZ?.28:len*.5),y+.75,z+(byZ?len*.5:.28)]);
}
function flags(p,x,z,len,y) {
  const ax=x-len/2,bx=x+len/2;
  for(const xp of [ax,bx])box(p,xp,y+1.8,z,.13,3.6,.13,"wood",timber);
  const h=u=>y+3.42-.48*Math.sin(Math.PI*u);
  const N=18,colors=["#416aa7","#e4e2ca","#c74d44","#57916d","#d0ab4b"];
  for(let i=0;i<N;i++) {
    const a=i/N,b=(i+1)/N,u=(i+.5)/N;
    pole(p,new T.Vector3(ax+len*a,h(a),z),new T.Vector3(ax+len*b,h(b),z),.013,"plain","#a6a68e");
    box(p,ax+len*u,h(u)-.19,z+.07,len/N*.81,.46,.022,"plain",colors[i%5],.23*Math.sin(i*.51),0,.03*Math.cos(i));
  }
}
function batch(group,parts,name) {
  const m=new T.Mesh(houseGeometry(parts),houseMaterial());m.name=name;
  m.castShadow=m.receiveShadow=true;group.add(m);
  return m;
}
// Compact, non-interactive expedition camp. No harvestable stones, trees or supplies.
function tent(p,x,y,z,color,id,ground,boxes) {
  const radius=1.24,h=1.47,depth=1.50;
  const corners=[-1.29,1.29].flatMap(dx=>[-1.55,1.55].map(dz=>ground(x+dx,z+dz)));
  y=Math.max(y,Math.max(...corners)-.22);
  const bottom=Math.min(y-.28,Math.min(...corners)-.14),top=y+.27;
  box(p,x,(top+bottom)*.5,z,2.58,top-bottom,3.10,"stone","#979c9e",0,0,0,id);
  let dome=new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2);
  piece(p,dome,"plain",color,2*radius,h,depth*2);
  dome.scale(radius,h,depth);dome.translate(x,y+.28,z);
  // Entrance panel, dark fabric doorway and contrasting seam tapes.
  const door=new T.SphereGeometry(1,12,6,0,Math.PI*2,0,Math.PI/2);
  piece(p,door,"plain","#424f5b",1.9,1.19,1.1);
  door.scale(.98,1.06,.78);door.translate(x,y+.27,z+.82);
  for(const rot of [0,Math.PI/2]){
    let last;
    for(let i=0;i<=12;i++){
      const a=Math.PI*i/12;
      const v=new T.Vector3(x+Math.cos(a)*radius*1.007*Math.cos(rot),y+.28+Math.sin(a)*h*1.006,z+Math.cos(a)*depth*1.007*Math.sin(rot));
      if(last)pole(p,last,v,.017,"plain","#abb4b5");
      last=v;
    }
  }
  for(const side of [-1,1]){
    const a=new T.Vector3(x+side*.80,y+.82,z+.34),gx=x+side*1.78,gz=z+.61;
    const b=new T.Vector3(gx,ground(gx,gz)+.12,gz);
    pole(p,a,b,.012,"plain","#a5abb1");
  }
  boxes.push([x-radius,bottom,z-depth,x+radius,y+h+.30,z+depth+0.15]);
}
function expeditionCamp(world,q,groups,boxes) {
  const g=new T.Group();g.name="Everest Base Camp expedition tents";world.scene.add(g);
  const p=[];
  const cx=395,cz=-1210;
  for(const [i,spot] of [[390,-1204],[394,-1203],[398,-1204],[402,-1206]].entries()){
    const [x,z]=spot, y=world.heightAt(x,z);
    tent(p,x,y,z,["#e3a234","#a94c35","#dba836","#4378aa"][i],i,world.heightAt.bind(world),boxes);
  }
  // Station marker faces the final approach rather than blocking it.
  const sx=395,sz=-1205,sy=world.heightAt(sx,sz);
  box(p,sx,sy+.74,sz,.16,1.48,.16,"wood",timber);
  sign(g,{x:sx,y:sy+1.76,z:sz+.08,text:"EVEREST BASE CAMP  |  5,364 m",w:4,side:1,rotation:Math.PI/2});
  const mx=411,mz=-1214,my=world.heightAt(mx,mz);box(p,mx,my+.85,mz,.14,1.7,.14,"wood",timber);sign(g,{x:mx,y:my+1.8,z:mz-.03,text:"SUMMIT ROUTE  |  8  |  FOLLOW ORANGE MARKERS",w:4.2,side:1,rotation:Math.PI/2});
  batch(g,p,"Expedition dome tents and rock platforms");
  groups.push({group:g,x:cx,z:cz,r:[250,350,470,580][q]??470});
}
function trailSign(world,groups,q,waypoint,index){
  const [name,x,z,alt]=waypoint;
  const [prev,next]=[trekWaypoints[index-1],trekWaypoints[index+1]];
  const dx=next[1]-prev[1],dz=next[2]-prev[2],length=Math.hypot(dx,dz);
  const sx=x-dz/length*5.5,sz=z+dx/length*5.5,sy=world.heightAt(sx,sz);
  const p=[],g=new T.Group();g.name=name+" trail marker";world.scene.add(g);
  box(p,sx,sy+.60,sz,.16,1.24,.16,"wood",timber);
  box(p,sx,sy+1.48,sz,3.05,.55,.13,"wood",timber,0,Math.atan2(dx,dz)+Math.PI);
  sign(g,{x:sx-dx/length*.072,y:sy+1.48,z:sz-dz/length*.072,text:name.toUpperCase()+"  |  "+alt.toLocaleString("en-IN")+" m",w:3,side:1,rotation:Math.atan2(dx,dz)+Math.PI});
  if(index===1||index===5){
    // Rest bench entirely beside the route.
    const fx=sx-dz/length*2, fz=sz+dx/length*2, fy=world.heightAt(fx,fz);
    box(p,fx,fy+.43,fz,2.2,.18,.65,"wood","#938471");
    for(const j of [-1,1])box(p,fx+j*.75,fy+.15,fz,.35,.38,.49,"stone","#999c98");
  }
  batch(g,p,name+" original wood/stone rest marker");
  groups.push({group:g,x,z,r:[140,190,240,300][q]??240});
}
export function gokyoVillage(world,q=2) {
  const boxes=[],groups=[];
  const village=new T.Group();village.name="Gokyo lakeside village";world.scene.add(village);
  const parts=[],labels=[];
  // The terrain author guarantees the level y=12 graded terrace.
  const y=12;
  for(const s of lodges){labels.push(lodge(parts,s,y,boxes));const origin={position:{x:s.x,z:s.z,y}};registerRectWeatherRoof(world,()=>origin,s.w+1.12,s.d+1.06,(x,z)=>s.h+1.78-1.65*Math.abs(z)/(s.d/2+.52));}
  stonePath(parts,1012,-155,1077,-155,y,4.1);
  stonePath(parts,1049,-188,1049,-157.3,y,3.6);
  stonePath(parts,1049,-152.7,1049,-122,y,3.6);
  for(const s of lodges){
    const z=s.z+(s.z<-155?s.d/2+1:-s.d/2-1);
    stonePath(parts,s.x,z,s.x,s.z<-155?-157:-153,y,2.3);
  }
  for(const z of [-183,-128]){
    wall(parts,1015,z,9,y,true,boxes);
    wall(parts,1078,z,9,y,true,boxes);
  }
  flags(parts,1052,-165,15,y);
  flags(parts,1033,-145,14,y);
  // Simple marked viewing terrace in sight of the turquoise lake.
  wall(parts,1012,-148,7,y,true,boxes);
  wall(parts,1012,-162,7,y,true,boxes);
  box(parts,1014,y+.79,-148,.14,1.58,.14,"wood",timber);
  labels.push({x:1014,y:y+1.74,z:-147.91,side:1,text:"GOKYO LAKE  |  4,790 m",w:3.1});
  box(parts,1056,y+.85,-187,.13,1.7,.13,"wood",timber);
  labels.push({x:1056,y:y+1.83,z:-186.91,side:1,text:"CHO LA  /  EVEREST BASE CAMP",w:4});
  const m=batch(village,parts,"PBR stone teahouses, corrugated roofs and graded paths");
  for(const s of labels)sign(village,s);
  groups.push({group:village,x:1044,z:-155,r:[410,520,680,850][q]??650});
  expeditionCamp(world,q,groups,boxes);
  trekWaypoints.slice(1,-1).forEach((waypoint,i)=>trailSign(world,groups,q,waypoint,i+1));
  const view=new T.Group();view.name="Kala Patthar panoramic viewpoint";world.scene.add(view);
  const pp=[],vx=viewpointSite[1]+5,vz=viewpointSite[2]+3,vy=world.heightAt(vx,vz);
  box(pp,vx,vy+.68,vz,.14,1.36,.14,"wood",timber);
  sign(view,{x:vx,y:vy+1.68,z:vz+.09,text:"KALA PATTHAR  |  5,644 m",w:3.8,side:1});
  batch(view,pp,"Panorama waypoint marker");groups.push({group:view,x:vx,z:vz,r:260});
  world.gokyoBlock=(x,y,z,r,h)=>boxes.some(([ax,ay,az,bx,by,bz])=>
    y+h>ay && y<by && x+r>ax && x-r<bx && z+r>az && z-r<bz);
  const update=(player)=>{
    const p=player.pos??player;
    for(const {group,x,z,r} of groups) group.visible=Math.hypot(p.x-x,p.z-z)<r;
  };
  update.groups=groups;update.boxes=boxes;update.mesh=m;
  return update;
}