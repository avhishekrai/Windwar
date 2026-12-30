import * as T from "three";
import {solve} from "./guideClimb.js";
const V=T.Vector3,Q=T.Quaternion;
const clamp=T.MathUtils.clamp,damp=T.MathUtils.damp,smooth=T.MathUtils.smoothstep;
const shapeNames=["nimsJaw","nimsRound","nimsSpread"];
// Measured on Nims' actual imported 193.9-unit model, not the player's face.
// Lip seam y=174.4, nose y=178, chin y=169; sunglasses remain untouched.
export function installNimsSpeech(mesh){
 const g=mesh.geometry,p=g.attributes.position,shapes=shapeNames.map(()=>new Float32Array(p.count*3));
 const ellipse=(x,y,cx,cy,rx,ry)=>1-smooth(Math.hypot((x-cx)/rx,(y-cy)/ry),.18,1);
 let touched=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.sign(x);
  if(y<168.6||y>177.1||Math.abs(x)>7||z<3.4)continue;
  const front=smooth(z,3.4,8.6);
  const lower=ellipse(x,y,0,173.1,4.5,3.0)*front*(1-smooth(y,174.2,175.0));
  const upper=ellipse(x,y,0,175.0,3.6,1.6)*front*smooth(y,174.25,174.65);
  const chin=ellipse(x,y,0,170.7,6.5,2.8)*front;
  const lip=ellipse(x,y,0,174.4,4.4,2.0)*front;
  const corner=ellipse(Math.abs(x),y,3.2,174.35,2.1,1.8)*front;
  const j=i*3;
  shapes[0][j+1]=-1.04*lower-.43*chin+.23*upper;shapes[0][j+2]=.12*lower-.16*chin;
  shapes[1][j]=-side*.48*corner;shapes[1][j+2]=.50*lip;shapes[1][j+1]=-.20*lower+.13*upper;
  shapes[2][j]=side*.52*corner;shapes[2][j+1]=.12*corner;shapes[2][j+2]=-.08*lip;
  if(shapes.some(a=>Math.abs(a[j])+Math.abs(a[j+1])+Math.abs(a[j+2])>.001))touched++;
 }
 g.morphTargetsRelative=true;g.morphAttributes.position??=[];
 for(let i=0;i<shapes.length;i++){const a=new T.BufferAttribute(shapes[i],3);a.name=shapeNames[i];g.morphAttributes.position.push(a);}
 mesh.updateMorphTargets();
 return touched;
}
export function guidePerformance(actor,model){
 const mesh=model.getObjectByProperty("isSkinnedMesh",true);
 const touched=mesh?installNimsSpeech(mesh):0;
 const dict=mesh?.morphTargetDictionary,weights=mesh?.morphTargetInfluences;
 const arms=["Left","Right"].map(side=>["Arm","ForeArm","Hand"].map(n=>model.getObjectByName("mixamorig"+side+n)));
 const poses=arms.flat().filter(Boolean).map(b=>[b,new Q()]);
 let posed=false,gesture=0,accent=0,lastSpeech=0;
 function undo(){if(posed)for(const [b,q] of poses)b.quaternion.copy(q);posed=false;}
 function update(dt,state){
  const [open,round,spread,energy]=state.features||[0,0,0,0];
  const talking=!!state.talking, time=state.time||0, walking=state.walking||0;
  const target=[talking?open:0,talking?round:0,talking?spread:0];
  if(weights)for(let i=0;i<3;i++){const k=dict[shapeNames[i]];weights[k]=damp(weights[k],target[i],target[i]>weights[k]?29:22,dt);}
  const safe=(talking||state.gesturing)&&!state.climbing&&!state.urgent;
  gesture=damp(gesture,safe?1:0,7,dt);
  accent=damp(accent,safe?energy:0,11,dt);
  if(!safe&&gesture<.01)gesture=0;
  // A gesture begins gradually, emphasizes a phrase, and returns to rest.
  // Keep both hands on the equipment during fixed-rope sections and rescues.
  if(!state.climbing&&!state.urgent&&gesture>.005&&arms.every(a=>a.every(Boolean))){
   for(const [b,q] of poses)q.copy(b.quaternion);
   posed=true;
   const segment=Math.floor(time/2.55), phase=(time%2.55)/2.55;
   const arc=smooth(phase,.05,.26)*(1-smooth(phase,.63,.98));
   const emphasis=.52+.48*accent;
   for(let i=0;i<2;i++){
    const side=i===0?1:-1,primary=(segment+(state.lineIndex||0))%2===i;
    const w=clamp((primary?.78:.24)*arc*gesture*emphasis*(1-walking*.40),0,.82);
    if(w<.005)continue;
    const [arm,elbow,hand]=arms[i];
    const reach=actor.localToWorld(new V(side*(.31+.055*arc),1.12+.23*arc,.21+.14*arc));
    const pole=new V(side*.75,-.85,.04).applyQuaternion(actor.getWorldQuaternion(new Q()));
    solve(arm,elbow,hand,reach,pole);
    for(const [b,q] of poses)if(b===arm||b===elbow||b===hand)b.quaternion.slerp(q,1-w);
   }
  }
  lastSpeech=weights?.[dict?.nimsJaw]||0;
  actor.userData.dialoguePose={jaw:lastSpeech,gesture:state.climbing||state.urgent?0:gesture,energy,touched};
  return actor.userData.dialoguePose;
 }
 return {undo,update,touched};
}
