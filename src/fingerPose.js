import * as T from "three";

// The supplied Mixamo hand was captured in a splayed T-pose. These are
// extra local angles relative to its own bind articulation, not a replacement
// skeleton. A relaxed hand has a gradual knuckle cascade; a closed grip is
// rounded to keep the thumb over (not through) the index finger.
const shapes={
  Thumb:{relaxed:[.12,.19,.13],closed:[.25,.37,.26],spread:[-.40,-.61]},
  Index:{relaxed:[.14,.23,.10],closed:[.67,1.04,.58],spread:[-.11,-.14]},
  Middle:{relaxed:[.19,.29,.12],closed:[.75,1.08,.59],spread:[0,0]},
  Ring:{relaxed:[.27,.38,.14],closed:[.83,1.14,.62],spread:[.08,.13]},
  Pinky:{relaxed:[.36,.44,.18],closed:[.90,1.18,.65],spread:[.18,.23]}
};
const X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1);
export function makeFingerPose(lookup){
  const fingers=[];
  for(const side of ["Left","Right"])for(const [digit,shape] of Object.entries(shapes))for(let j=0;j<3;j++){
    const bone=lookup[side+"Hand"+digit+(j+1)];
    if(!bone)continue;
    fingers.push({bone,rest:bone.quaternion.clone(),side:side==="Left"?"l":"r",mirror:side==="Left"?1:-1,shape,j});
  }
  const q=new T.Quaternion();
  function apply(grip,row){
    for(const f of fingers){
      const a=row?1:T.MathUtils.smoothstep(grip[f.side],0,1);
      const {relaxed,closed,spread}=f.shape;
      f.bone.quaternion.copy(f.rest);
      // Mirrored first-joint adduction narrows the splayed index and little
      // fingers while opposition guides the thumb across the palm.
      if(f.j===0)f.bone.quaternion.multiply(q.setFromAxisAngle(Z,f.mirror*T.MathUtils.lerp(spread[0],spread[1],a)));
      // Both sides of this Mixamo rig curl toward +Z around local +X.
      f.bone.quaternion.multiply(q.setFromAxisAngle(X,T.MathUtils.lerp(relaxed[f.j],closed[f.j],a)));
    }
  }
  return {apply,fingers};
}
