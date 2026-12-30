import * as T from "three";
// Horizon-based ground-truth AO: reconstruct view geometry from the existing
// depth buffer, find both horizons in multiple slices, analytically integrate
// cosine-weighted visible arcs, and denoise/upsample with depth guards.
const vertexShader="varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
export const octaGLSL=`
vec2 encodeOct(vec3 n){
 n/=max(.0001,abs(n.x)+abs(n.y)+abs(n.z));
 vec2 u=n.xy;
 if(n.z<0.)u=(1.-abs(u.yx))*sign(u+vec2(.00001));
 return u*.5+.5;
}
vec3 decodeOct(vec2 p){
 vec2 u=p*2.-1.;vec3 n=vec3(u,1.-abs(u.x)-abs(u.y));
 float t=clamp(-n.z,0.,1.);
 n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);
 return normalize(n);
}`;
export function gtaoFragment(q){
 const slices=q===3?4:3,steps=q===3?4:3;
 return `
varying vec2 v;
uniform sampler2D depth;
uniform vec2 fullSize,clipRange,projectionScale;
uniform float radius,budget,orthographic;
const float PI=3.14159265359;
${octaGLSL}
float distanceAt(vec2 uv){
 float d=texture2D(depth,clamp(uv,vec2(.00001),vec2(.99999))).r;
 return mix(clipRange.x*clipRange.y/(clipRange.y-d*(clipRange.y-clipRange.x)),mix(clipRange.x,clipRange.y,d),orthographic);
}
vec3 reconstructPosition(vec2 uv){
 float d=distanceAt(uv);
 return vec3((uv*2.-1.)/projectionScale*mix(d,1.,orthographic),-d);
}
vec3 reconstructNormal(vec2 uv,vec3 p){
 vec2 t=1./fullSize;
 vec3 l=reconstructPosition(uv-vec2(t.x,0.)),r=reconstructPosition(uv+vec2(t.x,0.));
 vec3 b=reconstructPosition(uv-vec2(0.,t.y)),a=reconstructPosition(uv+vec2(0.,t.y));
 vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p;
 vec3 dy=abs(b.z-p.z)<abs(a.z-p.z)?p-b:a-p;
 vec3 n=cross(dx,dy);
 if(dot(n,n)<1e-16)return vec3(0.,0.,1.);
 n=normalize(n);return dot(n,-p)<0.?-n:n;
}
float integrateArc(float h,float angle){
 return .25*(cos(angle)+2.*h*sin(angle)-cos(2.*h-angle));
}
float horizonSample(vec2 uv,vec3 center,vec3 viewDir,float old){
 if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return old;
 vec3 delta=reconstructPosition(uv)-center;
 float len=length(delta);
 if(len<.025||len>=radius)return old;
 float elevation=dot(delta,viewDir)/len;
 float weight=1.-smoothstep(radius*.44,radius,len);
 return max(old,mix(-1.,elevation,weight));
}
void main(){
 vec3 p=reconstructPosition(v);float d=-p.z;
 if(d>74.){gl_FragColor=vec4(1.,min(d,60000.),.5,.5);return;}
 vec3 n=reconstructNormal(v,p);
 vec3 viewDir=mix(normalize(-p),vec3(0.,0.,1.),orthographic);
 float pixelRadius=clamp(radius*projectionScale.y*fullSize.y*.5/mix(d,1.,orthographic),3.,100.);
 float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float visibility=0.,normalization=0.;
 int sliceCount=budget>1.5?2:${slices};
 int stepCount=budget>1.5?3:${steps};
 for(int i=0;i<${slices};i++){
  if(i>=sliceCount)break;
  float phi=(float(i)+noise*.86)*PI/float(sliceCount);
  vec2 dir=vec2(cos(phi),sin(phi));
  vec3 sliceNormal=normalize(cross(vec3(dir,0.),viewDir));
  vec3 sliceTangent=normalize(cross(viewDir,sliceNormal));
  vec3 projectedNormal=n-sliceNormal*dot(n,sliceNormal);
  float projectedLength=length(projectedNormal);
  if(projectedLength<.001)continue;
  float angle=atan(dot(projectedNormal,sliceTangent),dot(projectedNormal,viewDir));
  float negativeHorizon=-1.,positiveHorizon=-1.;
  for(int j=0;j<${steps};j++){
   if(j>=stepCount)break;
   float f=(float(j)+.68+noise*.26)/float(stepCount);
   f=f*f*.86+.14*f;
   vec2 offset=dir*(pixelRadius*f)/fullSize;
   negativeHorizon=horizonSample(v-offset,p,viewDir,negativeHorizon);
   positiveHorizon=horizonSample(v+offset,p,viewDir,positiveHorizon);
  }
  float hMinus=clamp(-acos(clamp(negativeHorizon,-1.,1.)),angle-PI*.5,angle+PI*.5);
  float hPlus=clamp(acos(clamp(positiveHorizon,-1.,1.)),angle-PI*.5,angle+PI*.5);
  visibility+=projectedLength*max(0.,integrateArc(hMinus,angle)+integrateArc(hPlus,angle));
  normalization+=projectedLength*max(.001,integrateArc(angle-PI*.5,angle)+integrateArc(angle+PI*.5,angle));
 }
 float ao=clamp(visibility/max(.001,normalization),0.,1.);
 ao=mix(ao,1.,smoothstep(42.,74.,d));
 gl_FragColor=vec4(ao,d,encodeOct(n));
}`;
}
export const gtaoDenoiseFragment=`
varying vec2 v;
uniform sampler2D aoInput;
uniform vec2 aoSize;
${octaGLSL}
void main(){
 vec4 c=texture2D(aoInput,v);
 vec3 n=decodeOct(c.ba);float value=c.r*2.,weight=2.;
 for(int i=0;i<8;i++){
  float a=float(i)*.78539816339;
  vec2 delta=vec2(cos(a),sin(a))*1.25/aoSize;
  vec4 s=texture2D(aoInput,clamp(v+delta,.5/aoSize,1.-.5/aoSize));
  float bilateral=exp(-abs(s.g-c.g)/max(.055,c.g*.017))*pow(max(0.,dot(n,decodeOct(s.ba))),6.);
  value+=s.r*bilateral;weight+=bilateral;
 }
 gl_FragColor=vec4(value/weight,c.g,c.ba);
}`;
export const gtaoUpsampleGLSL=`
float gtaoVisibility(vec2 uv,float d){
 vec2 texel=uv*occlusionSize-.5,base=floor(texel),f=fract(texel);
 float visibility=0.,weights=0.;
 for(int i=0;i<4;i++){
  vec2 ij=vec2(float(i%2),float(i/2));
  vec2 suv=clamp((base+ij+.5)/occlusionSize,.5/occlusionSize,1.-.5/occlusionSize);
  vec4 s=texture2D(gtaoMap,suv);
  vec2 w=mix(1.-f,f,ij);
  float weight=w.x*w.y*exp(-abs(s.g-d)/max(.075,d*.016));
  visibility+=s.r*weight;weights+=weight;
 }
 return weights>.001?clamp(visibility/weights,0.,1.):1.;
}`;
export function createGTAO(depth,camera,q){
  const raw=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const filtered=raw.clone(),aoSize=new T.Vector2(),fullSize=new T.Vector2(),projectionScale=new T.Vector2(),clipRange=new T.Vector2();
  const common={vertexShader,depthTest:false,depthWrite:false,toneMapped:false};
  const material=new T.ShaderMaterial({...common,uniforms:{depth:{value:depth},fullSize:{value:fullSize},clipRange:{value:clipRange},projectionScale:{value:projectionScale},radius:{value:q===3?1.45:1.22},budget:{value:0},orthographic:{value:camera.isOrthographicCamera?1:0}},fragmentShader:gtaoFragment(q)});
  const denoise=new T.ShaderMaterial({...common,uniforms:{aoInput:{value:raw.texture},aoSize:{value:aoSize}},fragmentShader:gtaoDenoiseFragment});
  return {raw,filtered,material,denoise,aoSize,resize(size,budget){
    fullSize.copy(size);
    const divisor=budget>=2?3:2;
    aoSize.set(Math.max(1,Math.ceil(size.x/divisor)),Math.max(1,Math.ceil(size.y/divisor)));
    raw.setSize(aoSize.x,aoSize.y);filtered.setSize(aoSize.x,aoSize.y);
    projectionScale.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
    clipRange.set(camera.near,camera.far);material.uniforms.budget.value=budget;
  }};
}
