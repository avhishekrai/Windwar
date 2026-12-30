import {whiteveil} from "./waterfallImpact.js";
import * as T from "three";
import {wind,windDirection} from "./weatherUniforms.js";

// Two populations share one draw call: fine drifting aerosol and heavier
// droplets on short ballistic arcs. The origin is the waterline at Whiteveil.
export function impactSpray(clock,light,noise,q){
  const quad=new T.PlaneGeometry(1,1);
  const g=new T.InstancedBufferGeometry();
  g.setIndex(quad.index);
  g.setAttribute("position",quad.attributes.position);
  g.setAttribute("uv",quad.attributes.uv);
  g.instanceCount=[280,420,540,680][q]??420;
  const seeds=new Float32Array(g.instanceCount*4);
  let seed=9823;
  for(let i=0;i<seeds.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    seeds[i]=seed/4294967296;
  }
  g.setAttribute("seed",new T.InstancedBufferAttribute(seeds,4));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{time:clock,light,noise:{value:noise},wind,dir:windDirection,density:{value:420/g.instanceCount}},
    vertexShader:`
      attribute vec4 seed;
      uniform float time,wind,density;
      uniform vec2 dir;
      varying vec2 v;
      varying vec3 life;
      void main(){
        float fine=step(.59,seed.w);
        float span=mix(.55+seed.z*.84,1.9+seed.z*2.4,fine);
        float t=fract(time/span+seed.x);
        float age=t*span;
        float a=seed.y*6.283185;
        float source=fract(seed.x*41.7+seed.z*8.3)*2.-1.;
        vec3 p=vec3(source*7.6,.14,.35+1.8*seed.w);
        p.xz+=vec2(cos(a),.78+.67*sin(a))*age*mix(3.8,1.45,fine);
        p.xz+=dir*wind*age*(.12+fine*.79*t);
        p.y+=mix(4.905*age*(span-age),(.5+seed.w*5.1)*t*(2.-t)+sin(a+age*2.)*.34,fine);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float radius=mix(.045+.11*seed.y,1.4+seed.y+5.*t,fine);
        float fade=smoothstep(0.,.13,t)*(1.-smoothstep(.35,1.,t));
        fade*=smoothstep(.6,5.,-mv.z)*(1.-smoothstep(300.,490.,-mv.z));
        life=vec3(fine,seed.x,fade*mix(.56,.108*density,fine));
        mv.xy+=position.xy*radius*mix(vec2(.72,1.5),vec2(1.54,1.),fine);
        v=uv;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D noise;
      uniform float time,light;
      varying vec2 v;
      varying vec3 life;
      void main(){
        vec2 d=v*2.-1.;
        float mask=max(0.,1.-dot(d,d));
        float swirl=texture2D(noise,v*.61+vec2(life.y,time*.041+life.y*9.)).r;
        float opacity=life.z*mask*mask*mix(1.,.34+1.28*swirl,life.x);
        gl_FragColor=vec4(vec3(.65,.79,.84)*light,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const spray=new T.Mesh(g,mat);
  spray.position.set(whiteveil.x,0,whiteveil.y);
  spray.name="Whiteveil impact spray";
  spray.frustumCulled=false;
  spray.renderOrder=3;
  return spray;
}
