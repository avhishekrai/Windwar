import * as T from "three";
import {aim} from "./footing.js";
import {prayerGesture} from "./shrine.js";
const V=T.Vector3,Q=T.Quaternion;
const pos=b=>b.getWorldPosition(new V());
const rot=b=>b.getWorldQuaternion(new Q());
// Place each wrist beside the other at chest height. Palms are inward,
// fingertips point upward; solve the elbow outward rather than crossing arms.
export function joinedHands(b, model, t, effort){
  const {hands}=prayerGesture(t), w=hands*effort;
  if(w<.001)return;
  const q=rot(model), center=pos(b.upperarm_l).lerp(pos(b.upperarm_r),.5);
  const scale=model.getWorldScale(new V()).y;
  for(const side of ["l","r"]){
    const s=side==="l"?1:-1,
      upper=b["upperarm_"+side],lower=b["lowerarm_"+side],hand=b["hand_"+side];
    const u0=upper.quaternion.clone(),l0=lower.quaternion.clone(),h0=hand.quaternion.clone();
    const shoulder=pos(upper),elbow=pos(lower),wrist=pos(hand);
    const l1=shoulder.distanceTo(elbow),l2=elbow.distanceTo(wrist);
    const wristGoal=center.clone().add(new V(s*.050,-.255,.237).multiplyScalar(scale).applyQuaternion(q));
    const axis=wristGoal.clone().sub(shoulder);
    const d=T.MathUtils.clamp(axis.length(),Math.abs(l1-l2)+.001,l1+l2-.001);
    axis.normalize();
    const pole=new V(s*.92,-.72,-.05).applyQuaternion(q).projectOnPlane(axis).normalize();
    const a=(l1*l1-l2*l2+d*d)/(2*d);
    const bend=shoulder.clone().addScaledVector(axis,a).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-a*a)));
    aim(upper,lower,bend);
    aim(lower,hand,shoulder.clone().addScaledVector(axis,d));
    const hx=new V(0,s,0).applyQuaternion(q), hy=new V(-1,0,0).applyQuaternion(q), hz=hx.clone().cross(hy).normalize();
    const hq=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(hx,hy,hz));
    hand.quaternion.copy(rot(hand.parent).invert().multiply(hq));
    upper.quaternion.slerp(u0,1-w);
    lower.quaternion.slerp(l0,1-w);
    hand.quaternion.slerp(h0,1-w);
  }
}
