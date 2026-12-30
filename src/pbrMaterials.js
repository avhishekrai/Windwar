import * as T from "three";
import {surfaceWetness} from "./weatherUniforms.js";

// Linear-light sky/ground radiance for the roughness-filtered environment.
// The broad sunward glow is atmospheric scattering, not a second direct sun.
const mix=(a,b,t)=>a+(b-a)*t;
const sat=x=>Math.max(0,Math.min(1,x));
export function environmentRadiance(x,y,z,{sun,day,weather,alpine}){
 const h=sat(y),sky=Math.sqrt(h),ground=sat(-y);
 const twilight=sat(1-Math.abs(sun.y)/.35)*day*(1-weather);
 const forward=Math.max(0,x*sun.x+y*sun.y+z*sun.z);
 const haze=Math.pow(forward,10)*(.28+.85*twilight)*day*(1-weather);
 const horizon=[.62,.56,.48],zenith=alpine?[.20,.40,.78]:[.21,.39,.66];
 const over=[.44,.48,.53],earth=alpine?[.40,.45,.50]:[.14,.118,.081];
 const night=[.024,.039,.085];
 return horizon.map((v,i)=>{
   const upper=mix(mix(v,zenith[i],sky),over[i],weather*.78);
   const lower=mix(v*.75,earth[i],Math.sqrt(ground));
   const ambient=mix(lower,upper,sat((y+.045)/.09));
   const warmth=[1,.65,.32][i];
   return mix(night[i]*(.50+sky*.50),ambient,day)+haze*warmth*sat((y+.03)/.12);
 });
}
export function fillEnvironment(data,width,height,state){
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const theta=((i+.5)/width-.5)*Math.PI*2,phi=((j+.5)/height-.5)*Math.PI;
  const rgb=environmentRadiance(Math.cos(theta)*Math.cos(phi),Math.sin(phi),Math.sin(theta)*Math.cos(phi),state);
  const k=(j*width+i)*4;
  for(let c=0;c<3;c++)data[k+c]=T.DataUtils.toHalfFloat(rgb[c]);
  data[k+3]=T.DataUtils.toHalfFloat(1);
 }
 return data;
}
export function environmentNeedsRefresh(last,state,age){
 if(!last||last.alpine!==state.alpine)return true;
 const delta=Math.max(Math.abs(last.day-state.day),Math.abs(last.weather-state.weather),
   Math.hypot(last.sun.x-state.sun.x,last.sun.y-state.sun.y,last.sun.z-state.sun.z)*state.day*.42);
 return delta>.35 || (age>=3 && delta>.075);
}
export function createPBREnvironment(renderer,scene,q){
 if(q===0||!renderer.extensions?.has?.("EXT_color_buffer_float"))return {update:()=>false,revision:0};
 const width=q===1?64:128,height=width/2,data=new Uint16Array(width*height*4);
 const texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
 texture.name="Windward linear HDR atmospheric radiance";
 texture.mapping=T.EquirectangularReflectionMapping;
 texture.colorSpace=T.LinearSRGBColorSpace;
 texture.minFilter=texture.magFilter=T.LinearFilter;
 const pmrem=new T.PMREMGenerator(renderer);
 let target=null,last=null,age=10;
 const api={revision:0,update(state,dt){
   age+=dt;
   if(!environmentNeedsRefresh(last,state,age))return false;
   fillEnvironment(data,width,height,state);texture.needsUpdate=true;
   target=pmrem.fromEquirectangular(texture,target);
   target.texture.name="Windward GGX prefiltered sky";
   scene.environment=target.texture;
   last={...state,sun:state.sun.clone()};age=0;api.revision++;
   return true;
 }};
 return api;
}

// Shared, seamless worn-metal PBR maps. RGB color is an sRGB tint mask;
// occlusion/roughness/metalness and tangent-space normals are linear data.
export function metalPixels(size=128){
 const color=new Uint8Array(size*size*4),arm=new Uint8Array(color.length),normal=new Uint8Array(color.length),h=new Float32Array(size*size);
 const tau=Math.PI*2,noise=(x,y)=>{let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=y*size+x,k=i*4;
  const pattern=.5+.23*Math.sin(tau*(u*3+v*2))+.16*Math.cos(tau*(u*5-v*3));
  const patina=sat((pattern-.52)*2.15),scratch=.5+.5*Math.sin(tau*(v*31+.12*Math.sin(tau*u*3)));
  const grain=noise(x,y),wear=sat(.91-patina*.28+scratch*.07+(grain-.5)*.055);
  const tint=Math.round((.73+wear*.26)*255);
  color.set([tint,Math.round(tint*(1-.035*patina)),Math.round(tint*(1-.075*patina)),255],k);
  arm.set([Math.round((.96-.12*patina)*255),Math.round((.30+.52*patina+.09*scratch+.07*grain)*255),Math.round((.98-.55*patina)*255),255],k);
  h[i]=.5+.028*scratch+.017*grain-.043*patina;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=h[y*size+(x+1)%size]-h[y*size+(x+size-1)%size];
  const dy=h[((y+1)%size)*size+x]-h[((y+size-1)%size)*size+x];
  const n=new T.Vector3(-dx*2,-dy*2,1).normalize();
  normal.set([Math.round((n.x*.5+.5)*255),Math.round((n.y*.5+.5)*255),Math.round((n.z*.5+.5)*255),255],(y*size+x)*4);
 }
 return {color,arm,normal};
}
let sharedMetal;
export function metalMaterial(color,{roughness=1,metalness=1,vertexColors=false,side=T.FrontSide}={}){
 if(!sharedMetal){
  const n=128,p=metalPixels(n);
  const make=(data,space,name)=>{
   const t=new T.DataTexture(data,n,n);t.name=name;t.colorSpace=space;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
  };
  sharedMetal={map:make(p.color,T.SRGBColorSpace,"Worn metal albedo"),arm:make(p.arm,T.NoColorSpace,"Worn metal ARM"),normal:make(p.normal,T.NoColorSpace,"Worn metal micro-scratches")};
 }
 return new T.MeshStandardMaterial({color,vertexColors,side,map:sharedMetal.map,aoMap:sharedMetal.arm,roughnessMap:sharedMetal.arm,metalnessMap:sharedMetal.arm,normalMap:sharedMetal.normal,normalScale:new T.Vector2(.24,.24),roughness,metalness,aoMapIntensity:.5});
}
// Outdoor wetness remains dielectric: a thin film darkens porous surfaces and
// lowers roughness without modifying their base texture, geometry or metalness.
export function outdoorPBR(material,kind){
 const response={rock:[.18,.37],bark:[.23,.63],timber:[.14,.48]}[kind];
 if(!response)throw Error("Unknown PBR outdoor surface "+kind);
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.pbrWetness=surfaceWetness;
  shader.fragmentShader="uniform float pbrWetness;\n"+shader.fragmentShader
   .replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=1.-pbrWetness*"+response[0]+";")
   .replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,min(roughnessFactor,"+response[1]+"),pbrWetness*.88);");
 };
 material.customProgramCacheKey=()=>key+"|outdoor-pbr-"+kind;
 return material;
}
