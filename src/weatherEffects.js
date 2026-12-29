import * as T from "three";
import {waterLevel, smooth} from "./land.js";
import {windDirection} from "./weatherUniforms.js";
import {clock, wind, rainStrength} from "./material.js";
import {updateSoak} from "./wetClothing.js";
import {weatherRoofField} from "./roofWeather.js";
const mod=(n,m)=>((n%m)+m)%m;
export function precipitation(world,hero,q) {
 const scene=world.scene,n=[1500,2200,3300,4800][q];
 const seeds=Array.from({length:n},(_,i)=>{
   const near=i<n*.51;
   const radius=near?16:43, ceiling=near?14:25;
   return {sx:Math.random()*radius,sy:Math.random()*ceiling,sz:Math.random()*radius,speed:.65+Math.random()*.68,length:.14+Math.random()*.52,width:.0022+Math.random()*.0032,opacity:.36+Math.random()*.64,radius,ceiling};
 });
 // Face every streak toward the camera, with soft sides and tapered ends.
 // A single instanced draw call replaces hard one-pixel GL line segments.
 const dropGeo=new T.InstancedBufferGeometry();
 dropGeo.setAttribute("position",new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
 dropGeo.setIndex([0,1,2,2,1,3]);
 const startAttr=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
 const tailAttr=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
 const lookAttr=new T.InstancedBufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
 dropGeo.setAttribute("dropStart",startAttr);dropGeo.setAttribute("dropTail",tailAttr);dropGeo.setAttribute("dropLook",lookAttr);
 const dropMat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:true,side:T.DoubleSide,
  uniforms:{rainTint:{value:new T.Color(0xc8d9df)}},
  vertexShader:`attribute vec3 dropStart,dropTail;attribute vec2 dropLook;
  varying vec2 rainUV;varying float rainA;
  void main(){
   vec4 a=viewMatrix*vec4(dropStart,1.),b=viewMatrix*vec4(dropTail,1.);
   vec2 axis=b.xy-a.xy;vec2 flank=vec2(-axis.y,axis.x)/max(.0001,length(axis));
   vec4 v=mix(a,b,position.y);
   // Near rain is naturally broad/defocused; fine distant streaks stay subpixel.
   float d=-v.z;
   float width=dropLook.x*(1.+.65*(1.-smoothstep(.45,2.1,d)))+max(0.,d)*.00021;
   v.xy+=flank*position.x*width;
   rainUV=position.xy; rainA=dropLook.y*smoothstep(.35,1.05,d)*(1.-smoothstep(17.,28.,d));
   gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`uniform vec3 rainTint;varying vec2 rainUV;varying float rainA;
  void main(){float x=abs(rainUV.x),y=rainUV.y;
   float shape=exp(-x*x*5.2)*(1.-smoothstep(.66,1.,x));
   float tip=smoothstep(0.,.14,y)*(1.-smoothstep(.44,1.,y));
   gl_FragColor=vec4(rainTint,rainA*shape*tip);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 const rain=new T.Mesh(dropGeo,dropMat);rain.name="Soft tapered rain particles";rain.layers.set(1);rain.frustumCulled=false;rain.visible=false;rain.renderOrder=12;scene.add(rain);
 function lines(name,count,color) {
  const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage),a=new T.BufferAttribute(new Float32Array(count*2),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position",p);g.setAttribute("rainAlpha",a);
  const m=new T.LineBasicMaterial({color,transparent:true,opacity:1,depthWrite:false});
  m.onBeforeCompile=s=>{s.vertexShader="attribute float rainAlpha;varying float vRainAlpha;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvRainAlpha=rainAlpha;");s.fragmentShader="varying float vRainAlpha;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vRainAlpha;");};
  m.customProgramCacheKey=()=>"weather-particle-alpha";
  const obj=new T.LineSegments(g,m);obj.name=name;obj.frustumCulled=false;obj.layers.set(1);obj.visible=false;scene.add(obj);return {obj,p,a,g};
 }
 const maxEvents=[25,39,56,80][q],splashes=lines("Rain impact crowns and expanding rings",maxEvents*18,0xc2dcea);
 const events=Array.from({length:maxEvents},()=>({age:10,x:0,z:0,y:0,water:false,seed:0}));
 const bodyDrips=lines("Water drips from character",36,0xcce3ea);
 const drips=Array.from({length:36},()=>({age:10,p:new T.Vector3(),vx:0,vz:0}));
 let cursor=0,dripCursor=0,credit=0,dripCredit=0,driftX=0,driftZ=0;
 const wet={body:0,bottom:0,height:0};
 const tmp=new T.Vector3();
 function segment(buf,k,x,y,z,xx,yy,zz,alpha,beta=alpha){
  buf.p.setXYZ(2*k,x,y,z);buf.p.setXYZ(2*k+1,xx,yy,zz);buf.a.setX(2*k,alpha);buf.a.setX(2*k+1,beta);return k+1;
 }
 function finish(buf,count){buf.obj.visible=count>0;buf.g.setDrawRange(0,count*2);if(count){buf.p.needsUpdate=true;buf.a.needsUpdate=true;}}
 return (p,state,weather,dt,aboard,covered=false)=>{
  const t=clock.value, intensity=(world.alpineTrek||p.y>248)?0:smooth(.51,.98,weather);
  const roofs=weatherRoofField(world,p.x,p.z,24);
  const underRoof=(x,y,z,pad=0)=>roofs.below(x,y,z,pad)||(!world.weatherRoofs?.length&&!!world.campCovered?.(x,z,y));
  covered=covered||underRoof(p.x,p.y+.1,p.z)||!!world.campCovered?.(p.x,p.z,p.y);
  rainStrength.value=intensity;
  const depth=aboard?0:Math.max(0,waterLevel(p.x,p.z)-p.y);
  Object.assign(wet,updateSoak(wet,intensity,depth,state.swim,dt,covered));
  const targetHeight=state.swim?1.85:Math.min(1.6,depth+.12);
  if(world.drying&&!state.swim){wet.body*=Math.exp(-dt);wet.bottom*=Math.exp(-dt)}
  wet.height=T.MathUtils.damp(wet.height,targetHeight,targetHeight>wet.height?4:.065,dt);
  hero.visual?.setWetness(wet.body,wet.bottom,wet.height,t);
  const count=Math.floor(n*intensity), gust=.45+Math.sin(t*.73)*.20+Math.sin(t*.23)*.34;
  const speedXZ=1.2+wind.value*(1.15+gust),drift=speedXZ*windDirection.value.x, sideways=speedXZ*windDirection.value.y;
  driftX+=drift*dt;driftZ+=sideways*dt;
  let k=0;
  // Spatially anchored to the world: moving the player does not drag the rain with them.
  // Select near and far particles gradually as rain intensifies.
  for(let i=0;i<n&&count>0;i++){
   if((i*47%101)/101>intensity)continue;
   const seed=seeds[i],{sx,sy,sz,speed,length,width,opacity,radius,ceiling}=seed;
   const x=p.x+mod(sx+driftX-p.x,radius)-radius*.5,z=p.z+mod(sz+driftZ-p.z,radius)-radius*.5,
      y=p.y+mod(sy-t*16.8*speed-p.y,ceiling)-3.2;
   const len=length*(.9+intensity*.35),duration=len/(16.8*speed);
   const xx=x-drift*duration,yy=y+len,zz=z-sideways*duration;
   if(roofs.streak(x,y,z,xx,yy,zz)||(!world.weatherRoofs?.length&&covered&&y<p.y+3.7&&Math.abs(x-p.x)<5&&Math.abs(z-p.z)<5&&world.campCovered?.(x,z,p.y)))continue;
   startAttr.setXYZ(k,x,y,z);
   tailAttr.setXYZ(k,xx,yy,zz);
   lookAttr.setXY(k,width,opacity*(.25+intensity*.22));k++;
  }
  dropGeo.instanceCount=k;rain.visible=k>0;
  if(k){startAttr.needsUpdate=true;tailAttr.needsUpdate=true;lookAttr.needsUpdate=true;}
  credit+=dt*intensity*[22,35,55,78][q];
  while(credit>=1){credit--;const e=events[cursor++%events.length],r=1+Math.sqrt(Math.random())*10,phi=Math.random()*Math.PI*2;
   const x=p.x+Math.cos(phi)*r,z=p.z+Math.sin(phi)*r;const land=world.sample(x,z).h,l=waterLevel(x,z);if(underRoof(x,Math.max(land,l)+.04,z,.23)){e.age=10;continue;}
   Object.assign(e,{x,z,y:Math.max(land,l)+.04,water:l>land+.02,age:0,seed:Math.random()*6.28});}
  k=0;
  for(const e of events){e.age+=dt;if(e.age>.72||underRoof(e.x,e.y,e.z,.23))continue;const age=e.age,fade=Math.max(0,1-age/.72),r=.025+age*.55;
   if(e.water){for(let j=0;j<12;j++){const a=j*Math.PI/6,b=(j+1)*Math.PI/6;k=segment(splashes,k,e.x+Math.cos(a)*r,e.y,e.z+Math.sin(a)*r,e.x+Math.cos(b)*r,e.y,e.z+Math.sin(b)*r,fade*.19);}}
   if(age<.24){for(let j=0;j<5;j++){const a=e.seed+j*1.256,dist=.018+age*.34,y=e.y+Math.max(0,age*1.45-age*age*6);k=segment(splashes,k,e.x+Math.cos(a)*dist,y,e.z+Math.sin(a)*dist,e.x+Math.cos(a)*(dist-.012),y-.032,e.z+Math.sin(a)*(dist-.012),.25*(1-age/.24));}}
  }finish(splashes,k);
  const dripRate=(wet.body*.55+wet.bottom*.45)*(state.swim||covered?0:3+intensity*8);
  dripCredit+=dripRate*dt;
  const joints=["head","clavicle_l","clavicle_r","hand_l","hand_r","calf_l","calf_r"];
  while(dripCredit>=1){dripCredit--;const d=drips[dripCursor++%drips.length],bone=hero.boneByName?.[joints[dripCursor%joints.length]];
   if(!bone)continue;bone.getWorldPosition(tmp);d.p.copy(tmp);d.p.x+=(Math.random()-.5)*.18;d.p.z+=(Math.random()-.5)*.18;d.vx=(Math.random()-.5)*.25;d.vz=(Math.random()-.5)*.25;d.age=0;}
  k=0;for(const d of drips){d.age+=dt;if(d.age>.39||covered)continue;const age=d.age,y=d.p.y-age*.65-age*age*4.9;const x=d.p.x+d.vx*age,z=d.p.z+d.vz*age;
    if(y<p.y+.015)continue;k=segment(bodyDrips,k,x,y,z,x-d.vx*.035,y+.025+age*.055,z-d.vz*.035,.27*(1-age/.39));}
  finish(bodyDrips,k);
  rain.userData.sheltered=covered;rain.userData.roofCount=roofs.nearby.length;
  return {covered,visibleRain:dropGeo.instanceCount,splashes:splashes.g.drawRange.count/2,roofCount:roofs.nearby.length};
 };
}
