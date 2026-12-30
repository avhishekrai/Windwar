import * as T from "three";
const vertexShader="varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
export function scatteringParameters(sunY,weather=0,alpine=false){
 const w=T.MathUtils.clamp(weather,0,1),morning=1-T.MathUtils.smoothstep(sunY,.12,.57);
 const day=T.MathUtils.smoothstep(sunY,-.012,.14);
 return {density:(.0023+.0044*morning+.0034*w)*(alpine?.68:1),power:day*(1-.55*w),morning};
}
// Low-resolution, single-scattering ray march in world space. Sample the
// actual cascaded directional shadow maps at each participating-media sample.
export function volumeFragment(q){
 const count=q===3?20:14;
 return `
varying vec2 v;
uniform sampler2D depth,shadowNear,shadowFar;
uniform mat4 cameraWorld,shadowMatrixNear,shadowMatrixFar;
uniform vec2 clipRange,projectionScale;
uniform vec3 eye,sunDirection,lightColor;
uniform float lightPower,density,groundLevel,splitDepth,lastCascade,time,budget;
float viewDepth(vec2 uv){float d=texture2D(depth,uv).r;return clipRange.x*clipRange.y/(clipRange.y-d*(clipRange.y-clipRange.x));}
float shadowVisibility(sampler2D map,mat4 transform,vec3 point){
 vec4 projected=transform*vec4(point,1.);
 vec3 q=projected.xyz/max(.00001,projected.w);
 if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z<0.||q.z>1.)return 1.;
 float blocker=texture2D(map,q.xy).r;
 return smoothstep(-.00010,.00004,blocker-q.z);
}
float sunlightAt(vec3 point,float d){
 float margin=max(2.,splitDepth*.095);
 float nearV=1.,farV=1.;
 if(d<splitDepth+margin)nearV=shadowVisibility(shadowNear,shadowMatrixNear,point);
 if(d>splitDepth-margin)farV=shadowVisibility(shadowFar,shadowMatrixFar,point);
 return mix(mix(nearV,farV,smoothstep(splitDepth-margin,splitDepth+margin,d)),1.,smoothstep(lastCascade*.87,lastCascade,d));
}
float miePhase(float cosine){
 float g=.58;
 return (1.-g*g)/pow(max(.08,1.+g*g-2.*g*cosine),1.5);
}
void main(){
 float surface=viewDepth(v);
 if(lightPower<.002||surface<.25){gl_FragColor=vec4(0.,0.,0.,min(surface,60000.));return;}
 vec3 viewRay=normalize(vec3((v*2.-1.)/projectionScale,-1.));
 vec3 ray=normalize(mat3(cameraWorld)*viewRay);
 float limit=min(132.,surface/max(.05,-viewRay.z));
 float phase=.15+.29*min(6.,miePhase(dot(ray,sunDirection)));
 float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 int steps=budget>1.5?10:${count};
 float transmission=1.,scattering=0.;
 for(int i=0;i<${count};i++){
  if(i>=steps)break;
  float a=float(i)/float(steps),b=float(i+1)/float(steps);
  float begin=limit*pow(a,1.35),end=limit*pow(b,1.35);
  float distance=mix(begin,end,.36+jitter*.28),segment=end-begin;
  // Terminate exactly at visible geometry (not the projected sun location).
  vec3 point=eye+ray*distance;
  float vertical=exp(-max(0.,point.y-groundLevel)*.045);
  float mist=.76+.24*sin(point.x*.067+point.z*.043+time*.035)*sin(point.z*.074-point.y*.10);
  float extinction=density*vertical*mist;
  float optical=exp(-extinction*segment);
  float visible=sunlightAt(point,distance*(-viewRay.z));
  scattering+=transmission*(1.-optical)*visible;
  transmission*=optical;
 }
 vec3 result=lightColor*scattering*phase*lightPower*.72;
 gl_FragColor=vec4(result,min(surface,60000.));
}`;
}
export const volumeDenoiseGLSL=`
varying vec2 v;
uniform sampler2D volumeInput;
uniform vec2 volumeSize;
void main(){
 vec4 c=texture2D(volumeInput,v);
 vec3 sum=c.rgb*2.;float total=2.;
 for(int i=0;i<8;i++){
  float a=float(i)*.785398163;
  vec4 s=texture2D(volumeInput,clamp(v+vec2(cos(a),sin(a))*1.20/volumeSize,.5/volumeSize,1.-.5/volumeSize));
  float w=exp(-abs(s.a-c.a)/max(.15,c.a*.025));
  sum+=s.rgb*w;total+=w;
 }
 gl_FragColor=vec4(sum/total,c.a);
}`;
export const volumeUpsampleGLSL=`
uniform sampler2D volumeMap;
uniform vec2 volumeSize;
vec3 volumetricInscatter(vec2 uv,float d){
 vec2 texel=uv*volumeSize-.5,base=floor(texel),f=fract(texel);
 vec3 rgb=vec3(0.),fallback=vec3(0.);float total=0.;
 for(int i=0;i<4;i++){
  vec2 ij=vec2(float(i%2),float(i/2));
  vec2 suv=clamp((base+ij+.5)/volumeSize,.5/volumeSize,1.-.5/volumeSize);
  vec4 s=texture2D(volumeMap,suv);
  vec2 w=mix(1.-f,f,ij);
  float weight=w.x*w.y*exp(-abs(s.a-d)/max(.19,d*.023));
  rgb+=s.rgb*weight;total+=weight;
  // A thin branch may occupy none of the four coarse samples. Estimate
  // in-scattering at its own depth instead of punching a black hole.
  fallback+=s.rgb*w.x*w.y*clamp(d/max(.1,min(s.a,132.)),0.,1.3);
 }
 // Compress forward-scattered sunlight after the depth-aware upsample.
 vec3 air=mix(fallback,rgb/max(.00001,total),smoothstep(.002,.16,total));
 return air/(1.+5.*max(air.r,max(air.g,air.b)));
}
`;
export function createVolumetric(depth,camera,q,volumeState){
 const raw=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const filtered=raw.clone(),volumeSize=new T.Vector2(),eye=new T.Vector3(),projectionScale=new T.Vector2(),clipRange=new T.Vector2();
 const common={vertexShader,depthWrite:false,depthTest:false,toneMapped:false};
 const u={depth:{value:depth},shadowNear:{value:null},shadowFar:{value:null},cameraWorld:{value:camera.matrixWorld},
 shadowMatrixNear:{value:new T.Matrix4()},shadowMatrixFar:{value:new T.Matrix4()},clipRange:{value:clipRange},projectionScale:{value:projectionScale},
 eye:{value:eye},sunDirection:{value:new T.Vector3()},lightColor:{value:new T.Color(0xffffff)},
 lightPower:{value:0},density:{value:.004},groundLevel:{value:0},splitDepth:{value:45},lastCascade:{value:145},time:{value:0},budget:{value:0}};
 const material=new T.ShaderMaterial({...common,uniforms:u,fragmentShader:volumeFragment(q)});
 const denoise=new T.ShaderMaterial({...common,uniforms:{volumeInput:{value:raw.texture},volumeSize:{value:volumeSize}},fragmentShader:volumeDenoiseGLSL});
 const state={raw,filtered,volumeSize,material,denoise,active:false,resize(size,atmosphere,sun){
   const budget=atmosphere.load||0,divisor=q===3?(budget>=2?5:4):(budget>=2?6:5);
   volumeSize.set(Math.max(1,Math.ceil(size.x/divisor)),Math.max(1,Math.ceil(size.y/divisor)));
   raw.setSize(volumeSize.x,volumeSize.y);filtered.setSize(volumeSize.x,volumeSize.y);
   camera.getWorldPosition(eye);projectionScale.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);clipRange.set(camera.near,camera.far);
   const [near,far]=volumeState.lights,nearMap=near?.shadow?.map?.depthTexture,farMap=far?.shadow?.map?.depthTexture;
   const physics=scatteringParameters(sun?.y??0,atmosphere.weather||0,!!atmosphere.alpine);
   state.active=!!(nearMap&&farMap&&sun&&!atmosphere.under&&physics.power>.002);
   u.lightPower.value=state.active?physics.power*Math.min(2.8,near.intensity||0):0;
   u.density.value=physics.density;u.groundLevel.value=Number.isFinite(atmosphere.groundLevel)?atmosphere.groundLevel:eye.y-2;
   u.time.value=atmosphere.time||0;u.budget.value=budget;
   if(sun)u.sunDirection.value.copy(sun);
   if(near)u.lightColor.value.copy(near.color);
   if(nearMap&&farMap){
     u.shadowNear.value=nearMap;u.shadowFar.value=farMap;
     u.shadowMatrixNear.value.copy(near.shadow.matrix);u.shadowMatrixFar.value.copy(far.shadow.matrix);
   }
   u.lastCascade.value=Math.min(camera.far,volumeState.far);
   u.splitDepth.value=u.lastCascade.value*(volumeState.breaks[0]??.35);
 }};
 return state;
}
