import {standingFloor} from "./standingFloor.js";
import * as T from "three";
import {snowLiftAt} from "./snowAccumulation.js";
// Rotate existing leg segments in world space, preserving bone lengths and ankle orientation.
// A stable anatomical knee pole avoids the backwards-knee flip when the target is nearly at full extension.
const gaitMemory=new WeakMap();
export function clearFooting(hero){gaitMemory.delete(hero);}
export const strideSpeed={walk:1.57,run:3.85,crouch_fwd_l:1.36};
export const movementSpeed={walk:2.14,run:5.3,crouch_fwd_l:1.32};
const point = (b) => b.getWorldPosition(new T.Vector3());
const orientation = (b) => b.getWorldQuaternion(new T.Quaternion());
export function aim(bone, end, target) {
  const base = point(bone);
  const delta = new T.Quaternion().setFromUnitVectors(
    point(end).sub(base).normalize(),
    target.clone().sub(base).normalize(),
  );
  const local = orientation(bone.parent);
  bone.quaternion.premultiply(
    local.clone().invert().multiply(delta).multiply(local),
  );
}
export function plantFeet(hero, world, options={}) {
  const dt=options.dt??1/60,clip=options.clip??"idle",walking=clip==="walk"||clip==="run"||clip==="crouch_fwd_l";
  let memory=gaitMemory.get(hero);
  if(!memory){memory={l:{},r:{}};gaitMemory.set(hero,memory);}
  const forward=new T.Vector3(0,0,1).applyQuaternion(hero.root.quaternion);
  const right=new T.Vector3(1,0,0).applyQuaternion(hero.root.quaternion);
  // The fixed foot-sole offset made both knees sit in a semi-crouch even
  // on level ground. Raise the pelvis slightly only in a relaxed stop,
  // solving toward the ORIGINAL animated feet to preserve ground contact.
  const rawFeet={};
  const standing=clip==="idle"&&!options.moving&&hero.visual?.appearance==="refined"&&hero.visual?.mesh?.name==="MainCharacterFBX"&&hero.boneByName.pelvis;
  const canRelax=standing||memory.idleLift>.001;
  if(canRelax){
   const heights=[];
   for(const side of ["l","r"]){
    const foot=hero.boneByName["foot_"+side],toe=hero.boneByName["ball_"+side];
    if(!foot)continue;
    const ankle=point(foot),toePoint=toe?point(toe):ankle.clone().addScaledVector(forward,.13);
    rawFeet[side]={ankle,toePoint};const floor=world.sample(ankle.x,ankle.z).h;
    heights.push(standingFloor(world,ankle.x,ankle.z,hero.root.position.y,floor));
   }
   const uneven=heights.length===2?Math.abs(heights[0]-heights[1]):.1;
   const desiredLift=standing?.033*(1-T.MathUtils.smoothstep(uneven,.025,.11)):0;
   memory.idleLift=T.MathUtils.damp(memory.idleLift||0,desiredLift,standing?9:18,dt);
   if(memory.idleLift>.0001&&hero.boneByName.pelvis){
    const pelvis=hero.boneByName.pelvis,worldPelvis=point(pelvis);worldPelvis.y+=memory.idleLift;
    pelvis.position.copy(pelvis.parent.worldToLocal(worldPelvis));pelvis.updateWorldMatrix(false,true);
   }
  }
  for (const side of ["l", "r"]) {
    const hip = hero.boneByName["thigh_" + side],
      knee = hero.boneByName["calf_" + side],
      foot = hero.boneByName["foot_" + side], toe=hero.boneByName["ball_"+side], remembered=memory[side];
    const a = point(hip),
      b = point(knee),
      c = rawFeet[side]?.ankle??point(foot);
    const baseGround=world.sample(c.x,c.z),floor=baseGround.h;
    const upper=a.distanceTo(b),lower=b.distanceTo(point(foot));
    if(upper<.05||lower<.05)continue; // Simplified gameplay test rigs have no physical legs.
    const sole=hero.visual?.mesh?.name==="MainCharacterFBX"?.045:0;
    const ground=standingFloor(world,c.x,c.z,hero.root.position.y,floor);
    const toePoint=rawFeet[side]?.toePoint??(toe?point(toe):c.clone().addScaledVector(forward,.13));
    function groundAt(x,z){return standingFloor(world,x,z,hero.root.position.y);}
    const toeGround=groundAt(toePoint.x,toePoint.z),heelGround=groundAt(c.x-forward.x*.075,c.z-forward.z*.075);
    const weight = 1 - T.MathUtils.smoothstep(c.y - hero.root.position.y, 0.12, 0.29);
    // Keep the terrain correction continuous as the sampled floor changes under a moving foot.
    const desired=T.MathUtils.clamp(ground-hero.root.position.y+sole,-.24,.48);
    // Terrain adjustment remains active on the uphill swing: otherwise toes cut directly into steep slopes.
    // Lowering is stance-only to preserve the natural swing arc; positive obstacles are cleared by both feet.
    const terrainWeight=desired>sole?(.65+.35*weight):weight;
    remembered.height=remembered.height==null?desired:T.MathUtils.damp(remembered.height,desired,29,dt);
    const original=orientation(foot),target=c.clone();
    target.y += remembered.height*terrainWeight;
    // An extra sole-clearance constraint handles a raised toe or heel ahead of the ankle.
    const minRise=Math.max(ground+.093-c.y,heelGround+.089-c.y,toeGround+.038-toePoint.y);
    if(minRise>target.y-c.y)target.y=c.y+Math.min(.52,minRise);
    // Snow is loose above the firm ground. Leave the planted foot buried,
    // but raise the swing foot over the powder instead of dragging its toe.
    if(walking&&options.moving&&Math.abs(ground-floor)<.035){
      const up=1/Math.sqrt(1+(baseGround.slope||0)**2);
      const powder=snowLiftAt({x:c.x,y:floor,z:c.z},up);
      const swing=Math.max(T.MathUtils.smoothstep(c.y-hero.root.position.y,.135,.235),T.MathUtils.smoothstep(toePoint.y-hero.root.position.y,.06,.16));
      target.y+=powder*swing*.94;
    }
    // During the planted half of a gait cycle, keep the shoe on its near-stationary world position.
    // Detect stance from the raw animated ankle and toe, independently of the character's movement.
    const relative=c.clone().sub(hero.root.position).dot(forward);
    const toeHeight=toe?point(toe).y-hero.root.position.y:c.y-hero.root.position.y-.075;
    const stance=walking&&!!options.moving&&remembered.relative!=null&&
      relative-remembered.relative<-.001&&toeHeight<.095&&c.y-hero.root.position.y<.21;
    remembered.relative=relative;
    // Expose the same true stance transition used by the foot plant solver.
    // A minimum swing time rejects tiny blending-induced contact flicker.
    const soundContact=!!options.onContact&&stance&&(remembered.soundAir??.20)>=.075;
    if(stance)remembered.soundAir=0;
    else remembered.soundAir=Math.min(1,(remembered.soundAir??.20)+dt);
    if(remembered.clip!==clip||!walking||!options.moving){
      remembered.anchor=null;remembered.lock=0;
    }
    remembered.clip=clip;
    if(stance&&!remembered.anchor)remembered.anchor=c.clone();
    remembered.lock=T.MathUtils.damp(remembered.lock||0,stance?1:0,stance?21:13,dt);
    if(remembered.anchor){
      let dx=remembered.anchor.x-c.x,dz=remembered.anchor.z-c.z;
      const limit=clip==="run"?.13:.10,dist=Math.hypot(dx,dz);
      if(dist>limit){const f=limit/dist;dx*=f;dz*=f;remembered.anchor.x=c.x+dx;remembered.anchor.z=c.z+dz;}
      target.x+=dx*remembered.lock;
      target.z+=dz*remembered.lock;
      if(!stance&&remembered.lock<.035)remembered.anchor=null;
    }
    if(!walking&&Math.abs(target.y-c.y)<.001&&target.distanceToSquared(c)<.000004)continue;
    const axis=target.clone().sub(a).normalize();
    if(axis.lengthSq()<.1)continue;
    // Leave a small, natural bend margin: fully extended IK has an ambiguous pole.
    const length=T.MathUtils.clamp(a.distanceTo(target),Math.abs(upper-lower)+.023,upper+lower-.007);
    target.copy(a).addScaledVector(axis,length);
    const along=(upper*upper-lower*lower+length*length)/(2*length);
    const pole=forward.clone().addScaledVector(right,side==="l"?.075:-.075);
    pole.addScaledVector(axis,-pole.dot(axis));
    if(pole.lengthSq()<1e-6){pole.copy(right);pole.addScaledVector(axis,-pole.dot(axis));}
    pole.normalize();
    const motionBend=b.clone().sub(a);motionBend.addScaledVector(axis,-motionBend.dot(axis));
    // Animation can be almost collinear or momentarily point the wrong way uphill.
    // Keep the intended front-facing knee and retain its natural lateral variation only when stable.
    const confidence=T.MathUtils.smoothstep(motionBend.length(),.025,.13);
    if(motionBend.lengthSq()>1e-7){
      motionBend.normalize();
      pole.lerp(motionBend,confidence*.58*T.MathUtils.smoothstep(motionBend.dot(pole),.30,.82)).normalize();
    }
    const mid=a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
    aim(hip,knee,mid);
    aim(knee,foot,target);
    foot.quaternion.copy(orientation(knee).invert().multiply(original));
    if(soundContact)options.onContact(side,point(foot));
  }
}
