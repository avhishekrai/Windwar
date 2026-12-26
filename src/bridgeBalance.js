import * as T from "three";
import { aim } from "./footing.js";
import { palmInHand } from "./rowingGrip.js";
const V = T.Vector3, Q = T.Quaternion, { clamp, damp } = T.MathUtils;
const point = b => b.getWorldPosition(new V());
// Anticipation, reach, brace, release. Hysteresis prevents a rapidly
// oscillating deck from making hands flicker between holding and letting go.
export function bridgeReaction(state, dt, active, intensity, lane, direction) {
  state ??= { phase: "steady", time: 0, calm: 0, side: 1, amount: 0, home: lane, lateral: lane };
  if (!active) { Object.assign(state,{ phase:"steady", time:0, calm:0, amount:0, lateral:lane, home:lane, speed:1 }); return state; }
  state.time += dt;
  if (state.phase === "steady" && intensity > .56) {
    state.phase = "stumble"; state.time = state.calm = 0;
    state.side = Math.abs(lane) > .2 ? Math.sign(lane) : (Math.sign(direction) || 1);
    state.home = state.lateral = lane;
  }
  if (state.phase === "stumble" && state.time >= .29) {
    state.phase = "reach"; state.time = 0;
  }
  if (state.phase === "reach" && state.time >= .42) {
    state.phase = "brace"; state.time = 0;
  }
  if (state.phase === "brace") {
    state.calm = intensity < .29 ? state.calm + dt : 0;
    if (state.calm > .62 && state.time > .46) { state.phase = "recover"; state.time = 0; }
  }
  if (state.phase === "recover" && intensity > .56) {
    state.phase = "reach"; state.time = 0;
  } else if (state.phase === "recover" && state.time > .82) {
    state.phase = "steady"; state.time = 0;
  }
  const holding = state.phase === "reach" || state.phase === "brace";
  state.amount = damp(state.amount, holding ? 1 : 0, holding ? 12 : 6, dt);
  const target = state.phase === "steady" || state.phase === "recover" ? state.home : state.side * .79;
  if (state.phase === "steady" && state.amount < .012) {
    state.amount = 0; state.lateral = state.home = lane;
  } else {
    state.lateral += clamp(target-state.lateral,-1.48*dt,1.48*dt);
  }
  state.intensity = intensity;
  state.speed = state.phase === "stumble" ? .69 : state.phase === "reach" ? .82 : state.phase === "brace" ? .90 : 1;
  return state;
}
// Exact deformed rope centre and longitudinal direction: the lower handrail
// is 1.16 m above each plank, 1.18 m beside it, rotated with the same cross
// section and displaced by the same sag and sway as the instanced geometry.
export function railPoint(x, s, top, fixed, side, vertical, tilt, out = new V()) {
  const a=tilt(x), c=Math.cos(a), b=Math.sin(a);
  return out.set(x+49, top(x,fixed)+vertical(x)+c*1.16-b*s*1.18, -82+side(x)+b*1.16+c*s*1.18);
}
// Retarget the two bone chain in world space using true scaled lengths,
// including the smaller villagers. Solve for palm contact, not wrist contact.
export function gripRail(bones, name, target, shaft, root) {
  const u=bones["upperarm_"+name], e=bones["lowerarm_"+name], h=bones["hand_"+name], sign=name==="l"?1:-1;
  const a=point(u), l1=a.distanceTo(point(e)), l2=point(e).distanceTo(point(h));
  const z=shaft.clone().normalize(), x=target.clone().sub(a).projectOnPlane(z);
  if(x.lengthSq()<1e-6)x.set(0,-1,0).projectOnPlane(z);
  x.normalize().multiplyScalar(sign);
  const y=z.clone().cross(x).normalize();
  const rot=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  const grip=palmInHand(name), scaled=grip.clone().multiply(h.getWorldScale(new V()));
  const wrist=target.clone().sub(scaled.applyQuaternion(rot)), axis=wrist.clone().sub(a);
  const d=clamp(axis.length(),Math.abs(l1-l2)+.002,l1+l2-.003);
  axis.normalize();
  const pole=new V(sign*.64,-.58,-.65).applyQuaternion(root.getWorldQuaternion(new Q())).projectOnPlane(axis);
  if(pole.lengthSq()<1e-6)pole.set(0,-1,0).projectOnPlane(axis);
  pole.normalize();
  const t=(l1*l1-l2*l2+d*d)/(2*d);
  const joint=a.clone().addScaledVector(axis,t).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-t*t)));
  aim(u,e,joint); aim(e,h,a.clone().addScaledVector(axis,d));
  h.quaternion.copy(h.parent.getWorldQuaternion(new Q()).invert().multiply(rot));
  return h.localToWorld(grip);
}
// Pick the anatomically near arm relative to the actor heading, then keep its
// palm locked to a reachable section of the actual moving rail. Other arm
// remains free for the natural counterbalance pose.
export function applyRailGrip(b, root, reaction, sample, remember, grip) {
  if (!reaction || reaction.amount < .008 || !reaction.side) return;
  const left=new V(1,0,0).applyQuaternion(root.getWorldQuaternion(new Q()));
  const hand = left.z*reaction.side >= 0 ? "l" : "r";
  const arm=b["upperarm_"+hand], shoulder=point(arm);
  const x=clamp(shoulder.x-49+.08*Math.sign(new V(0,0,1).applyQuaternion(root.getWorldQuaternion(new Q())).x),-9.9,9.9);
  const target=sample(x,reaction.side), tangent=sample(x+.07,reaction.side).sub(sample(x-.07,reaction.side)).normalize();
  const joints=["upperarm_","lowerarm_","hand_"].map(n=>b[n+hand]);
  const before=joints.map(j=>j.quaternion.clone());
  joints.forEach(remember);
  const result=gripRail(b,hand,target,tangent,root);
  const reachable=result.distanceTo(target)<.16;
  const weight=reaction.amount*(reachable?1:.56);
  joints.forEach((j,i)=>j.quaternion.slerp(before[i],1-weight));
  grip?.(hand,weight);
  return { hand, target, tangent, contact: b["hand_"+hand].localToWorld(palmInHand(hand)), weight };
}
