import * as T from "three";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function bloomPrefilter(rgb,threshold=1.05,knee=.42){
 const max=Math.max(...rgb),lum=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2],brightness=Math.max(lum,max*.64);
 let soft=clamp(brightness-threshold+knee,0,2*knee);soft=soft*soft/(4*knee+.0001);
 const contribution=Math.max(soft,brightness-threshold)/Math.max(brightness,.0001);
 return rgb.map(c=>c*contribution*Math.min(1,8/Math.max(max,.0001)));
}
export const bloomPrefilterGLSL=`
vec3 bloomPrefilter(vec3 color,float threshold,float knee){
 float peak=max(color.r,max(color.g,color.b));
 float brightness=max(dot(color,vec3(.2126,.7152,.0722)),peak*.64);
 float soft=clamp(brightness-threshold+knee,0.,knee*2.);
 soft=soft*soft/(4.*knee+.0001);
 float contribution=max(soft,brightness-threshold)/max(brightness,.0001);
 return color*contribution*min(1.,8./max(peak,.0001));
}
vec3 bloomExtract(sampler2D hdrMap,vec2 uv,vec2 texel,float threshold,float knee){
 // Soft-knee HDR extraction before tone mapping; 5 taps keep tiny embers
 // from disappearing as the scene is downsampled.
 vec3 center=bloomPrefilter(texture2D(hdrMap,uv).rgb,threshold,knee);
 vec3 a=bloomPrefilter(texture2D(hdrMap,uv+texel*vec2(1.,1.)).rgb,threshold,knee);
 vec3 b=bloomPrefilter(texture2D(hdrMap,uv+texel*vec2(-1.,1.)).rgb,threshold,knee);
 vec3 c=bloomPrefilter(texture2D(hdrMap,uv+texel*vec2(1.,-1.)).rgb,threshold,knee);
 vec3 d=bloomPrefilter(texture2D(hdrMap,uv-texel).rgb,threshold,knee);
 return center*.36+(a+b+c+d)*.16;
}
`;
const vertexShader="varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
export const wideBloomGLSL=`
varying vec2 v;
uniform sampler2D source;
uniform vec2 sourceTexel;
vec3 fetchBloom(vec2 d){return texture2D(source,clamp(v+d*sourceTexel,vec2(0.),vec2(1.))).rgb;}
void main(){
 vec3 c=fetchBloom(vec2(0.))*.18;
 c+=(fetchBloom(vec2(2.2,0.))+fetchBloom(vec2(-2.2,0.))+fetchBloom(vec2(0.,2.2))+fetchBloom(vec2(0.,-2.2)))*.11;
 c+=(fetchBloom(vec2(3.8,3.8))+fetchBloom(vec2(-3.8,3.8))+fetchBloom(vec2(3.8,-3.8))+fetchBloom(vec2(-3.8,-3.8)))*.065;
 c+=(fetchBloom(vec2(6.4,0.))+fetchBloom(vec2(-6.4,0.))+fetchBloom(vec2(0.,6.4))+fetchBloom(vec2(0.,-6.4)))*.03;
 gl_FragColor=vec4(c,0.);
}
`;
export function createWideBloom(source){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const texel=new T.Vector2(1,1);
 const material=new T.ShaderMaterial({uniforms:{source:{value:source},sourceTexel:{value:texel}},vertexShader,fragmentShader:wideBloomGLSL,depthTest:false,depthWrite:false,toneMapped:false});
 return {target,material,resize(lightSize){target.setSize(Math.max(1,Math.ceil(lightSize.x/2)),Math.max(1,Math.ceil(lightSize.y/2)));texel.set(1/lightSize.x,1/lightSize.y);}};
}
