import * as T from "three";
const V=T.Vector3,Q=T.Quaternion, smooth=T.MathUtils.smoothstep;
export function seesTeacher(world,eye,forward,spot){
  const ray=new V(spot.x,spot.y+1.14,spot.z).sub(eye),distance=ray.length();
  if(distance>32||distance<.1||ray.normalize().dot(forward)<.57)return false;
  for(let i=.65;i<distance-.4;i+=.45){
    const x=eye.x+i*ray.x,y=eye.y+i*ray.y,z=eye.z+i*ray.z;
    if(world.heightAt(x,z)>y||world.blocked(x,y,z,.07,.12))return false;
  }
  return true;
}

export function woodlandReaction(hero,world,camera){
  const b=hero.visual.lookup,eye=new V(),front=new V(),target=new V(),ndc=new V();
  let listen=0,yaw=0,pitch=0,age=10,seen=false;
  const fx={fear:0,blink:0,recoil:0,yaw:0};
  function update(dt,blocked){
    if(!dt)return fx;
    const spirit=world.forestFigure;
    if(!spirit)seen=false;
    if(blocked){
      listen=yaw=pitch=0;age=10;
      fx.fear=fx.blink=fx.recoil=fx.yaw=0;return fx;
    }
    const root=hero.root;
    eye.copy(root.position);eye.y+=1.73;
    front.set(0,0,1).applyQuaternion(root.quaternion);
    if(world.drumCue){
      const {x,z}=world.drumCue;
      target.set(x,world.heightAt(x,z)+1.26,z);listen=1.65;
    }
    age+=dt;
    if(spirit&&spirit.userData.forestFade>.5){
      camera.updateMatrixWorld(true);
      ndc.copy(spirit.position);ndc.y+=1.14;ndc.project(camera);
      if(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1&&seesTeacher(world,eye,front,spirit.position)){
        if(!seen){age=0;seen=true;}
        target.copy(spirit.position);target.y+=1.16;listen=.88;
      }
    }
    const dx=target.x-eye.x,dz=target.z-eye.z;
    const turn=Math.atan2(dx*front.z-dz*front.x,dx*front.x+dz*front.z);
    const weight=smooth(listen,0,.72);
    yaw=T.MathUtils.damp(yaw,T.MathUtils.clamp(turn,-1.32,1.32)*weight,8,dt);
    pitch=T.MathUtils.damp(pitch,T.MathUtils.clamp(Math.atan2(eye.y-target.y,Math.hypot(dx,dz)),-.3,.36)*weight,7,dt);
    listen=Math.max(0,listen-dt);
    fx.yaw=yaw;
    fx.fear=smooth(age,0,.12)*(1-smooth(age,.85,3.35));
    fx.blink=smooth(age,0,.05)*(1-smooth(age,.055,.17));
    fx.recoil=smooth(age,0,.155)*(1-smooth(age,.16,.82));
    return fx;
  }
  // Applied after retargeting, so locomotion and player input keep their own timing.
  function pose(){
    if(Math.abs(yaw)+Math.abs(pitch)+fx.fear<.001)return;
    const q=hero.root.getWorldQuaternion(new Q()),r=fx.recoil;
    function rotate(bone,x,y,z){
      const local=bone.parent.getWorldQuaternion(new Q()).invert().multiply(q);
      bone.quaternion.premultiply(local.clone().multiply(new Q().setFromEuler(new T.Euler(x,y,z))).multiply(local.invert()));
    }
    rotate(b.Spine1,-.165*r,yaw*.18,0);
    rotate(b.Neck,pitch*.4+.045*r,yaw*.34,0);
    rotate(b.Head,pitch*.6+.09*r-.028*fx.fear,yaw*.48,-.04*Math.sin(yaw));
    for(const [s,sign] of [["Right",-1],["Left",1]]){
      rotate(b[s+"Shoulder"],0,0,sign*.13*r);
      rotate(b[s+"Arm"],-.30*r,0,sign*(.11*r+.04*fx.fear));
      rotate(b[s+"ForeArm"],-(s==="Right"?1.26:.65)*r-.24*fx.fear,sign*.42*r,-sign*.27*r);
    }
  }
  return {update,pose,fx};
}
