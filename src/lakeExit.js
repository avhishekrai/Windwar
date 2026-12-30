import * as T from "three";
import {solve} from "./guideClimb.js";
import {waterLevel} from "./land.js";

const V=T.Vector3,Q=T.Quaternion,smooth=T.MathUtils.smoothstep;
const up=new V(0,1,0),right=new V(1,0,0),front=new V(0,0,1);
function rotateWorld(bone,axis,radians){
  const q=bone.parent.getWorldQuaternion(new Q());
  bone.quaternion.premultiply(q.clone().invert().multiply(new Q().setFromAxisAngle(axis,radians)).multiply(q));
}

// Arm once per swim, including a shallow wade before the first dry step.
export function lakeExit(hero){
  const b=hero.visual.lookup;
  const last=new V();
  let swimTime=0,age=10,waiting=false,t=0;
  const fx={wipe:0,blink:0,shake:0,flick:0,drain:0,nod:0};
  function tick(dt,state,p,blocked){
    if(dt<=0)return fx;
    if(last.distanceToSquared(p)>16){waiting=false;age=10;swimTime=t=0;}
    last.copy(p);
    if(state.swim){
      swimTime+=dt;waiting=false;age=10;t=0;
    }else{
      if(swimTime>.24){age=0;waiting=true;}
      swimTime=0;
      age+=dt;
      if(blocked){waiting=false;t=0;}
      if(waiting&&age>5)waiting=false;
      if(waiting&&state.grounded&&waterLevel(p.x,p.z)-p.y<.64){
        waiting=false;t=.08;
      }else if(t>0){
        t=state.grounded&&t<2.5?t+dt:0;
      }
    }
    const pulse=(a,c,d,e)=>smooth(t,a,c)*(1-smooth(t,d,e));
    fx.wipe=pulse(.1,.56,1.05,1.52);
    fx.sweep=smooth(t,.55,1.12);
    fx.blink=Math.max(pulse(.38,.55,1.05,1.29),pulse(1.36,1.53,2.08,2.31)*.87);
    const envelope=pulse(1.24,1.55,1.83,2.42);
    const angle=(t-1.24)*14.1;
    fx.shake=envelope*Math.sin(angle);
    fx.flick=envelope*Math.cos(angle);
    fx.nod=.12*fx.wipe+.22*envelope;
    fx.drain=age<9?Math.exp(-.41*age)*(1-smooth(age,7,9)):0;
    return fx;
  }
  // syncVisual restores the underlying animated pose before every application.
  function pose(){
    if(!fx.wipe&&!fx.nod)return;
    const q=hero.root.getWorldQuaternion(new Q());
    const lateral=right.clone().applyQuaternion(q),forward=front.clone().applyQuaternion(q);
    for(const [bone,share] of [[b.Neck,.35],[b.Head,.65]]){
      rotateWorld(bone,lateral,fx.nod*share);
      rotateWorld(bone,up,share*(fx.shake*.53+fx.wipe*(.5-fx.sweep)*.16));
      rotateWorld(bone,forward,share*fx.flick*.115);
    }
    if(!fx.wipe)return;
    const upper=b.RightArm,lower=b.RightForeArm,hand=b.RightHand;
    const bones=[upper,lower,hand],base=bones.map(o=>o.quaternion.clone());
    const target=b.Head.getWorldPosition(new V())
      .addScaledVector(lateral,-.018-.142*fx.sweep)
      .addScaledVector(up,.025-.032*fx.sweep)
      .addScaledVector(forward,.127+.13*(1-fx.wipe));
    solve(upper,lower,hand,target,new V(-.86,-1,.42).applyQuaternion(q));
    // Fingers sweep across the bridge of the nose, palm facing inward.
    const y=new V(.78,.62,-.06).normalize();
    const x=new V(0,0,-1).cross(y).normalize().negate();
    const z=x.clone().cross(y);
    const aim=q.multiply(new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)));
    hand.quaternion.copy(lower.getWorldQuaternion(new Q()).invert().multiply(aim));
    bones.forEach((o,i)=>o.quaternion.slerp(base[i],1-fx.wipe));
  }
  return {tick,pose,fx};
}
