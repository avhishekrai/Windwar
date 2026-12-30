import * as T from "three";
import {createGTAO,gtaoUpsampleGLSL} from "./gtao.js";
import {createVolumetric,volumeUpsampleGLSL} from "./volumetric.js";
import {createWideBloom,bloomPrefilterGLSL} from "./bloom.js";

// Linear HDR scene, low-resolution light scattering/bloom, and full-resolution depth AO.
export function pipeline(renderer, scene, camera, q, sun, atmosphereState = {}) {
  const direct = () => renderer.render(scene, camera);
  if (q === 0 || !renderer.extensions.has("EXT_color_buffer_float")) return direct;
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType, samples: 0,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const gtao=q>=2?createGTAO(target.depthTexture,camera,q):null;
  const volume=q>=2&&atmosphereState.volume?.lights?.length>=2?createVolumetric(target.depthTexture,camera,q,atmosphereState.volume):null;
  const lightA = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const lightB = lightA.clone();
  const wideBloom=q>=2?createWideBloom(lightA.texture):null;
  const size = new T.Vector2(), outputSize=new T.Vector2(), lightSize = new T.Vector2();
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const lighting = new T.ShaderMaterial({
    uniforms:{
      hdr:{value:target.texture}, depth:{value:target.depthTexture},
      sunUV:{value:new T.Vector2(.5,.5)}, sunPower:{value:0},
      sourceTexel:{value:new T.Vector2(1,1)},bloomThreshold:{value:1.05},bloomKnee:{value:.42},
      clipRange:{value:new T.Vector2(camera.near,camera.far)}, budget:{value:0}
    },
    vertexShader, depthTest:false, depthWrite:false, toneMapped:false,
    fragmentShader:`varying vec2 v;
uniform sampler2D hdr,depth;
uniform vec2 sunUV,clipRange;
uniform float sunPower,budget,bloomThreshold,bloomKnee;uniform vec2 sourceTexel;
${bloomPrefilterGLSL}
float distAt(vec2 p){float z=texture2D(depth,p).r;return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));}
void main(){
 vec3 c=texture2D(hdr,v).rgb;
 vec3 bright=bloomExtract(hdr,v,sourceTexel,bloomThreshold,bloomKnee);
 float rays=0.;
 if(sunPower>.002){
  vec2 delta=sunUV-v;
  float localD=distAt(v);
  float steps=budget>1.5?8.:16.;
  for(int i=0;i<16;i++){
   if(float(i)>=steps)break;
   float t=(float(i)+.5)/steps;
   vec2 p=v+delta*t;
   float z=texture2D(depth,clamp(p,vec2(.002),vec2(.998))).r;
   float sky=smoothstep(.9985,.99992,z);
   vec3 s=texture2D(hdr,clamp(p,vec2(.002),vec2(.998))).rgb;
   float lum=dot(s,vec3(.2126,.7152,.0722));
   rays+=sky*smoothstep(.07,.72,lum)*(1.-t*.45);
  }
  rays=rays/steps*sunPower*exp(-dot(delta,delta)*2.4)*smoothstep(2.,68.,localD);
 }
 gl_FragColor=vec4(bright,rays);
}`,
  });
  const blur = new T.ShaderMaterial({
    uniforms:{source:{value:lightA.texture}, direction:{value:new T.Vector2()}},
    vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`varying vec2 v;uniform sampler2D source;uniform vec2 direction;
void main(){vec4 c=texture2D(source,v)*.227027;
 c+=(texture2D(source,v+direction*1.384615)+texture2D(source,v-direction*1.384615))*.316216;
 c+=(texture2D(source,v+direction*3.230769)+texture2D(source,v-direction*3.230769))*.070270;
 gl_FragColor=c;}`,
  });
  const final = new T.ShaderMaterial({
    uniforms: {
      hdr: { value: target.texture }, depth: { value: target.depthTexture },
      effects:{value:lightA.texture}, size: { value: size },
      clipRange: { value: new T.Vector2(camera.near, camera.far) },
      sunTint:{value:new T.Vector3(1,.83,.61)}, aoStrength:{value:q===1?.034:q===2?.65:.78},
      gtaoMap:{value:gtao?.filtered.texture??lightA.texture},occlusionSize:{value:gtao?.aoSize??lightSize},
      volumeActive:{value:0},volumeMap:{value:volume?.filtered.texture??lightA.texture},volumeSize:{value:volume?.volumeSize??lightSize},
      bloomStrength:{value:q===1?.12:q===2?.20:.24},wideBloom:{value:wideBloom?.target.texture??lightA.texture},wideStrength:{value:q===3?.16:.12}, sharpen:{value:q===3?.24:.14}, budget:{value:0}
    },
    vertexShader,depthTest:false,depthWrite:false,
    fragmentShader:`varying vec2 v;
uniform sampler2D hdr,depth,effects,gtaoMap,wideBloom;
uniform vec2 occlusionSize;
uniform vec2 size,clipRange;
uniform vec3 sunTint;
uniform float aoStrength,bloomStrength,wideStrength,sharpen,budget,volumeActive;
float distanceAt(vec2 p){
 float z=texture2D(depth,p).r;
 return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));}
${gtao?gtaoUpsampleGLSL:""}
${volume?volumeUpsampleGLSL:""}
void main(){
 // Edge-aware subpixel AA on the HDR view, without expensive MSAA resolve.
 vec3 rgb=texture2D(hdr,v).rgb;
 vec2 px=1./size;
 vec3 n=texture2D(hdr,v+vec2(0.,px.y)).rgb,ss=texture2D(hdr,v-vec2(0.,px.y)).rgb;
 vec3 e=texture2D(hdr,v+vec2(px.x,0.)).rgb,w=texture2D(hdr,v-vec2(px.x,0.)).rgb;
 const vec3 lum=vec3(.2126,.7152,.0722);
 float l=dot(rgb,lum),ln=dot(n,lum),ls=dot(ss,lum),le=dot(e,lum),lw=dot(w,lum);
 float low=min(l,min(min(ln,ls),min(le,lw))), high=max(l,max(max(ln,ls),max(le,lw)));
 float center=distanceAt(v),occlusion=0.;
 // Avoid softening genuine color/normal-map detail. Smooth only geometric edges.
 float depthEdge=max(abs(center-distanceAt(v+vec2(0.,px.y))),abs(center-distanceAt(v+vec2(px.x,0.))));
 bool silhouette=depthEdge>max(.045,center*.025);
 if(silhouette && high-low>max(.026,high*.13)){
   float vertical=abs(ln+ls-2.*l), horizontal=abs(le+lw-2.*l);
   vec3 edge=vertical>horizontal?(n+ss)*.5:(e+w)*.5;
   rgb=mix(rgb,edge,.18);
 }else{
   // Bounded contrast-adaptive detail recovery, no halos or bright seam sparkle.
   vec3 avg=(n+ss+e+w)*.25;
   vec3 lo=min(rgb,min(min(n,ss),min(e,w))),hi=max(rgb,max(max(n,ss),max(e,w)));
   float contrast=clamp((high-low)/max(.035,high),0.,1.);
   rgb=clamp(rgb+(rgb-avg)*sharpen*(1.-.55*contrast),lo,hi);
 }
 ${gtao?`float aoVisibility=center<76.?gtaoVisibility(v,center):1.;
 rgb*=1.-min(.44,aoStrength*(1.-aoVisibility));`:` if(center<200.){
 float phase=1.19998;
 vec2 sampleDir=vec2(cos(phase),sin(phase));
 const mat2 advance=mat2(-.7373689,.6754903,-.6754903,-.7373689);
 float aoSteps=budget>1.5?4.:8.;
 for(int i=0;i<8;i++){
  if(float(i)>=aoSteps)break;
  float j=(float(i)+.5)*8./aoSteps;
  vec2 dir=sampleDir/size;
  sampleDir=advance*sampleDir;
  float dz=center-distanceAt(clamp(v+dir*j*clamp(16./max(center,.1),.55,2.3),vec2(0.),vec2(1.)));
  occlusion+=smoothstep(.02,.28,dz)*(1.-smoothstep(.4,1.5,dz));
 }
 }
 float ao=(1.-smoothstep(80.,200.,center))*occlusion*(budget>1.5?2.:1.);
 rgb*=1.-min(.42,aoStrength*ao);
`}
 ${volume?"if(volumeActive>.5)rgb+=volumetricInscatter(v,center);":""}
 vec4 light=texture2D(effects,v);
 // Suppress glare leaking from the sky through thin leaf silhouettes.
 float veil=mix(.29,1.,smoothstep(95.,420.,center));
 rgb+=(light.rgb*bloomStrength+sunTint*light.a*.29)*veil;
 ${wideBloom?"rgb+=texture2D(wideBloom,v).rgb*wideStrength*veil;":""}
 rgb*=1.-.14*dot(v-.5,v-.5);
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), lighting);
  quad.frustumCulled=false;
  const projected=new T.Vector3(), direction=new T.Vector3();
  const pass=(material, destination)=>{quad.material=material;renderer.setRenderTarget(destination);renderer.render(quad,view);};
  return ()=>{
    renderer.getDrawingBufferSize(outputSize);
    const ratio=T.MathUtils.clamp(atmosphereState.renderScale??1,.35,1);
    size.set(Math.max(1,Math.round(outputSize.x*ratio)),Math.max(1,Math.round(outputSize.y*ratio)));
    target.setSize(size.x,size.y);
    const budget=atmosphereState.load||0;
    lighting.uniforms.budget.value=final.uniforms.budget.value=budget;
    final.uniforms.sharpen.value=(q===3?.23:.14)+(1-ratio)*.65;
    const divisor=(q===1?4:3)+(budget>=2?1:0);
    lightSize.set(Math.max(1,Math.ceil(size.x/divisor)),Math.max(1,Math.ceil(size.y/divisor)));
    lightA.setSize(lightSize.x,lightSize.y); lightB.setSize(lightSize.x,lightSize.y);
    lighting.uniforms.sourceTexel.value.set(1/size.x,1/size.y);
    lighting.uniforms.bloomThreshold.value=.83+.32*T.MathUtils.smoothstep(sun?.y??.5,.02,.50);
    final.uniforms.bloomStrength.value=(q===1?.12:q===2?.20:.24)*(atmosphereState.under?.55:1);
    final.uniforms.wideStrength.value=(q===3?.16:.12)*(atmosphereState.under?.5:1);
    const original=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    direct();
    if(volume){
      volume.resize(size,atmosphereState,sun);
      final.uniforms.volumeActive.value=Number(volume.active);
      if(volume.active){pass(volume.material,volume.raw);pass(volume.denoise,volume.filtered);}
      if(renderer.domElement){renderer.domElement.dataset.volumetricLighting=volume.active?"active":"inactive";renderer.domElement.dataset.volumeSize=volume.raw.width+"x"+volume.raw.height;}
    }
    if(gtao){
      gtao.resize(size,budget);
      pass(gtao.material,gtao.raw);pass(gtao.denoise,gtao.filtered);
      final.uniforms.aoStrength.value=(q===3?.78:.65)*(atmosphereState.under?.42:1);
    }
    if(sun){
      camera.getWorldDirection(direction);
      projected.copy(camera.position).addScaledVector(sun, 1000).project(camera);
      lighting.uniforms.sunUV.value.set(projected.x*.5+.5,projected.y*.5+.5);
      const facing=T.MathUtils.smoothstep(direction.dot(sun),0.05,.4);
      const edge=T.MathUtils.smoothstep(Math.max(Math.abs(projected.x),Math.abs(projected.y)),1,2);
      const weather=atmosphereState.weather||0;
      lighting.uniforms.sunPower.value=T.MathUtils.smoothstep(sun.y,.015,.19)*facing*(1-edge)*(1-weather*.88)*(q===1?.70:(volume?.active?.24:1))*Number(!atmosphereState.under);
      final.uniforms.sunTint.value.set(1,.62+.26*T.MathUtils.smoothstep(sun.y,.08,.55),.35+.4*T.MathUtils.smoothstep(sun.y,.08,.55));
    }
    pass(lighting,lightA);
    blur.uniforms.source.value=lightA.texture;
    blur.uniforms.direction.value.set(1.65/lightSize.x,0);
    pass(blur,lightB);
    blur.uniforms.source.value=lightB.texture;
    blur.uniforms.direction.value.set(0,1.65/lightSize.y);
    pass(blur,lightA);
    if(wideBloom){wideBloom.resize(lightSize);pass(wideBloom.material,wideBloom.target);}
    if(renderer.domElement)renderer.domElement.dataset.bloom=wideBloom?"multiscale":"soft-knee";
    pass(final,original);
  };
}
