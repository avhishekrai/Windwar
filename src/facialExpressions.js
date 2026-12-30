
import * as T from "three";
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const band=(v,center,core,outer)=>1-smooth(core,outer,Math.abs(v-center));
const ellipse=(x,y,cx,cy,rx,ry)=>1-smooth(.35,1,Math.hypot((x-cx)/rx,(y-cy)/ry));
export const faceNames=["blink","focus","alert","effort","pain","relief","cold","pant"];
// Rest-space landmarks measured from the supplied T-pose head. All shapes
// are localized, preserve the original UV atlas and do not change the rig.
export function faceDeltas(x,y,z){
 const result=Array.from({length:faceNames.length},()=>[0,0,0]);
 if(y<1.625||y>1.81||Math.abs(x)>.087||z<.036)return result;
 const front=smooth(.037,.068,z);
 const side=x<0?-1:1,eyeX=side*.034,eyeY=side<0?1.7440:1.7450,closeY=eyeY-.002;
 const eyeH=band(x,eyeX,.016,.027),eyeV=band(y,closeY,.0085,.0155),eyew=front*eyeH*eyeV;
 const eyeClose=-(y-closeY)*.955*eyew;
 const brow=ellipse(x,y,side*.032,1.760,.029,.020)*front;
 const inner=1-smooth(.014,.047,Math.abs(x));
 const mouth=ellipse(x,y,0,1.680,.044,.023)*front;
 const lipLine=ellipse(x,y,0,1.681,.038,.013)*front;
 const corner=ellipse(x,y,side*.028,1.681,.024,.017)*front;
 const cheek=ellipse(x,y,side*.052,1.699,.027,.027)*front;
 const jaw=ellipse(x,y,0,1.653,.052,.030)*front;
 const nose=ellipse(x,y,side*.016,1.701,.021,.018)*front;
 result[0][1]=eyeClose;result[0][2]=.0007*eyew;
 result[1][0]=-side*.0018*brow*inner;
 result[1][1]=eyeClose*.31-.0046*brow*(.45+.55*inner)-(y-1.681)*.12*lipLine;
 result[1][2]=.0012*brow+.0009*cheek;
 result[2][1]=(y-eyeY)*.22*eyew+.0054*brow*(.65+.35*inner)-.0011*lipLine;
 result[2][2]=-.0006*eyew;
 result[3][0]=side*.0017*corner;
 result[3][1]=-.0039*jaw-.0015*mouth+(y-1.681)*.15*lipLine+eyeClose*.13;
 result[3][2]=.0016*jaw+.0008*cheek;
 result[4][0]=-side*.0028*brow*inner+side*.0017*corner;
 result[4][1]=eyeClose*.72-.006*brow*(.3+.7*inner)-.0033*corner+.0024*nose;
 result[4][2]=.0018*nose+.0012*cheek;
 result[5][0]=side*.0020*corner;
 result[5][1]=.0046*corner+.0026*cheek+.0008*mouth+eyeClose*.15;
 result[5][2]=.0015*cheek;
 // Wind squint: draw brows in, tighten lips, tense the cheeks and nostrils.
 result[6][0]=-side*.0022*brow*inner-side*.0012*corner;
 result[6][1]=eyeClose*.43-.0032*brow-.0014*corner-(y-1.681)*.16*lipLine;
 result[6][2]=.0013*cheek+.0008*nose;
 // Fatigued open-mouth exhale: only lower lip/chin and nostrils, preserving UVs.
 const underLip=smooth(1.683,1.675,y);
 result[7][0]=side*(.0016*corner+.0009*nose);
 result[7][1]=-.0095*mouth*underLip-.0057*jaw+.0008*nose;
 result[7][2]=.0020*jaw+.0013*nose;
 return result;
}
export function installFaceMorphs(geo){
 const p=geo.attributes.position,count=p.count;
 const arrays=faceNames.map(()=>new Float32Array(count*3));let changed=0;
 for(let i=0;i<count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(y<1.625||y>1.81||Math.abs(x)>.087||z<.036)continue;
  const deltas=faceDeltas(x,y,z);let nonzero=false;
  for(let j=0;j<arrays.length;j++){arrays[j].set(deltas[j],i*3);if(deltas[j].some(v=>Math.abs(v)>1e-6))nonzero=true;}
  if(nonzero)changed++;
 }
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position=arrays.map((a,i)=>{const attr=new T.BufferAttribute(a,3);attr.name=faceNames[i];return attr;});
 return changed;
}
// Separate, localized jaw/lower-lip morph. Existing facial expressions and
// vertex UVs are unchanged. Only the current speaker can activate this shape.
export function installSpeechMorph(geo,mouthY=1.680,minZ=.037){
 const pos=geo.attributes.position,arr=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  if(Math.abs(x)>.060||y>mouthY+.006||y<mouthY-.049||z<minZ)continue;
  const front=smooth(minZ,minZ+.031,z);
  const lip=ellipse(x,y,0,mouthY-.008,.046,.021)*front*smooth(mouthY+.002,mouthY-.003,y);
  const jaw=ellipse(x,y,0,mouthY-.028,.057,.028)*front;
  arr[i*3+1]=-.0095*lip-.004*jaw;
  arr[i*3+2]=.0018*lip+.0016*jaw;
 }
 const attr=new T.BufferAttribute(arr,3);attr.name="speech";
 geo.morphTargetsRelative=true;(geo.morphAttributes.position??=[]).push(attr);
}
export function makeFaceAnimator(mesh){
 const weights=mesh.morphTargetInfluences,idx=mesh.morphTargetDictionary;
 let time=0,nextBlink=2.1,blinkAt=-1,seed=731,exhaustion=0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 let expression="calm";
 function update(dt,state={}){
  dt=Math.max(0,Math.min(.1,dt||0));time+=dt;
  const hit=clamp(state.hit||0),injured=clamp((100-(state.health??100))/100);
  const exertion=state.swim?.82:state.fast&&state.moving?1:state.rowing&&state.moving?.66:state.moving?.26:.04;
  exhaustion=T.MathUtils.damp(exhaustion,exertion,exertion>exhaustion?2.2:1.0,dt);
  const threatened=state.threat?1:0,aiming=state.aim?1:0;
  const cold=clamp(state.cold||0),fatigue=clamp(state.fatigue||0),speech=clamp(state.speech||0);
  const phase=state.breathPhase??((time*(.25+fatigue*.5))%1);
  const breath=.4+.6*Math.pow(.5+.5*Math.sin(phase*Math.PI*2-Math.PI/2),2);
  const pant=clamp((fatigue*.95+exhaustion*.38)*breath*(1-speech)*(1-hit*.72)*(1-aiming*.48));
  const relief=state.relief&&!threatened&&!aiming&&!hit?.82:0;
  const targets={
   focus:(aiming?.91:threatened?.38:.10+.035*Math.sin(time*.8))*(1-hit*.65),
   alert:threatened*(1-aiming*.65)*(1-hit*.85)+(!threatened&&!aiming&&state.cinematic?.20:0),
   effort:clamp(exhaustion*(.71+.21*Math.sin(time*(2.0+exhaustion*3.0)))+.043*(1+Math.sin(time*2.4))),
   pain:Math.max(hit*.94,injured*.36),relief,
   cold:cold*(.73+.20*Math.sin(time*3.6+.34))*(1-hit*.7)*(1-aiming*.6)*(1-speech*.46),
   pant,
  };
  if(time>=nextBlink&&blinkAt<0){blinkAt=time;nextBlink=time+2.6+random()*3.4-exhaustion*.45;}
  let blink=0;
  if(blinkAt>=0){let a=time-blinkAt;blink=a<.065?smooth(0,.065,a):1-smooth(.065,.205,a);if(a>.205)blinkAt=-1;}
  for(const [name,target] of Object.entries(targets))weights[idx[name]]=T.MathUtils.damp(weights[idx[name]]||0,clamp(target),name==="pain"?16:5.2,dt);
  if(idx.speech!==undefined)weights[idx.speech]=T.MathUtils.damp(weights[idx.speech]||0,clamp(state.speech||0),state.speech?21:18,dt);
  const closure=.31*weights[idx.focus]+.13*weights[idx.effort]+.72*weights[idx.pain]+.15*weights[idx.relief]+.43*weights[idx.cold];
  weights[idx.blink]=Math.max(0,Math.min(Math.max(blink,state.sleep||0,state.wipeBlink||0),1-closure));
  expression=hit>.20||injured>.65?"pain":threatened?"alert":aiming?"focused":relief?"relieved":fatigue>.49?"tired":cold>.40?"cold":exhaustion>.45?"exerted":"calm";
  return expression;
 }
 return {update,get expression(){return expression;},get blink(){return weights[idx.blink];},get weights(){return Object.fromEntries(faceNames.map(n=>[n,weights[idx[n]]]))}};
}
