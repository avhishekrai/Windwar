import { Vector2, MathUtils } from "three";
import { inTrekRegion } from "./gokyoRoute.js";
import { snowIntensity } from "./alpineSnow.js";

// One persistent layer for the alpine expanse and another for the older
// mountain biome. Streaming tiles sample the same depth so there are no seams.
// Depth is metres of loose surface snow. Actors plant into the load-bearing ground under it, not on top of loose powder.
export const snowfallDepth={value:new Vector2(0,0)};
const clamp01=n=>MathUtils.clamp(n,0,1);
const maxDepth=.20;
const smooth=(a,b,x)=>{let t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
export function advanceSnowDepth(depth,{alpine=false,height=0,day=1,weather=0,gust=0,dt=0}){
  if(!Number.isFinite(depth))depth=0;
  dt=MathUtils.clamp(Number.isFinite(dt)?dt:0,0,1);
  const cold=alpine||height>248||gust>.12;
  const falling=cold?(alpine?snowIntensity(weather,gust):Math.max(gust,smooth(.51,.98,weather))):0;
  const deposit=.011*clamp01(falling)*(1-.42*clamp01(depth/maxDepth));
  // Low alpine slopes in the sun thaw; the exposed high passes keep snow longer.
  const altitudeCold=alpine?smooth(35,180,height):smooth(248,400,height);
  const thaw=(1-altitudeCold)*(.00075+.0021*clamp01(day))+.00028;
  const melt=(1-smooth(.07,.48,falling))*thaw*(cold?1:2);
  return MathUtils.clamp(depth+(deposit-melt)*dt,0,maxDepth);
}
export function snowDepthFor(p){
  return inTrekRegion(p.x,p.z)?snowfallDepth.value.x:MathUtils.smoothstep(p.y,218,248)*snowfallDepth.value.y;
}
export function updateSnow(world,p,weather,gust,day,dt){
  const alpine=!!world.alpineTrek;
  const key=alpine?"x":"y";
  if(alpine||p.y>220||gust>.12){
    snowfallDepth.value[key]=advanceSnowDepth(snowfallDepth.value[key],{alpine,height:p.y,day,weather,gust,dt});
  }
  world.snowDepth=snowDepthFor(p);
  world.snowCover=clamp01(world.snowDepth/.085);
  return world.snowDepth;
}
export function snowDriftAt(x,z){
  return .92+.05*Math.sin(x*.18+z*.11)+.03*Math.sin(x*.31-z*.23);
}
export function snowLiftAt(p,up=1){
  if(p.y<=.1)return 0;
  return snowDepthFor(p)*snowDriftAt(p.x,p.z)*smooth(.35,.90,up)*smooth(.1,.3,p.y);
}
// World-space snow layer: quiet low cost analytic drift, finer shading from
// the underlying texture, and slope retention. GLSL region uses blended margins
// to avoid artificial snow boundaries between adjacent streamed chunks.
export const snowLayerGLSL=String.raw`
uniform vec2 snowfallDepth;
float alpineSnowRegion(vec3 p) {
 float a=smoothstep(314.,320.,p.x)*(1.-smoothstep(1350.,1356.,p.x))*smoothstep(-1506.,-1500.,p.z)*(1.-smoothstep(-85.,-79.,p.z));
 float b=smoothstep(-186.,-180.,p.x)*(1.-smoothstep(320.,326.,p.x))*smoothstep(-1516.,-1510.,p.z)*(1.-smoothstep(-755.,-749.,p.z));
 return max(a,b);
}
float snowDepthAt(vec3 p) {
 return mix(snowfallDepth.y*smoothstep(218.,248.,p.y),snowfallDepth.x,alpineSnowRegion(p))*smoothstep(.1,.3,p.y);
}
float snowDrift(vec3 p) {
 return .92+.05*sin(p.x*.18+p.z*.11)+.03*sin(p.x*.31-p.z*.23);
}
float snowSurfaceLift(vec3 p,float upward) {
 return snowDepthAt(p)*snowDrift(p)*smoothstep(.35,.90,upward);
}
float snowCoating(vec3 p,float upward,float detail,float traffic) {
 float depth=snowDepthAt(p);
 float holding=smoothstep(.26,.88,upward);
 float threshold=mix(.005,.039,clamp(detail,0.,1.))+max(0.,traffic)*.011;
 float layer=depth*holding*snowDrift(p);
 return smoothstep(threshold,threshold+.057,layer);
}
`;

// Patch only the chosen scenery surfaces. Upward-facing roof and rock caps
// receive soft, patchy snow while vertical walls and lower valleys retain color.
export function snowSurface(material){
  if(material.userData.accumulatedSnow)return material;
  material.userData.accumulatedSnow=true;
  const before=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
  material.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    s.uniforms.snowfallDepth=snowfallDepth;
    s.vertexShader="varying vec3 snowWorld; varying float snowUp;\n"+s.vertexShader.replace("#include <project_vertex>",String.raw`
#include <project_vertex>
vec4 snowPosition=vec4(transformed,1.);
#ifdef USE_BATCHING
 snowPosition=batchingMatrix*snowPosition;
#endif
#ifdef USE_INSTANCING
 snowPosition=instanceMatrix*snowPosition;
#endif
snowWorld=(modelMatrix*snowPosition).xyz;
snowUp=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz).y;
`);
    s.fragmentShader="varying vec3 snowWorld; varying float snowUp;\n"+snowLayerGLSL+s.fragmentShader
      .replace("#include <color_fragment>",String.raw`
#include <color_fragment>
float snowDetail=.48+.25*sin(dot(snowWorld,vec3(15.,13.,19.)))+.18*sin(dot(snowWorld,vec3(7.2,18.,-10.8)));
float snowAmount=snowCoating(snowWorld,snowUp,snowDetail,0.);
vec3 driftColor=vec3(.81,.88,.94)*(.90+.10*snowDetail);
diffuseColor.rgb=mix(diffuseColor.rgb,driftColor,snowAmount);
`)
      .replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.90,snowAmount);");
    // Retain soft snow-surface microgeometry without inventing new wall details.
    s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",String.raw`
#ifdef USE_NORMALMAP
vec3 originalSnowNormal=normal;
#endif
#include <normal_fragment_maps>
#ifdef USE_NORMALMAP
normal=normalize(mix(normal,originalSnowNormal,snowAmount*.68));
#endif
`);
  };
  material.customProgramCacheKey=()=>priorKey+"|snowcoat-1";
  return material;
}
