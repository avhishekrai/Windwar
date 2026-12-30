import * as T from "three";
import {random,trail,waterLevel} from "./land.js";
import {forestSite,shrineClear,harvestClear} from "./valleyMap.js";
import {cityLot} from "./district.js";
import {weatherRoofField} from "./roofWeather.js";
import {snowLiftAt} from "./snowAccumulation.js";
import {wind,windDirection} from "./weatherUniforms.js";
export const particleKinds={dust:0,snow:1,splash:2,leaf:3,pollen:4,breath:5};
const K=particleKinds;
const palettes=[
 [.43,.31,.19], [.78,.88,.96], [.69,.83,.90], [.43,.32,.11], [1,.85,.49], [.74,.85,.92]
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Fixed-capacity dense pool. Slots are recycled in-place; no particle meshes
// or per-frame object allocation, and all effects share one instanced draw.
export class ParticlePool{
 constructor(capacity){
  this.capacity=capacity;this.count=0;
  this.p=new Float32Array(capacity*3);this.v=new Float32Array(capacity*3);
  this.age=new Float32Array(capacity);this.life=new Float32Array(capacity);
  this.size=new Float32Array(capacity);this.growth=new Float32Array(capacity);
  this.angle=new Float32Array(capacity);this.spin=new Float32Array(capacity);
  this.opacity=new Float32Array(capacity);this.kind=new Uint8Array(capacity);
  this.color=new Float32Array(capacity*3);this.floor=new Float32Array(capacity);
  this.emitted=new Uint32Array(6);
 }
 emit({kind,x,y,z,vx=0,vy=0,vz=0,life=1,size=.06,growth=0,angle=0,spin=0,opacity=.5,floor=-Infinity,tone=1}){
  if(this.count>=this.capacity||!Number.isFinite(x+y+z)||life<=0)return false;
  const i=this.count++,k=i*3,c=palettes[kind];
  this.p.set([x,y,z],k);this.v.set([vx,vy,vz],k);
  this.age[i]=0;this.life[i]=life;this.kind[i]=kind;
  this.size[i]=size;this.growth[i]=growth;this.angle[i]=angle;this.spin[i]=spin;
  this.opacity[i]=opacity;this.floor[i]=floor;
  this.color[k]=c[0]*tone;this.color[k+1]=c[1]*tone;this.color[k+2]=c[2]*tone;this.emitted[kind]++;
  return true;
 }
 remove(i){
  const last=--this.count;if(i===last)return;
  for(const a of [this.age,this.life,this.kind,this.size,this.growth,this.angle,this.spin,this.opacity,this.floor])a[i]=a[last];
  for(const a of [this.p,this.v,this.color]){a[i*3]=a[last*3];a[i*3+1]=a[last*3+1];a[i*3+2]=a[last*3+2];}
 }
 update(dt,wx,wz,center){
  if(dt<=0)return;
  dt=Math.min(.12,dt);
  for(let i=this.count-1;i>=0;i--){
    const k=i*3,type=this.kind[i];this.age[i]+=dt;
    if(this.age[i]>=this.life[i]||(this.p[k]-center.x)**2+(this.p[k+2]-center.z)**2>46**2){this.remove(i);continue;}
    const drifting=type===K.leaf||type===K.pollen||type===K.breath;
    const gravity=type===K.splash?8.3:type===K.snow?1.65:type===K.leaf?.22:type===K.dust?-.04:0;
    const drag=Math.exp(-dt*(type===K.splash?.5:type===K.snow?2.8:1.35));
    this.v[k]=this.v[k]*drag+wx*dt*(drifting?.82:.35);
    this.v[k+2]=this.v[k+2]*drag+wz*dt*(drifting?.82:.35);
    this.v[k+1]=this.v[k+1]*drag-gravity*dt;
    this.p[k]+=this.v[k]*dt;this.p[k+1]+=this.v[k+1]*dt;this.p[k+2]+=this.v[k+2]*dt;
    this.angle[i]+=this.spin[i]*dt;
    if((type===K.splash||type===K.snow||type===K.leaf)&&this.p[k+1]<this.floor[i]){this.remove(i);continue;}
    if(type===K.dust)this.p[k+1]=Math.max(this.floor[i]+.02,this.p[k+1]);
  }
 }
 counts(){const n=[0,0,0,0,0,0];for(let i=0;i<this.count;i++)n[this.kind[i]]++;return n;}
}
function particleMesh(scene,capacity){
 const g=new T.InstancedBufferGeometry();
 g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 g.setIndex([0,1,2,2,1,3]);
 const attribute=(name,n)=>{const a=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a;};
 const center=attribute("particleCenter",3),look=attribute("particleLook",4),color=attribute("particleColor",4);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
 vertexShader:`attribute vec3 particleCenter;attribute vec4 particleLook,particleColor;
 varying vec2 uvLocal;varying vec4 tint;varying float kind,age;
 void main(){
  vec4 p=viewMatrix*vec4(particleCenter,1.);float c=cos(particleLook.y),s=sin(particleLook.y);
  kind=particleLook.z;age=particleLook.w;uvLocal=position.xy;tint=particleColor;
  vec2 aspect=kind>2.5&&kind<3.5?vec2(.60,1.):kind>1.5&&kind<2.5?vec2(.52,1.25):vec2(1.);
  vec2 offset=mat2(c,s,-s,c)*(position.xy*aspect)*particleLook.x;
  p.xy+=offset;tint.a*=smoothstep(.20,.65,-p.z)*(1.-smoothstep(23.,40.,-p.z));
  gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`varying vec2 uvLocal;varying vec4 tint;varying float kind,age;
 void main(){
  vec2 p=uvLocal;float r=length(p),shape;
  vec3 rgb=tint.rgb;
  if(kind>2.5&&kind<3.5){
    float width=(1.-abs(p.y))*.91+.055;
    shape=(1.-smoothstep(width-.12,width,abs(p.x+.09*sin(p.y*4.))))*(1.-smoothstep(.91,1.,abs(p.y)));
    rgb*=.78+.22*exp(-abs(p.x)*12.)+.12*sin(p.y*15.+p.x*4.);
  }else if(kind>1.5&&kind<2.5){
    shape=(1.-smoothstep(.34,1.,r));rgb*=.86+.13*max(0.,p.y);
  }else{
    float wobble=.075*sin(p.x*8.+p.y*6.+age*5.)+.055*sin(p.y*12.-p.x*5.);
    shape=exp(-r*r*3.5)*(1.-smoothstep(.63,1.,r+wobble));
    if(kind<.5||kind>4.5)shape*=.76+.24*sin(p.x*8.-p.y*7.+age*5.);
  }
  float fade=smoothstep(0.,.10,age)*(1.-smoothstep(.42,1.,age));
  gl_FragColor=vec4(rgb,clamp(tint.a*shape*fade,0.,.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(g,mat);mesh.name="Windward instanced environmental particles";mesh.frustumCulled=false;mesh.layers.set(1);mesh.renderOrder=14;scene.add(mesh);g.instanceCount=0;
 return {mesh,upload(pool){
   for(let i=0;i<pool.count;i++){
     const t=pool.age[i]/pool.life[i],k=i*3;
     center.setXYZ(i,pool.p[k],pool.p[k+1],pool.p[k+2]);
     look.setXYZW(i,pool.size[i]+pool.growth[i]*t,pool.angle[i],pool.kind[i],t);
     color.setXYZW(i,pool.color[k],pool.color[k+1],pool.color[k+2],pool.opacity[i]);
   }
   g.instanceCount=pool.count;mesh.visible=pool.count>0;
   for(const a of [center,look,color]){a.clearUpdateRanges();a.addUpdateRange(0,pool.count*a.itemSize);a.needsUpdate=true;}
 }};
}
export function createEnvironmentParticles(world,hero,q){
 const pool=new ParticlePool([220,400,680,960][q]),render=particleMesh(world.scene,pool.capacity),r=random(481203);
 const last=new T.Vector3(Infinity,0,0),ankle=new T.Vector3(),toe=new T.Vector3(),head=new T.Vector3(),forward=new T.Vector3();
 const contact={l:false,r:false};
 let distance=0,side="l",wasGrounded=true,footCooldown=0,ambient=0,leafTime=0,breathTime=0,phase=.0;
 function burst(x,y,z,type,fast,heading,landing=false){
   const count=Math.round((type===K.dust?[2,3,4,5][q]:[5,7,10,13][q])*(fast?1.4:1)*(landing?1.65:1));
   const splash=type===K.splash,snow=type===K.snow,leaf=type===K.leaf;
   for(let i=0;i<count;i++){
     const a=r()*Math.PI*2,speed=(.10+r()*.46)*(fast?1.45:1)*(splash?2.1:1);
     pool.emit({kind:type,x:x+(r()-.5)*.12,y:y+.035+r()*.035,z:z+(r()-.5)*.12,
       vx:Math.cos(a)*speed+Math.sin(heading)*.14,vy:splash?.46+r()*.86:snow?.22+r()*.49:leaf?.18+r()*.32:.035+r()*.20,
       vz:Math.sin(a)*speed+Math.cos(heading)*.14,life:splash?.32+r()*.26:snow?.45+r()*.66:leaf?.62+r()*.8:.30+r()*.34,
       size:splash?.012+r()*.019:snow?.025+r()*.026:leaf?.022+r()*.032:.023+r()*.031,
       growth:splash?.009:snow?.075:leaf?.0:.055,angle:a,spin:(r()-.5)*(leaf?6:2),
       opacity:splash?.54:snow?.58:leaf?.65:.14,floor:y-.035,tone:.81+r()*.30});
   }
 }
 function footEvent(p,state,which,roof,weather,landing){
   const heading=state.moveAz??state.az??0;
   const bone=hero.boneByName["foot_"+which],ball=hero.boneByName["ball_"+which];
   if(bone){bone.getWorldPosition(ankle);if(ball){ball.getWorldPosition(toe);ankle.lerp(toe,.42);}}
   else ankle.set(p.x+(which==="l"?-.12:.12)*Math.cos(heading),p.y,p.z);
   if(Math.hypot(ankle.x-p.x,ankle.z-p.z)>.8)ankle.copy(p);
   const h=world.sample(ankle.x,ankle.z).h,level=waterLevel(ankle.x,ankle.z);
   if(roof.below(ankle.x,h+.2,ankle.z)||world.campCovered?.(ankle.x,ankle.z,h+.2))return;
   if(Math.abs(p.y-h)>.65)return; // no dust through decks, floors or airborne feet
   const depth=world.snowDepth||0;
   let type,y=h;
   if(h<level-.035&&p.y<level+.23){type=K.splash;y=level;}
   else if(depth>.013){type=K.snow;y=h+snowLiftAt({x:ankle.x,y:h,z:ankle.z},1);}
   else if(shrineClear(ankle.x,ankle.z)||harvestClear(ankle.x,ankle.z)||cityLot(ankle.x,ankle.z))return;
   else if(weather>.63){type=K.splash;}
   else if(world.alpineTrek||Math.abs(ankle.x-trail(ankle.z))<2.1){type=K.dust;}
   else return; // grass and meadow do not spawn a cartoon leaf trail
   burst(ankle.x,y,ankle.z,type,!!state.fast,heading,landing);
 }
 function tick(p,state,dt,conditions={}){
   const {weather=0,day=1,cold=0,active=true,boat=false,load=0,sleep=false,climb=false}=conditions;
   const wx=windDirection.value.x*wind.value,wz=windDirection.value.y*wind.value;
   if(!dt){return pool.counts();}
   const roof=weatherRoofField(world,p.x,p.z,20);
   const moved=last.distanceTo(p);last.copy(p);
   if(moved>5||!active){distance=0;contact.l=contact.r=false;wasGrounded=state.grounded;}
   else distance+=Math.min(1,moved);
   footCooldown=Math.max(0,footCooldown-dt);
   if(active&&!boat&&!state.swim&&!climb&&!sleep){
     let landed=state.grounded&&!wasGrounded,which=null;
     if(state.grounded&&(state.moving||landed)){
       for(const s of ["l","r"]){
         const bone=hero.boneByName["foot_"+s];if(!bone)continue;
         bone.getWorldPosition(ankle);const ground=world.sample(ankle.x,ankle.z).h;
         const touching=ankle.y-ground<.19&&ankle.y-ground>-.20;
         if(touching&&!contact[s]&&distance>.24&&footCooldown<=0)which=s;
         contact[s]=touching;
       }
       const stride=state.fast?1.22:.69;
       if(landed||which||distance>=stride){
         footEvent(p,state,which||side,roof,weather,landed);
         side=(which||side)==="l"?"r":"l";distance=0;footCooldown=.19;
       }
     }else{contact.l=contact.r=false;distance=0;}
   }
   wasGrounded=state.grounded;
   // Ambient leaves and pollen spawn into world space, not a moving
   // camera-centered cloud. Rain and roofs suppress outdoor emissions.
   if(active&&!world.alpineTrek&&!boat&&!state.swim&&!roof.below(p.x,p.y+1,p.z)&&weather<.74){
     leafTime+=dt*(load>=2?.65:1);
     ambient+=dt*(load>=2?.65:1);
     if(leafTime>Math.max(.25,.95-wind.value*.24)){
       leafTime=0;const a=r()*Math.PI*2,d=3+r()*14,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
       const h=world.sample(x,z).h,y=h+2+r()*4;
       if(forestSite(x,z,h)&&!shrineClear(x,z)&&!cityLot(x,z)&&!roof.below(x,y,z)){
         pool.emit({kind:K.leaf,x,y,z,vx:wx*.3,vy:-.12-r()*.15,vz:wz*.3,life:3+r()*4,size:.045+r()*.045,angle:r()*6.28,spin:(r()-.5)*4,opacity:.66,floor:h+.03,tone:.65+r()*.6});
       }
     }
     if(day>.27&&weather<.58&&ambient>.09*(q===0?2:1)){
       ambient=0;const a=r()*6.28,d=2+r()*15,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d,h=world.sample(x,z).h,y=h+.45+r()*2.3;
       if(h>0&&!roof.below(x,y,z)&&!world.campCovered?.(x,z,y))pool.emit({kind:K.pollen,x,y,z,vy:(r()-.5)*.06,life:3+r()*3.4,size:.012+r()*.014,opacity:.40,angle:r()*6.28,tone:.7+r()*.3});
     }
   }
   phase=(phase+dt*.245)%1;
   const breathingPhase=hero.visual?.breathing?.phase??phase;
   if(active&&cold>.40&&!sleep&&!climb&&!state.swim&&!boat&&breathingPhase>.41&&breathingPhase<.88&&hero.boneByName.head){
     breathTime+=dt;
     if(breathTime>.105){breathTime=0;hero.boneByName.head.getWorldPosition(head);
       forward.set(0,0,1).applyQuaternion(hero.root.quaternion).normalize();
       const strength=clamp((cold-.35)*1.8,.08,.8);
       for(let i=0;i<2;i++)pool.emit({kind:K.breath,x:head.x+forward.x*.105+(r()-.5)*.018,y:head.y-.025,z:head.z+forward.z*.105+(r()-.5)*.018,vx:forward.x*(.23+r()*.16),vy:.035+r()*.05,vz:forward.z*(.23+r()*.16),life:.65+r()*.3,size:.033+r()*.02,growth:.10+r()*.065,opacity:strength*.41,angle:r()*6.28,spin:.3,tone:.91+r()*.09});
     }
   }else breathTime=0;
   pool.update(dt,wx,wz,p);render.upload(pool);return pool.counts();
 }
 return {tick,pool,mesh:render.mesh};
}
