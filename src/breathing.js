
import * as T from "three";
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
export const breathNames=["ChestBreathing","AbdomenBreathing"];
export function installBreathingMorphs(geo,bones){
 const p=geo.attributes.position,ids=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;
 const torso=new Set(bones.map((b,i)=>/^(?:mixamorig)?(?:Hips|Spine[12]?)$/.test(b.name)?i:-1).filter(i=>i>=0));
 const a=new Float32Array(p.count*3),b=new Float32Array(p.count*3);
 let count=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(y<1.01||y>1.56||Math.abs(x)>.244)continue;
  let weight=0;for(let j=0;j<4;j++)if(torso.has(ids.array[i*4+j]))weight+=weights.array[i*4+j];
  const sides=1-smooth(.158,.244,Math.abs(x)),body=sides*smooth(.40,.90,weight);
  if(body<.001)continue;
  const chest=body*smooth(1.19,1.32,y)*(1-smooth(1.44,1.56,y));
  const abdomen=body*smooth(1.01,1.12,y)*(1-smooth(1.23,1.34,y));
  const front=smooth(-.035,.073,z);
  a[i*3]=chest*.0095*Math.tanh(x/.10);
  a[i*3+1]=chest*.008*smooth(1.27,1.43,y);
  a[i*3+2]=chest*(.020*front-.0042*(1-front));
  b[i*3]=abdomen*.0042*Math.tanh(x/.10);
  b[i*3+1]=abdomen*.0024;
  b[i*3+2]=abdomen*(.0155*front-.003*(1-front));
  if(chest+abdomen>.01)count++;
 }
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position??=[];
 for(const [name,arr] of [[breathNames[0],a],[breathNames[1],b]]){const morph=new T.BufferAttribute(arr,3);morph.name=name;geo.morphAttributes.position.push(morph);}
 return count;
}
const wave=(p)=>{p=(p%1+1)%1;return p<.40?.5-.5*Math.cos(Math.PI*p/.40):.5+.5*Math.cos(Math.PI*(p-.40)/.60);};
export function makeBreathingAnimator(mesh){
 const ids=mesh.morphTargetDictionary,weights=mesh.morphTargetInfluences;
 let phase=.12,rate=.24,load=0,hold=1;
 function update(dt,state={}){
  dt=Math.max(0,Math.min(.10,dt||0));
  const exertion=state.swim?.92:state.fast&&state.moving?1:state.rowing?.54:state.moving?.30:0;
  const alert=state.threat?.45:state.aim?.18:0;
  const target=Math.max(exertion,alert);
  load=T.MathUtils.damp(load,target,target>load?1.25:.32,dt);
  rate=T.MathUtils.damp(rate,.245+load*.40,1.8,dt);phase=(phase+rate*dt)%1;
  hold=T.MathUtils.damp(hold,state.hit>.25?.52:1,5,dt);
  const chest=(.055+wave(phase)*(.32+.60*load))*hold;
  const belly=(.035+wave(phase-.075)*(.36+.36*load))*hold;
  weights[ids.ChestBreathing]=clamp(chest);weights[ids.AbdomenBreathing]=clamp(belly);
 }
 return {update,get rate(){return rate;},get load(){return load;},get chest(){return weights[ids.ChestBreathing]},get abdomen(){return weights[ids.AbdomenBreathing]}};
}
