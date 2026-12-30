
import * as T from "three";
import {createPortableSpectrum} from "./sierra/portable-spectrum.js";
import {periods} from "./sierra/spectrum.js";
import {lakeModes} from "./sierra/lake-swell.js";
import {gravityHeight,gravityGLSL} from "./sierra/breeze.js";
import {absorption,beamLoss,clearWaterGLSL} from "./sierra/lake-optics.js";
export {clearWaterGLSL};
export {causticGLSL} from "./sierra/caustics.js";

// Sierra Water by Rehan and contributors (MIT); the original portable
// two-band spectral solver is used here without its separate scene.
export const sierraUniforms={
  sierraSlope:{value:null},sierraHeight:{value:null},
  sierraPhase:{value:new Float32Array(4)},sierraForce:{value:.85},sierraTime:{value:0},
  sierraSun:{value:new T.Vector3(0,1,0)},sierraDay:{value:1},
};
const coefficients=k=>"vec4("+lakeModes.map(m=>m[k].toFixed(6)).join(",")+")";
export const sierraCommonGLSL=`
uniform sampler2D sierraSlope,sierraHeight;
uniform vec4 sierraPhase;
uniform float sierraForce,sierraTime;
varying vec2 vSierraCross;
const vec4 sierraKX=${coefficients("x")},sierraKZ=${coefficients("z")};
const vec4 sierraAmplitude=${coefficients("a")},sierraOffset=${coefficients("f")};
vec3 sierraCross(vec2 p){
  vec4 a=sierraKX*p.x+sierraKZ*p.y+sierraOffset-sierraPhase;
  vec4 dh=sierraAmplitude*sin(a);
  return vec3(dot(dh,sierraKX),dot(dh,sierraKZ),dot(sierraAmplitude,cos(a)));
}
float sierraShore(float column){return mix(.20,1.,smoothstep(.016,.19,column));}
${gravityGLSL}
float sierraDisplacement(vec2 p,float column) {
 #ifdef SIERRA_ECONOMY
  vec3 w,c; gravityWaves(p,sierraTime,0.,w,c);
  float h=dot(w,vec3(.014,.011,.009));
 #else
  float h=.88*texture2D(sierraHeight,p/26.4).r;
 #endif
 return sierraForce*sierraShore(column)*(h+.72*sierraCross(p).z);
}
`;
export const sierraSlopeGLSL=`
vec2 sierraNormalSlope(vec2 p,vec2 advection,float phase,float phaseB,float blend,float column,float eyeDistance){
  vec2 macro=texture2D(sierraSlope,p/26.4).rg-.5;
  vec2 bent=p+.16*macro;
  vec2 micro=mix(texture2D(sierraSlope,(bent-advection*phase)/5.82).ba,texture2D(sierraSlope,(bent-advection*phaseB)/5.82).ba,blend)-.5;
  vec2 fine=vec2(0.);
  if(eyeDistance<45.) fine=mix(texture2D(sierraSlope,mat2(.891,.454,-.454,.891)*(bent+.061*micro-advection*phase)/1.14).ba,texture2D(sierraSlope,mat2(.891,.454,-.454,.891)*(bent+.061*micro-advection*phaseB)/1.14).ba,blend)-.5;
  return sierraForce*sierraShore(column)*(.88*macro+.74*micro+.24*fine+.72*vSierraCross);
}
`;
// Economy-tier focusing retains the moving Sierra short-band slope field,
// using a local convergence estimate instead of the full multi-ray shader.
export const causticEconomyGLSL=`
float bedFocus(sampler2D map,vec2 p,float invPeriod,float h,float force,vec3 L,float direct){
  vec2 uv=(p+L.xz*h*.75)*invPeriod;
  vec2 a=texture2D(map,uv).ba;
  vec2 dx=texture2D(map,uv+vec2(1./64.,0.)).ba-a;
  vec2 dz=texture2D(map,uv+vec2(0.,1./64.)).ba-a;
  float convergence=clamp((dx.x+dz.y)*7.*force,-1.,1.);
  float focus=1.+.43*convergence+.67*pow(max(convergence,0.),3.);
  float fade=direct*smoothstep(.025,.30,h)*(1.-smoothstep(1.9,4.7,h));
  return mix(1.,focus,fade);
}
`;
export function shoreGain(column) {
  return .20+.80*T.MathUtils.smoothstep(column,.016,.19);
}
// The same bilinearly sampled half-float elevation used by the vertex shader
// drives boat pitch, roll and heave; no independent, mismatched bobbing.
export function spectralHeight(texture,x,z){
  const n=texture.image.width, data=texture.image.data;
  const ux=x/periods[0]*n-.5,uz=z/periods[0]*n-.5;
  const ix=Math.floor(ux),iz=Math.floor(uz),a=ux-ix,b=uz-iz;
  const at=(i,j)=>T.DataUtils.fromHalfFloat(data[((j%n+n)%n)*n+((i%n+n)%n)]);
  return T.MathUtils.lerp(T.MathUtils.lerp(at(ix,iz),at(ix+1,iz),a),T.MathUtils.lerp(at(ix,iz+1),at(ix+1,iz+1),a),b);
}
export function createSierraSurface(renderer,q,world,sun) {
  const field=createPortableSpectrum(renderer);
  const economy=q<2,interval=[1/12,1/18,1/20,1/24][q];
  // The economy path uses quantized spectral normals and original portable
  // gravity waves for geometry, avoiding costly dynamic half-float vertex fetches.
  const byte=economy?new T.DataTexture(new Uint8Array(64*64*4),64,64,T.RGBAFormat):null;
  if(byte){byte.wrapS=byte.wrapT=T.RepeatWrapping;byte.minFilter=T.LinearMipmapLinearFilter;byte.magFilter=T.LinearFilter;byte.generateMipmaps=true;}
  let last=-Infinity,force=.85,lastWeather=0,lastDay=1;
  sierraUniforms.sierraSlope.value=byte||field.texture;
  sierraUniforms.sierraHeight.value=field.height;
  sierraUniforms.sierraSun.value=sun;
  function update(time,weather=0,day=1){
    if(!Number.isFinite(time))return;
    lastWeather=weather;lastDay=day;
    if(time<last||time-last>=interval||last===-Infinity){
      field.update(time,0);last=time;
      if(byte){
        const source=field.texture.image.data,destination=byte.image.data;
        for(let i=0;i<source.length;i++)destination[i]=Math.max(0,Math.min(255,Math.round(255*T.DataUtils.fromHalfFloat(source[i]))));
        byte.needsUpdate=true;
      }
    }
    sierraUniforms.sierraTime.value=time;
    force=.80+.60*T.MathUtils.clamp(weather,0,1);
    sierraUniforms.sierraForce.value=force;sierraUniforms.sierraDay.value=day;
    for(let i=0;i<lakeModes.length;i++)sierraUniforms.sierraPhase.value[i]=time*lakeModes[i].omega%(2*Math.PI);
  }
  function heightAt(x,z,t){
    const col=T.MathUtils.clamp(-world.heightAt(x,z)*26/255,0,1);
    let crossing=0;
    for(let i=0;i<lakeModes.length;i++){
      const m=lakeModes[i];crossing+=m.a*Math.cos(m.x*x+m.z*z+m.f-t*m.omega);
    }
    return force*shoreGain(col)*((economy?gravityHeight(x,z,t,0):.88*spectralHeight(field.height,x,z))+.72*crossing);
  }
  function buoyancy(x,z,yaw,t){
    update(t,lastWeather,lastDay);
    const sx=Math.sin(yaw),cz=Math.cos(yaw);
    const bow=heightAt(x-sx*1.55,z-cz*1.55,t),stern=heightAt(x+sx*1.55,z+cz*1.55,t);
    const port=heightAt(x-cz*.62,z+sx*.62,t),starboard=heightAt(x+cz*.62,z-sx*.62,t);
    const centre=heightAt(x,z,t);
    return {heave:.4*centre+.15*(bow+stern+port+starboard),
      pitch:T.MathUtils.clamp(Math.atan2(bow-stern,3.1),-.12,.12),
      roll:T.MathUtils.clamp(Math.atan2(starboard-port,1.24),-.14,.14)};
  }
  update(0);
  return {update,heightAt,buoyancy,field,interval,economy};
}
export function waterTransmission(depth,cosine) {
  const path=depth/Math.max(.2,cosine);
  return absorption.map(a=>Math.exp(-(a+beamLoss)*path));
}
