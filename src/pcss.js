// Directional, orthographic Percentage-Closer Soft Shadows. We use the
// existing native depth textures, not a second depth pass or a fixed blur.
export function pcssTexelScale(camera,mapSize,angularRadius){
  const width=Math.max(.001,camera.right-camera.left);
  return Math.max(0,camera.far-camera.near)*Math.tan(angularRadius)*mapSize/width;
}
export function pcssPenumbra(receiver,blocker,scale,maxRadius=10){
  return Math.max(.80,Math.min(maxRadius,Math.max(0,receiver-blocker)*scale+.65));
}
export function pcssShader(q){
  const search=q===3?9:7,filter=q===3?15:11,maxRadius=q===3?10:7;
  return `
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_BASIC) && NUM_DIR_LIGHT_SHADOWS > 0
vec2 pcssDisk(int i,int count,float rotation){
  float fi=float(i);
  float a=fi*2.39996323+rotation;
  return sqrt((fi+.5)/float(count))*vec2(cos(a),sin(a));
}
float pcssDepth(sampler2D map,vec2 uv,vec2 texel){
  return textureLod(map,clamp(uv,texel*.5,vec2(1.)-texel*.5),0.).r;
}
float pcssBlocked(float depth,float receiver){
#ifdef USE_REVERSED_DEPTH_BUFFER
  return step(receiver+0.0000001,depth);
#else
  return step(depth+0.0000001,receiver);
#endif
}
float windwardPCSS(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float separationScale,vec4 shadowCoord){
  vec3 coord=shadowCoord.xyz/shadowCoord.w;
  if(coord.x<0.||coord.x>1.||coord.y<0.||coord.y>1.||coord.z<0.||coord.z>1.)return 1.;
#ifdef USE_REVERSED_DEPTH_BUFFER
  coord.z-=shadowBias;
#else
  coord.z+=shadowBias;
#endif
  vec2 texel=1./shadowMapSize;
  // Stable light-space rotation, not frame noise. The center and disk
  // sample comparisons identify occluders and their actual average depth.
  float rotation=0.37;
  float centerDepth=pcssDepth(shadowMap,coord.xy,texel);
  float centerBlocked=pcssBlocked(centerDepth,coord.z);
  float blockerCount=centerBlocked,blockerSum=centerDepth*centerBlocked;
  for(int i=0;i<${search};i++){
    vec2 offset=pcssDisk(i,${search},rotation)*texel*${maxRadius}.0;
    float d=pcssDepth(shadowMap,coord.xy+offset,texel);
    float blocked=pcssBlocked(d,coord.z);
    blockerSum+=d*blocked;blockerCount+=blocked;
  }
  if(blockerCount<.5)return 1.;
  if(blockerCount>float(${search})+.5)return 1.-shadowIntensity;
  float avgBlocker=blockerSum/blockerCount;
#ifdef USE_REVERSED_DEPTH_BUFFER
  float gap=max(0.,avgBlocker-coord.z);
#else
  float gap=max(0.,coord.z-avgBlocker);
#endif
  // Orthographic projections have linear light-space depth. Convert
  // blocker/receiver separation to texel penumbra using cascade world span.
  float radius=clamp(gap*separationScale+.65,.80,${maxRadius}.0);
  float visibility=1.-centerBlocked;
  for(int i=0;i<${filter};i++){
    vec2 offset=pcssDisk(i,${filter},rotation+1.31)*texel*radius;
    visibility+=1.-pcssBlocked(pcssDepth(shadowMap,coord.xy+offset,texel),coord.z);
  }
  return mix(1.,visibility/float(${filter+1}),shadowIntensity);
}
#endif
`;
}
export function applyPCSS(shader,lightsChunk,q){
 if(q<2)return false;
 // Only CSM directional sunlight uses PCSS. Leave other light types on
 // the renderer's own shadow functions. Preserve cascade blending.
 const marker="getShadow( directionalShadowMap[ i ]";
 const branch=lightsChunk.indexOf("#elif ( NUM_DIR_LIGHTS > 0 )");
 const csmPart=branch<0?lightsChunk:lightsChunk.slice(0,branch);
 if(!csmPart.includes(marker))return false;
 const rest=branch<0?"":lightsChunk.slice(branch);
 const modified=csmPart.replaceAll(marker,"windwardPCSS( directionalShadowMap[ i ]")+rest;
 shader.fragmentShader=shader.fragmentShader
  .replace("#include <shadowmap_pars_fragment>","#include <shadowmap_pars_fragment>\n"+pcssShader(q))
  .replace("#include <lights_fragment_begin>",modified);
 return true;
}
