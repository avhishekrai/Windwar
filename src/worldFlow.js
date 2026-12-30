import * as T from "three";
import {river,smooth,mix} from "./land.js";
export const FLOW_MAX=1.6;
// North inlet feeds Alder Lake, the southern channel carries water onward,
// and Whiteveil Falls produces a widening jet across the western shore.
export function basinVelocity(x,z){
 let vx=.12+.09*Math.sin(z*.039+x*.017),vz=-.10+.08*Math.cos(x*.032-z*.015);
 const north=smooth(-185,-125,z)*(1-smooth(-35,18,z));
 const south=smooth(-460,-570,z)*(1-smooth(-1050,-1140,z));
 const channel=(1-smooth(3,30,Math.abs(x-river(z))))*Math.max(north,south);
 if(channel>0){
   const tangent=(river(z+1)-river(z-1))*.5,span=Math.hypot(tangent,1);
   vx=mix(vx,-tangent/span*.96,channel);vz=mix(vz,-.96/span,channel);
 }
 const dx=x+155,dz=z+295,along=dx*.94+dz*.342,across=dx*.342-dz*.94;
 const fan=10+Math.max(0,along)*.34;
 const waterfall=Math.exp(-((across/fan)**2)-Math.max(0,along)/80)*smooth(-13,5,along)*(1-smooth(105,175,along));
 vx+=1.14*.94*waterfall;vz+=1.14*.342*waterfall;
 const glacial=smooth(250,350,x)*(1-smooth(1050,1180,x))*smooth(-1200,-1050,z)*(1-smooth(140,250,z));
 vx=mix(vx,.075+.055*Math.sin(x*.024+z*.021),glacial);
 vz=mix(vz,-.075+.035*Math.cos(z*.031-x*.019),glacial);
 const len=Math.hypot(vx,vz);
 if(len>FLOW_MAX){vx*=FLOW_MAX/len;vz*=FLOW_MAX/len;}
 return [vx,vz];
}
export function worldCurrent(x,z,depth,gx=0,gz=0){
 if(depth<=.025)return [0,0,0];
 let [vx,vz]=basinVelocity(x,z);
 const shore=smooth(.035,2.2,depth),mag=Math.hypot(gx,gz);
 // Close to banks, eliminate the component aimed onto dry terrain;
 // the remaining water slides parallel to shore and loses energy.
 if(mag>.001&&shore<.99){
   const nx=gx/mag,nz=gz/mag,into=vx*nx+vz*nz;
   if(into<0){vx-=into*nx*(1-shore);vz-=into*nz*(1-shore);}
 }
 const attenuation=smooth(.035,.32,depth)*(.17+.83*shore);
 return [vx*attenuation,vz*attenuation,attenuation];
}
export function flowPhase(x,z){return .5+.44*Math.sin(x*.075+z*.091+.37*Math.sin(x*.023-z*.028));}
export function buildWorldFlow(depths,n,originX,originZ,outSize=96){
 const bytes=new Uint8Array(outSize*outSize*4),ratio=n/outSize;
 const sample=(x,z)=>depths[Math.max(0,Math.min(n-1,z))*n+Math.max(0,Math.min(n-1,x))]/26;
 for(let j=0;j<outSize;j++)for(let i=0;i<outSize;i++){
   const col=Math.min(n-1,Math.floor((i+.5)*ratio)),row=Math.min(n-1,Math.floor((j+.5)*ratio));
   const depth=sample(col,row),x=originX+col-n/2,z=originZ+row-n/2;
   const gx=(sample(col+2,row)-sample(col-2,row))*.25,gz=(sample(col,row+2)-sample(col,row-2))*.25;
   const [vx,vz,shore]=worldCurrent(x,z,depth,gx,gz),k=(j*outSize+i)*4;
   bytes[k]=Math.round(127.5*(1+vx/FLOW_MAX));bytes[k+1]=Math.round(127.5*(1+vz/FLOW_MAX));
   bytes[k+2]=Math.round(flowPhase(x,z)*255);bytes[k+3]=Math.round(shore*255);
 }
 return bytes;
}
export function createWorldFlow(size=96){
 const data=new Uint8Array(size*size*4);data.fill(128);
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
 texture.name="World-space bathymetric flow map";texture.colorSpace=T.NoColorSpace;
 texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
 const state={texture,ready:0,updates:0,origin:new T.Vector2(1e6,1e6),size};
 state.publish=(depths,n,x,z)=>{
   data.set(buildWorldFlow(depths,n,x,z,size));texture.needsUpdate=true;
   state.origin.set(x,z);state.ready=1;state.updates++;
 };
 state.sample=(x,z)=>{
   const i=Math.floor((x-state.origin.x+96)/192*size),j=Math.floor((z-state.origin.y+96)/192*size);
   if(!state.ready||i<0||i>=size||j<0||j>=size)return basinVelocity(x,z);
   const k=(j*size+i)*4;return [(data[k]/127.5-1)*FLOW_MAX,(data[k+1]/127.5-1)*FLOW_MAX];
 };
 return state;
}
export const worldFlowGLSL=`
uniform sampler2D worldFlow;
uniform float worldFlowReady;
const float maximumFlow=1.6;
float flowRiver(float z){
 return 42.+23.*sin(z*.043)+12.*sin(z*.078)+smoothstep(110.,520.,-z)*40.;
}
vec2 basinVelocityGLSL(vec2 p){
 float x=p.x,z=p.y;
 vec2 velocity=vec2(.12+.09*sin(z*.039+x*.017),-.10+.08*cos(x*.032-z*.015));
 float north=smoothstep(-185.,-125.,z)*(1.-smoothstep(-35.,18.,z));
 float south=(1.-smoothstep(-570.,-460.,z))*smoothstep(-1140.,-1050.,z);
 float channel=(1.-smoothstep(3.,30.,abs(x-flowRiver(z))))*max(north,south);
 float tangent=(flowRiver(z+1.)-flowRiver(z-1.))*.5;
 velocity=mix(velocity,normalize(vec2(-tangent,-1.))*.96,channel);
 vec2 delta=p-vec2(-155.,-295.);
 float along=dot(delta,vec2(.94,.342)),across=dot(delta,vec2(.342,-.94));
 float fan=10.+max(0.,along)*.34;
 float jet=exp(-(across/fan)*(across/fan)-max(0.,along)/80.)*smoothstep(-13.,5.,along)*(1.-smoothstep(105.,175.,along));
 velocity+=vec2(.94,.342)*jet*1.14;
 float glacier=smoothstep(250.,350.,x)*(1.-smoothstep(1050.,1180.,x))*smoothstep(-1200.,-1050.,z)*(1.-smoothstep(140.,250.,z));
 velocity=mix(velocity,vec2(.075+.055*sin(x*.024+z*.021),-.075+.035*cos(z*.031-x*.019)),glacier);
 return velocity*min(1.,maximumFlow/max(.001,length(velocity)));
}
vec4 sampleWorldCurrent(vec2 point,vec2 uv,float column){
 float edge=max(abs(uv.x-.5),abs(uv.y-.5));
 float weight=(1.-smoothstep(.36,.49,edge))*worldFlowReady;
 if(weight>.999)return texture2D(worldFlow,uv);
 vec3 fine=texture2D(flowMap,point/76.).rgb;
 float depth=column*255./26.;
 float attenuation=smoothstep(.035,.32,depth)*(.17+.83*smoothstep(.035,2.2,depth));
 vec2 velocity=(basinVelocityGLSL(point)+(fine.rg*2.-1.)*.035)*attenuation;
 float phase=.5+.44*sin(point.x*.075+point.y*.091+.37*sin(point.x*.023-point.y*.028));
 vec4 fallback=vec4(clamp(velocity/maximumFlow*.5+.5,0.,1.),phase,attenuation);
 if(weight<=.001)return fallback;
 return mix(fallback,texture2D(worldFlow,clamp(uv,0.,1.)),weight);
}
`;
