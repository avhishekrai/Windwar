import * as T from "three";
import {weatherRoofField} from "./roofWeather.js";
import {windDirection} from "./weatherUniforms.js";
const mod=(x,n)=>((x%n)+n)%n;
const smooth=(a,b,x)=>{const t=T.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const snowIntensity=(weather,gust=0)=>Math.max(gust,smooth(.38,.98,weather));
export function createSnow(scene,world=null){
 let seed=1879;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const n=2400,pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
 const size=new Float32Array(n),alpha=new Float32Array(n),seeds=[];
 // Interleaved close and distant world-space flake fields.
 for(let i=0;i<n;i++){
  const near=i%3===0,span=near?18:43,height=near?14:25;
  seeds.push({x:rand()*span,y:rand()*height,z:rand()*span,span,height,fall:.55+rand()*1.12,phase:rand()*Math.PI*2,wobble:.45+rand()*.6});
  size[i]=(near?.75:1)*(.38+rand()*.95);alpha[i]=.45+rand()*.45;seeds[i].alpha=alpha[i];
 }
 const geo=new T.BufferGeometry();geo.setAttribute("position",pos);
 geo.setAttribute("flakeSize",new T.BufferAttribute(size,1));geo.setAttribute("flakeAlpha",new T.BufferAttribute(alpha,1));
 const mat=new T.PointsMaterial({color:0xecf6ff,size:.078,opacity:.75,transparent:true,depthWrite:false});
 mat.onBeforeCompile=s=>{
  s.vertexShader="attribute float flakeSize,flakeAlpha; varying float vFlakeAlpha;\n"+s.vertexShader.replace("gl_PointSize = size;","gl_PointSize = size * flakeSize; vFlakeAlpha = flakeAlpha*smoothstep(.26,1.1,-mvPosition.z);");
  s.fragmentShader="varying float vFlakeAlpha;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\nvec2 flakeUV=gl_PointCoord-.5; float radius=length(flakeUV*vec2(1.,1.15)); diffuseColor.a*=vFlakeAlpha*(1.-smoothstep(.04,.49,radius));");
 };
 const cloud=new T.Points(geo,mat);cloud.name="World anchored alpine snow flurries";cloud.visible=false;cloud.frustumCulled=false;cloud.renderOrder=11;scene.add(cloud);
 let dx=0,dz=0,t=0;
 return (p,weather,gust,dt,active,alpine=false,windBurst=0)=>{
  const intensity=alpine?snowIntensity(weather,gust):Math.max(gust,smooth(.51,.98,weather));
  cloud.visible=active&&intensity>.006;
  if(!cloud.visible)return;
  t+=dt;let speed=(alpine?.65:1.2)+weather*1.3+gust*3.1+windBurst*4.5;
  dx+=dt*speed*windDirection.value.x;dz+=dt*speed*windDirection.value.y;
  const count=Math.floor(n*intensity);geo.setDrawRange(0,count);
  const roofs=world?weatherRoofField(world,p.x,p.z,24):null;
  const opacity=geo.attributes.flakeAlpha;
  mat.size=.078+gust*.033;mat.opacity=.69+gust*.17;
  for(let i=0;i<count;i++){
   const f=seeds[i],w=t*f.wobble+f.phase,swirl=.55+gust*.8;
   const x=p.x+mod(f.x+dx+Math.sin(w)*swirl-p.x,f.span)-f.span/2;
   const z=p.z+mod(f.z+dz+Math.cos(w*.79)*swirl-p.z,f.span)-f.span/2;
   const y=p.y+mod(f.y-t*f.fall*(1+gust*.8)+.12*Math.sin(w)-p.y,f.height)-3;
   pos.setXYZ(i,x,y,z);
   opacity.setX(i,roofs?.below(x,y,z)?0:f.alpha);
  }
  pos.needsUpdate=true;opacity.needsUpdate=true;
 };
}
