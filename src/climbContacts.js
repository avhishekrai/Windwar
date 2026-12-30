import * as T from "three";
import {aim} from "./footing.js";
import {routePointAtDistance,routeDistanceAtZ,summitRouteLength,summitPath} from "./summitRoute.js";
const V=T.Vector3,Q=T.Quaternion,UP=new V(0,1,0),clamp=T.MathUtils.clamp,ease=T.MathUtils.smoothstep;
const point=b=>b.getWorldPosition(new V()),quat=b=>b.getWorldQuaternion(new Q());
const mod=(a,n)=>((a%n)+n)%n;
// Releasing the stick finishes the current transfer without moving the player.
// A stable three-point stance is held until input resumes.
export function settleClimbPhase(phase,dt){const cycle=mod(phase/(2*Math.PI),1);
 const end=cycle>.015&&cycle<.17?.17:cycle>.18&&cycle<.5?.5:cycle>.5&&cycle<.66?.66:cycle>.68&&cycle<1?1:cycle;
 return phase+Math.min((end-cycle)*2*Math.PI,Math.max(0,dt)*6.8);
}
// The visible cord and the hand solver use the exact same piecewise geometry.
export const ropeSpans=[];
for(let i=0;i<summitPath.length-1;i++)if(summitPath[i][4]){
 const start=summitPath[i][3];while(i+1<summitPath.length-1&&summitPath[i+1][4])i++;
 ropeSpans.push([start,summitPath[i+1][3]]);
}
export function routeFrame(s){
 const a=routePointAtDistance(s-.4),b=routePointAtDistance(s+.4),p=routePointAtDistance(s);
 const f=new V(b.x-a.x,0,b.z-a.z);if(f.lengthSq()<1e-8)f.set(0,0,-1);else f.normalize();
 const left=new V().crossVectors(UP,f).normalize();
 return {p,forward:f,left,yaw:Math.atan2(f.x,f.z)};
}
export const ROPE_HEIGHT=.82,ROPE_OFFSET=.28;
export const AXE_GRIP=new V(0,-.05,0),AXE_PICK=new V(0,.354+.08*Math.cos(-2.03),-.17+.08*Math.sin(-2.03));
export function ropeSpanAt(s){
 return ropeSpans.reduce((best,span)=>!best||Math.abs(s-clamp(s,...span))<Math.abs(s-clamp(s,...best))?span:best,null);
}
function ropeKnot(world,s){
 const {p,left}=routeFrame(s),x=p.x+left.x*ROPE_OFFSET,z=p.z+left.z*ROPE_OFFSET;
 return new V(x,world.sample(x,z).h+ROPE_HEIGHT,z);
}
export function ropeKnots(world,span){
 const count=Math.ceil(span[1]-span[0]),nodes=[];
 for(let i=0;i<=count;i++){const s=Math.min(span[1],span[0]+i);nodes.push({s,p:ropeKnot(world,s)})}
 return nodes;
}
export function ropeAt(world,s,span=ropeSpanAt(s)){
 if(!span)return null;
 s=clamp(s,...span);const a=Math.min(span[1],span[0]+Math.floor(s-span[0])),b=Math.min(span[1],a+1);
 const x=ropeKnot(world,a),y=ropeKnot(world,b);
 if(x.distanceToSquared(y)<1e-9){
   const prior=ropeKnot(world,Math.max(span[0],a-1));
   return {p:x,axis:x.clone().sub(prior).normalize(),s};
 }
 return {p:x.clone().lerp(y,(s-a)/(b-a)),axis:y.sub(x).normalize(),s};
}
// A metre-space limb solve works for the player's metre rig and Nims's cm-scaled model alike.
export function limb(a,b,c,target,pole){
 const origin=point(a),middle=point(b),end=point(c),d=target.clone().sub(origin);
 const u=origin.distanceTo(middle),v=middle.distanceTo(end),raw=d.length();
 if(raw<1e-8||u<1e-4||v<1e-4)return point(c);
 const axis=d.divideScalar(raw),len=clamp(raw,Math.abs(u-v)+.003,u+v-.006),x=(u*u-v*v+len*len)/(2*len);
 const bend=pole.clone().projectOnPlane(axis);
 if(bend.lengthSq()<1e-7)bend.copy(middle).sub(origin).projectOnPlane(axis);
 if(bend.lengthSq()<1e-7)bend.set(1,0,0).projectOnPlane(axis);
 if(bend.lengthSq()<1e-7)bend.set(0,0,1).projectOnPlane(axis);
 bend.normalize();
 const goal=origin.clone().addScaledVector(axis,len);
 aim(a,b,origin.clone().addScaledVector(axis,x).addScaledVector(bend,Math.sqrt(Math.max(0,u*u-x*x))));
 aim(b,c,goal);c.updateWorldMatrix(true,false);
 return point(c);
}
function setWorld(b,q){b.quaternion.copy(quat(b.parent).invert().multiply(q));b.updateWorldMatrix(true,false);}
function armGeometry(arm){
 const [a,b,c]=arm,shoulder=point(a),elbow=point(b),wrist=point(c);
 return {shoulder,elbow,wrist,u:shoulder.distanceTo(elbow),v:elbow.distanceTo(wrist)};
}
function gripPlan(arm,target,shaft,format,sign,geometry=armGeometry(arm)){
 const {shoulder,elbow,wrist,u,v}=geometry;
 const along=shaft.clone().normalize(),toward=target.clone().sub(shoulder).projectOnPlane(along);
 if(toward.lengthSq()<1e-7)toward.copy(wrist).sub(elbow).projectOnPlane(along);
 if(toward.lengthSq()<1e-7)toward.set(0,0,1).projectOnPlane(along);
 toward.normalize();
 let q,offset;
 if(format==="driver"){
  const x=toward.clone().multiplyScalar(sign),y=along.clone().cross(x).normalize();
  q=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,along));offset=new V(sign*.106,sign*.051,0);
 }else{
  const x=along,y=toward,z=x.clone().cross(y).normalize();
  q=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));offset=new V(0,.101,.039);
 }
 const goal=target.clone().sub(offset.clone().applyQuaternion(q));
 const distance=goal.distanceTo(shoulder),error=Math.max(0,distance-(u+v-.012),Math.abs(u-v)+.012-distance);
 return {q,offset,goal,error,target};
}
function applyGrip(arm,plan,pole){
 const [a,b,c]=arm;
 // Preserve the imported elbow silhouette when it is anatomically compatible with the contact.
 const raw=point(b).sub(point(a)),ray=plan.goal.clone().sub(point(a)).normalize();
 raw.projectOnPlane(ray);const stable=pole.clone().projectOnPlane(ray).normalize();
 if(raw.lengthSq()>1e-7&&raw.normalize().dot(stable)>.2)stable.lerp(raw,.44).normalize();
 limb(a,b,c,plan.goal,stable);
 setWorld(c,plan.q);return point(c).add(plan.offset.clone().applyQuaternion(plan.q));
}
function axeRotation(frame,angle){
 const y=UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(frame.forward,Math.sin(angle)),
 z=frame.forward.clone().multiplyScalar(-Math.cos(angle)).addScaledVector(UP,Math.sin(angle));
 return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z).normalize(),y,z));
}
function footSurface(world,x,z,forward){
 const d=.075,hx=(world.sample(x+d,z).h-world.sample(x-d,z).h)/(2*d),
 hz=(world.sample(x,z+d).h-world.sample(x,z-d).h)/(2*d);
 const normal=new V(-hx,1,-hz).normalize(),f=forward.clone().projectOnPlane(normal).normalize();
 return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(normal.clone().cross(f).normalize(),normal,f));
}
export function calibrateSoles(actor,mesh,legs){
 actor.updateWorldMatrix(true,true);
 mesh?.updateWorldMatrix(true,false);
 const actorQ=quat(actor),inv=actorQ.clone().invert(),actorP=point(actor);
 const calibration=legs.map(({foot,toe})=>({rest:inv.clone().multiply(quat(foot)),toe:toe?.quaternion.clone(),points:[]}));
 const geo=mesh?.geometry,a=geo?.attributes.position,v=new V();
 if(a){
  if(!geo.boundingBox)geo.computeBoundingBox();
  const box=geo.boundingBox,rawCut=box.min.y+(box.max.y-box.min.y)*.084;
  for(let i=0;i<a.count;i+=3){
   if(a.getY(i)>rawCut)continue;
   const j=a.getX(i)>0?0:1,c=calibration[j],f=legs[j].foot;
   // Skinned mesh position in the real initial pose, not unskinned bounding box.
   mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
   const rel=v.clone().sub(actorP).applyQuaternion(inv);
   if(rel.y>.115||rel.y<-.17)continue;
   const local=v.clone().sub(point(f)).applyQuaternion(quat(f).invert());
   c.points.push({local,x:rel.x,z:rel.z,y:rel.y});
  }
 }
 for(let j=0;j<2;j++){
  const c=calibration[j];
  if(c.points.length){
   // Keep the lowest actual shoe vertex in each tile of the sole footprint.
   const xs=c.points.map(p=>p.x),zs=c.points.map(p=>p.z),loX=Math.min(...xs),hiX=Math.max(...xs),
   loZ=Math.min(...zs),hiZ=Math.max(...zs),bins=new Map();
   for(const p of c.points){
    const x=clamp(Math.floor((p.x-loX)/Math.max(.001,hiX-loX)*3),0,2),
    z=clamp(Math.floor((p.z-loZ)/Math.max(.001,hiZ-loZ)*5),0,4),k=x*5+z;
    if(!bins.has(k)||p.y<bins.get(k).y)bins.set(k,p);
   }
   c.points=[...bins.values()].map(p=>p.local);
  }else{
   const invQ=quat(legs[j].foot).invert();
   c.points=[new V(-.044,-.12,-.08),new V(.044,-.12,-.08),new V(-.044,-.12,.14),new V(.044,-.12,.14)]
     .map(p=>p.applyQuaternion(actorQ).applyQuaternion(invQ));
  }
 }
 return calibration;
}
function bootTarget(world,at,frame,cal,lift=0){
 const q=footSurface(world,at.x,at.z,frame.forward).multiply(cal.rest);
 let y=-Infinity;
 for(const sample of cal.points){
  const d=sample.clone().applyQuaternion(q);
  y=Math.max(y,world.sample(at.x+d.x,at.z+d.z).h-d.y);
 }
 return {p:new V(at.x,y+.006+lift,at.z),q};
}
function bootGap(world,foot,cal){
 const a=point(foot),q=quat(foot);let gap=Infinity;
 for(const sample of cal.points){const v=sample.clone().applyQuaternion(q).add(a);gap=Math.min(gap,v.y-world.sample(v.x,v.z).h)}
 return gap;
}
function legReach(leg,target,swing=false){
 const [a,b,c]=leg,hip=point(a),knee=point(b),u=hip.distanceTo(knee),v=knee.distanceTo(point(c)),d=hip.distanceTo(target);
 // A reachable hand or boot is not automatically a believable pose.
 // Do not accept a foot beside the pelvis or force a fully extended knee.
 const min=Math.sqrt(u*u+v*v+2*u*v*Math.cos(T.MathUtils.degToRad(swing?124:102)));
 return Math.max(0,d-(u+v-.018))*5+Math.max(0,min-d);
}
export function alignClimbTorso(spine,neck,frame,grade,weight=1){
 if(!spine||!neck)return;
 const origin=point(spine),end=point(neck),length=origin.distanceTo(end);
 if(length<.08)return;
 const angle=T.MathUtils.degToRad(24+16*ease(grade,.7,2.3));
 const desired=UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(frame.forward,Math.sin(angle));
 const saved=spine.quaternion.clone();
 aim(spine,neck,origin.addScaledVector(desired,length));
 spine.quaternion.slerp(saved,1-clamp(weight*.82,0,1));
 spine.updateWorldMatrix(true,true);
}
const plain=v=>[v.x,v.y,v.z].map(n=>Math.round(n*1000)/1000);
export function makeClimbContacts(world,actor,{arms,legs,mesh,format="driver",setGrip,axe}){
 const soles=calibrateSoles(actor,mesh,legs.map(l=>({foot:l[2],toe:l[3]})));
 const state={rope:null,axe:null,axeSwing:null,feet:[{},{}],phase:null};
 function reset(){state.rope=state.axe=state.axeSwing=state.phase=null;state.feet=[{},{}];}
 function solve({s=routeDistanceAtZ(actor.position.z),phase=0,moving=true,direction=1,sourceWeight=1,topOut=0}={}){
  const frame=routeFrame(s),p=actor.position,span=ropeSpanAt(s),cycle=mod(phase/(2*Math.PI),1),
   grade=(world.sample(p.x+frame.forward.x*.25,p.z+frame.forward.z*.25).h-world.sample(p.x-frame.forward.x*.25,p.z-frame.forward.z*.25).h)/.5;
  const stepScale=1/Math.hypot(1,Math.max(0,grade));
  const lead=direction<0?-.08:.10;
  const leftPole=frame.left.clone().multiplyScalar(.72).addScaledVector(UP,-.82).addScaledVector(frame.forward,-.36);
  const rightPole=frame.left.clone().multiplyScalar(-.72).addScaledVector(UP,-.82).addScaledVector(frame.forward,-.36);
  const leftArm=arms[0],rightArm=arms[1],leftGeo=armGeometry(leftArm),rightGeo=armGeometry(rightArm);
  // Use reference motion to guide the reach, but snap the palm to a real section of cord.
  const oldLeft=point(leftArm[2]),oldRight=point(rightArm[2]);
  const ropeGoal=s+.23+.44*stepScale+(direction<0?-.045:.06);
  function ropePlan(t){
   const sample=ropeAt(world,t,span);return sample&&{...sample,plan:gripPlan(leftArm,sample.p,sample.axis,format,1,leftGeo)};
  }
  let chosen=state.rope===null?null:ropePlan(state.rope);
  const priorRope=chosen;
  const reaching=moving&&cycle>.50&&cycle<.66;
  if(!chosen||chosen.plan.error>.012||reaching){
   let best=Infinity;
   for(let k=-5;k<=18;k++){
    const r=ropePlan(s+k*.045);
    if(!r)continue;
    const score=r.plan.error*120+Math.abs(r.s-ropeGoal)*(reaching?7:1.8)+r.p.distanceToSquared(oldLeft)*.10+
      (priorRope?r.p.distanceTo(priorRope.p)*(reaching?.7:5):0);
    if(score<best){best=score;chosen=r}
   }
  }
  // The palm slides along the cord during a reach instead of teleporting.
  if(priorRope){const delta=chosen.s-priorRope.s,limit=(reaching?.060:.034)*stepScale;
   const next=ropePlan(priorRope.s+clamp(delta,-limit,limit));
   if(next&&next.plan.error<.045)chosen=next;
  }
  state.rope=chosen.s;
  const left=applyGrip(leftArm,chosen.plan,leftPole);setGrip?.(0,reaching?.78:.98);
  // Set the pick on the actual snow/ice, then solve the hand to the shaft.
  function axePlan(at,angle){
   const rotation=axeRotation(frame,angle),tip=new V(at.x,world.sample(at.x,at.z).h-.009,at.z);
   const gripLocal=AXE_GRIP.clone().sub(AXE_PICK).applyQuaternion(rotation);
   const target=tip.clone().add(gripLocal),axis=UP.clone().applyQuaternion(rotation);
   return {at:{x:at.x,z:at.z},angle,tip,rotation,target,plan:gripPlan(rightArm,target,axis,format,-1,rightGeo)};
  }
  let planted=state.axe?axePlan(state.axe.at,state.axe.angle):null;
  // Three-point contact: move axe only during double support; each boot
  // swings in a different quarter of the cycle and the other stays fixed.
  const swing=moving&&cycle>.015&&cycle<.17;
  function findAxe(){
   let best=Infinity,candidate=null;
   const old=state.axe?axePlan(state.axe.at,state.axe.angle):null;
   const continuity=a=>old?old.tip.distanceTo(a.tip)*3.4+Math.abs(old.angle-a.angle)*.12:0;
   for(let k=0;k<13;k++)for(let j=0;j<3;j++){
    const ahead=.34+k*.075,side=.22+j*.085,at=p.clone().addScaledVector(frame.forward,ahead).addScaledVector(frame.left,-side);
    for(const angle of [.37,.72,1.02]){
     const a=axePlan(at,angle);
     const score=a.plan.error*100+a.target.distanceToSquared(oldRight)*.20+Math.abs(ahead-(.62+.12*(1-stepScale)))*.18+Math.abs(side-.29)*.2+continuity(a);
     if(score<best){candidate=a;best=score}
    }
   }
   // Near an exit ledge the usual pick swing projects past the crest.
   // Search a closer, more downward shaft angle before sacrificing contact.
   if(candidate?.plan.error>.012){
    for(let k=0;k<10;k++)for(let j=0;j<3;j++){
     const ahead=-.10+k*.085,side=.22+j*.085,at=p.clone().addScaledVector(frame.forward,ahead).addScaledVector(frame.left,-side);
     for(const angle of [1.18,1.55,1.90,2.30]){
      const a=axePlan(at,angle);
      const score=a.plan.error*100+a.target.distanceToSquared(oldRight)*.20+Math.abs(ahead-.48)*.18+Math.abs(side-.29)*.2+.055+continuity(a);
      if(score<best){candidate=a;best=score;}
     }
    }
   }
   return candidate;
  }
  if(!planted||(!swing&&planted.plan.error>.012)){planted=findAxe();state.axe={at:planted.at,angle:planted.angle};}
  if(swing){
   if(!state.axeSwing){const to=findAxe();state.axeSwing={from:state.axe,to:{at:to.at,angle:to.angle}};}
   const {from,to}=state.axeSwing,u=ease(cycle,.015,.17);
   const at={x:T.MathUtils.lerp(from.at.x,to.at.x,u),z:T.MathUtils.lerp(from.at.z,to.at.z,u)};
   planted=axePlan(at,T.MathUtils.lerp(from.angle,to.angle,u));
   const lift=.19*Math.sin(Math.PI*u);
   planted.tip.y+=lift;planted.target.y+=lift;
   planted.plan=gripPlan(rightArm,planted.target,UP.clone().applyQuaternion(planted.rotation),format,-1,rightGeo);
  }else if(state.axeSwing){
   const to=state.axeSwing.to;state.axeSwing=null;
   planted=axePlan(to.at,to.angle);
   if(planted.plan.error>.012)planted=findAxe();
   state.axe={at:planted.at,angle:planted.angle};
  }
  const right=applyGrip(rightArm,planted.plan,rightPole);setGrip?.(1,.98);
  axe.quaternion.copy(planted.rotation);axe.position.copy(right).sub(AXE_GRIP.clone().applyQuaternion(planted.rotation));
  axe.scale.setScalar(1);axe.visible=true;
  axe.updateWorldMatrix(true,true);
  const actualPick=axe.localToWorld(AXE_PICK.clone()),actualGrip=axe.localToWorld(AXE_GRIP.clone());
  const boots=[];
  for(let i=0;i<2;i++){
   const sign=i?-1:1,leg=legs[i],foot=leg[2],cal=soles[i],record=state.feet[i];
   const u=mod(cycle+i*.5,1),swinging=moving&&u>.68;
   const arc=swinging?Math.sin(Math.PI*ease(u,.68,1)):0;
   function candidate(forward,side=.155){
    return p.clone().addScaledVector(frame.forward,forward).addScaledVector(frame.left,side*sign);
   }
   const desired=candidate(lead+direction*.16*stepScale);
   function reachable(at,lift){
    const exact=bootTarget(world,at,frame,cal,lift);
    if(legReach(leg,exact.p,lift>.025)<.008)return {at:at.clone(),...exact};
    let best=Infinity,result=null;
    for(let k=-24;k<=16;k++){
     const a=at.clone().addScaledVector(frame.forward,k*.018);
     const tar=bootTarget(world,a,frame,cal,lift);
     const score=legReach(leg,tar.p,lift>.025)*95+a.distanceTo(at)*8;
     if(score<best){best=score;result={at:a,...tar}}
    }
    return result;
   }
   if(!record.anchor)record.anchor=reachable(desired.clone().addScaledVector(frame.forward,(i?-.085:.035)*direction),0).at;
   const was=record.swing;
   if(swinging&&!was){record.from=record.anchor.clone();record.to=desired.clone().addScaledVector(frame.forward,direction*.10*stepScale);}
   if(swinging){
    const goal=record.to||desired;
    const location=(record.from||record.anchor).clone().lerp(goal,ease(u,.68,1));
    const tar=reachable(location,arc*.13);
    record.current=tar.at;
    const pole=frame.forward.clone().addScaledVector(frame.left,.28*sign);
    limb(leg[0],leg[1],foot,tar.p,pole);setWorld(foot,tar.q);if(leg[3]&&cal.toe)leg[3].quaternion.copy(cal.toe);
   }else{
    if(was)record.anchor=record.current||record.to||desired;
    let tar=bootTarget(world,record.anchor,frame,cal);
    if(legReach(leg,tar.p)>.04||record.anchor.distanceTo(p)>.60){
     const found=reachable(record.anchor,0);
     // Keep stance corrections small and continuous, even on abrupt grade changes.
     const shift=found.at.clone().sub(record.anchor);
     if(shift.length()>.024){const limited=record.anchor.clone().add(shift.setLength(.024));const close=bootTarget(world,limited,frame,cal);
      if(legReach(leg,close.p)<.07){record.anchor=limited;tar=close;}else{record.anchor=found.at;tar=found;}
     }else{record.anchor=found.at;tar=found;}
    }
    const pole=frame.forward.clone().addScaledVector(frame.left,.28*sign);
    limb(leg[0],leg[1],foot,tar.p,pole);setWorld(foot,tar.q);if(leg[3]&&cal.toe)leg[3].quaternion.copy(cal.toe);
   }
   record.swing=swinging;
   const gap=bootGap(world,foot,cal);boots.push({planted:!swinging,error:Math.abs(gap),gap,point:plain(point(foot)),swing:arc});
  }
  state.phase=cycle;
  const axeError=Math.abs(actualPick.y-world.sample(actualPick.x,actualPick.z).h);
  return {ropeError:left.distanceTo(chosen.p),axeError,axeGripError:right.distanceTo(actualGrip),axePlanted:!swing&&planted.plan.error<.02,footError:Math.max(...boots.filter(b=>b.planted).map(b=>b.error),0),boots,
   ropePoint:plain(chosen.p),leftPalm:plain(left),axePick:plain(actualPick),axeGrip:plain(actualGrip),rightPalm:plain(right),sourceWeight,topOut};
 }
 return {solve,reset,soles};
}
