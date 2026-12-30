
import * as T from "three";
import {wind,windDirection,rainStrength} from "./weatherUniforms.js";
const COUNT=8,SPARKS=24;
const vertex = `
 attribute vec3 flameCenter;
 attribute vec3 flameShape;
 uniform float fireTime,air;uniform vec2 airflow;
 varying vec2 uvFlame;varying float seed;
 #include <fog_pars_vertex>
 void main(){
 vec3 center=(modelMatrix*vec4(flameCenter,1.)).xyz;
 vec3 delta=cameraPosition-center;
 vec3 right=normalize(vec3(delta.z+.0001,0.,-delta.x));
 float t=fireTime;
 float flicker=.90+.11*sin(t*6.4+flameShape.z)+.065*sin(t*13.2+flameShape.z*1.3);
 vec3 p=center+length(modelMatrix[0].xyz)*(right*(position.x*flameShape.x)
 +vec3(airflow.x,0.,airflow.y)*air*.085*position.y*position.y+vec3(0.,position.y*flameShape.y*flicker,0.));
 uvFlame=vec2(position.x+.5,position.y);seed=flameShape.z;
 vec4 mvPosition=viewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`;
const fragment = `
 uniform float fireTime,level,brightness;
 varying vec2 uvFlame;varying float seed;
 #include <fog_pars_fragment>
 float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);}
 float cloud(vec2 p){return .54*n(p)+.28*n(p*2.03+17.)+.12*n(p*4.17+11.)+.06*n(p*8.5);}
 void main(){
 float y=uvFlame.y,x=(uvFlame.x-.5)*2.;
 float t=fireTime;
 vec2 flow=vec2(x*2.3+seed*1.91,y*5.0-t*3.6);
 // Fine, upward-streaming filaments break up the body of each flame.
 float turbulence=cloud(flow);
 float thread=n(vec2(flow.x*5.+turbulence*4.,flow.y*2.-t*2.8));
 turbulence+=.13*(thread-.5);
 float shift=(cloud(vec2(y*4.2-t*2.4,seed+3.1))-.5)*(.15+.90*y);
 float radius=(.72-.57*y)*(.78+.38*n(vec2(seed,t*3.5-y*6.)));
 float body=radius-abs(x-shift)+(turbulence-.5)*(.30+.45*y);
 float edge=smoothstep(-.07,.09,body);
 float fade=smoothstep(0.,.07,y)*(1.-smoothstep(.66,.99,y));
 float holes=smoothstep(.18,.40,turbulence+.22*(1.-y));
 float alpha=clamp(smoothstep(0.,.13,y)*edge*fade*holes*level*.88,0.,.88);
 if(alpha<.008)discard;
 float hot=smoothstep(.03,.48,body)*(1.-smoothstep(.35,.92,y));
 vec3 outer=vec3(1.18,.075,.006);
 vec3 orange=vec3(2.10,.39,.018);
 vec3 yellow=vec3(3.20,1.23,.17);
 vec3 col=mix(outer,orange,smoothstep(.03,.33,body));
 col=mix(col,yellow,hot*(.73+.27*turbulence));
 col*=.75+.36*turbulence+.19*thread;
 col+=vec3(.82,.63,.34)*smoothstep(.6,.96,hot)*smoothstep(.23,.84,thread);
 gl_FragColor=vec4(col*brightness*(1.+.32*hot*hot),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
 }`;
export function makeFlames(root,profile="camp"){
 const handheld=profile==="torch",count=handheld?5:COUNT,sparkCount=handheld?8:SPARKS;
 const brightness=handheld?.58:.86;
 const g=new T.InstancedBufferGeometry();
 g.setAttribute("position",new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));g.setIndex([0,1,2,2,1,3]);
 let centers=[],shapes=[];
 for(let i=0;i<count;i++){
   const a=i*2.39996,r=handheld?(i<2?.075:.13):(i<3?.09:.20);
   centers.push(Math.cos(a)*r,(handheld?.035:.13)+(i%3)*.025,Math.sin(a)*r);
   shapes.push(handheld?(i<2?.44:.26+(i%2)*.05):(i<3?.42:.26+(i%2)*.05),handheld?(i<2?.68+i*.15:.40+(i%3)*.12):(i<3?.77+i*.085:.43+(i%3)*.105),i*2.73+.62);
 }
 g.setAttribute("flameCenter",new T.InstancedBufferAttribute(new Float32Array(centers),3));
 g.setAttribute("flameShape",new T.InstancedBufferAttribute(new Float32Array(shapes),3));
 g.instanceCount=count;g.boundingSphere=new T.Sphere(new T.Vector3(0,.4,0),1.5);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,fog:true,toneMapped:true,
 uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{fireTime:{value:0},air:{value:0},level:{value:1},brightness:{value:brightness}}]),vertexShader:vertex,fragmentShader:fragment});
 material.uniforms.airflow=windDirection;
 const flames=new T.Mesh(g,material);flames.name="Animated turbulent flames";flames.renderOrder=1;root.add(flames);
 const sg=new T.BufferGeometry(),positions=new Float32Array(sparkCount*3),sizes=new Float32Array(sparkCount);
 sg.setAttribute("position",new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));sg.setAttribute("strength",new T.BufferAttribute(sizes,1).setUsage(T.DynamicDrawUsage));
 sg.boundingSphere=new T.Sphere(new T.Vector3(0,1.1,0),3);
 const sm=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:true,
 uniforms:{sparkScale:{value:handheld?.55:1}},vertexShader:`uniform float sparkScale;attribute float strength;varying float heat;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;heat=strength;gl_PointSize=clamp(sparkScale*(8.+8.*strength)/max(-mv.z,.4),.75,4.*sparkScale);}`,
 fragmentShader:`varying float heat;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.08,1.,r))*heat;gl_FragColor=vec4(3.8,.78,.055,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const sparks=new T.Points(sg,sm);sparks.name="Rising campfire sparks";sparks.renderOrder=2;root.add(sparks);
 function update(t,lit){
  flames.visible=sparks.visible=lit;material.uniforms.fireTime.value=t;material.uniforms.air.value=wind.value;material.uniforms.level.value=.97-rainStrength.value*.16;
  if(!lit)return;
  for(let i=0;i<sparkCount;i++){
    const h=(t*(.34+(i%5)*.065)+i*.381966)%1,a=i*2.39996;
    positions[i*3]=Math.cos(a)*(.13+h*.38)+h*h*wind.value*.33*windDirection.value.x;
    positions[i*3+1]=(handheld?.19:.29)+h*(handheld?1.02+(i%3)*.16:1.3+(i%4)*.2);
    positions[i*3+2]=Math.sin(a)*(.13+h*.29)+h*h*wind.value*.33*windDirection.value.y+Math.sin(t*1.2+i)*h*.13;
    sizes[i]=Math.sin(h*Math.PI)*(.38+(i%5)*.10)*(1-h*.36)*(handheld?.60:1);
  }
  sg.attributes.position.needsUpdate=true;sg.attributes.strength.needsUpdate=true;
 }
 return {flames,sparks,update};
}
