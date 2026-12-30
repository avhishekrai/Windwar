import * as T from "three";
import {hash,mix,smooth} from "./land.js";
const TAU=Math.PI*2,fract=v=>v-Math.floor(v),wrap=(v,n)=>((v%n)+n)%n;
const clamp=v=>Math.max(0,Math.min(1,v));
function value(u,v,nx,ny=nx,seed=0){
  const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y);
  const a=smooth(0,1,x-i),b=smooth(0,1,y-j);
  const rnd=(x,y)=>hash(wrap(x,nx)+seed*819,wrap(y,ny)+seed*203);
  return mix(mix(rnd(i,j),rnd(i+1,j),a),mix(rnd(i,j+1),rnd(i+1,j+1),a),b);
}
// Periodic cellular field. The second distance creates irregular natural
// mineral fractures; the first creates raised gravel and granular pores.
function cells(u,v,n,seed){
 const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);
 let first=10,second=10,tone=.5;
 for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   const a=ix+dx,b=iy+dz,i=wrap(a,n),j=wrap(b,n);
   const fx=.16+.68*hash(i+seed,j+29),fy=.16+.68*hash(i+67,j+seed);
   const dist=Math.hypot(x-a-fx,y-b-fy);
   if(dist<first){second=first;first=dist;tone=hash(i+381,j+seed);}
   else if(dist<second)second=dist;
 }
 return [first,second-first,tone];
}
export const proceduralKinds=["terrain","wood","plaster","stone","slate"];
export function surfaceField(kind,u,v){
  const n=value(u,v,4,4,2),m=value(u,v,13,13,7),f=value(u,v,51,51,13),fine=value(u,v,109,109,19);
  let tone=.5,rough=.88,relief=.5;
  if(kind==="wood"){
    const flow=v+.022*Math.sin(TAU*(u+n*.31))+.011*m;
    const fibers=value(u,flow,5,83,6),rings=.5+.5*Math.sin(TAU*(flow*38+value(u,v,5,8,9)*1.7));
    const dx=Math.sin(TAU*(u-.37))/TAU,dy=Math.sin(TAU*(v-.63))/TAU;
    const knot=Math.exp(-((dx*3)**2+(dy*9)**2)*20);
    const knotRings=.5+.5*Math.sin(98*Math.hypot(dx*.6,dy*1.8)+n*2.4);
    tone=.49+.27*(fibers-.5)+.20*(rings-.5)-knot*(.15+.24*knotRings)+.12*(n-.5);
    relief=.52+.17*(fibers-.5)+.09*(rings-.5)-.11*knot;
    rough=.72+.16*fibers+.06*n;
  }else if(kind==="plaster"){
    const [dist,edge]=cells(u+.019*m,v+.019*n,11,921);
    const crack=(1-smooth(.012,.072,edge))*smooth(.51,.72,n)*smooth(.18,.57,m);
    const pore=(1-smooth(.03,.16,dist))*.16;
    tone=.52+.19*(n-.5)+.27*(m-.5)+.20*(f-.5)-.42*crack-pore;
    relief=.55+.15*(m-.5)+.095*(f-.5)-.21*crack-pore*.7;
    rough=.84+.12*f+.04*crack;
  }else if(kind==="stone"){
    const [dist,edge,t]=cells(u+.012*n,v+.012*m,23,24);
    const crystal=(1-smooth(.08,.46,dist))*.55;
    const seam=(1-smooth(.015,.09,edge))*.28;
    tone=.48+.28*(n-.5)+.18*(m-.5)+.25*(t-.5)*crystal-.22*seam+.13*(fine-.5);
    relief=.47+crystal*.22-.19*seam+.16*(f-.5);
    rough=.72+.22*m+.04*seam;
  }else if(kind==="slate"){
    const layers=value(u,v,11,67,42),striation=.5+.5*Math.sin(TAU*(v*46+.22*m));
    tone=.48+.23*(n-.5)+.18*(layers-.5)+.15*(striation-.5)+.13*(fine-.5);
    relief=.51+.17*(layers-.5)+.09*(striation-.5);
    rough=.58+.28*n+.10*f;
  }else{
    const [dist,edge,t]=cells(u+.02*m,v+.02*n,30,93);
    const pebble=(1-smooth(.09,.44,dist))*smooth(.19,.68,t);
    const silt=value(u,v,7,7,66);
    tone=.46+.21*(n-.5)+.20*(m-.5)+.15*(f-.5)+.12*pebble;
    // Terrain's second channel is gravel/grit density, used by the existing
    // shader's color and puddle blending code (rather than house roughness).
    rough=.30+.40*pebble+.18*f+.12*(silt-.5);
    relief=.48+.17*(m-.5)+.24*pebble+.08*(f-.5)-.06*(1-smooth(.01,.08,edge));
  }
  return [clamp(tone),clamp(rough),clamp(relief)];
}
export function generateSurface(kind,size=256){
  if(!proceduralKinds.includes(kind))throw Error("Unknown procedural surface "+kind);
  const rgba=new Uint8Array(size*size*4),heights=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,[tone,rough,height]=surfaceField(kind,x/size,y/size);
    heights[i]=height;rgba[i*4]=Math.round(tone*255);rgba[i*4+1]=Math.round(rough*255);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,dx=heights[y*size+wrap(x+1,size)]-heights[y*size+wrap(x-1,size)],dy=heights[wrap(y+1,size)*size+x]-heights[wrap(y-1,size)*size+x];
    rgba[i*4+2]=Math.round(clamp(.5-dx*1.65)*255);
    rgba[i*4+3]=Math.round(clamp(.5-dy*1.65)*255);
  }
  return {rgba,heights};
}
const cache=new Map();
export function proceduralTexture(kind,size=256){
 const key=kind+":"+size;if(cache.has(key))return cache.get(key);
 const {rgba}=generateSurface(kind,size);
 const texture=new T.DataTexture(rgba,size,size);
 texture.name="Procedural "+kind+" detail";texture.colorSpace=T.NoColorSpace;
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;texture.userData.proceduralSurface=kind;
 cache.set(key,texture);return texture;
}
// Blend generated linear albedo variation, roughness and tangent-space
// micro-relief with existing photographic maps; do not replace the scans.
export function proceduralFinish(material,kind){
 if(kind==="plain"||material.userData.proceduralFinish)return material;
 const detail=proceduralTexture(kind),strength={wood:.32,plaster:.43,stone:.34,slate:.26}[kind];
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.userData.proceduralFinish=kind;
 material.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer);
   shader.uniforms.proceduralDetail={value:detail};
   shader.fragmentShader="uniform sampler2D proceduralDetail;\n"+shader.fragmentShader
     .replace("#include <map_fragment>",`#include <map_fragment>
#ifdef USE_MAP
vec2 finishUV=vMapUv*${kind==="wood"?"vec2(1.35,1.7)":"1.74"}+vec2(sin(snowWorld.z*.071),cos(snowWorld.x*.083))*.24;
vec4 finishDetail=texture2D(proceduralDetail,finishUV);
float age=.5+.21*sin(snowWorld.x*.63+snowWorld.z*.31)+.14*cos(snowWorld.y*.58-snowWorld.z*.39);
diffuseColor.rgb*=clamp(1.+(finishDetail.r-.5)*${(strength*2.1).toFixed(3)}+(age-.5)*${(strength*.44).toFixed(3)},.66,1.28);
#endif`)
     .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
#ifdef USE_MAP
roughnessFactor=mix(roughnessFactor,finishDetail.g,${(strength*.64).toFixed(3)});
#endif`)
     .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
#if defined(USE_MAP) && defined(USE_NORMALMAP_TANGENTSPACE)
normal=normalize(normal+tbn*vec3((finishDetail.ba*2.-1.)*${(strength*.58).toFixed(3)},0.));
#endif`);
 };
 material.customProgramCacheKey=()=>key+"|procedural-finish-"+kind;
 material.needsUpdate=true;return material;
}
