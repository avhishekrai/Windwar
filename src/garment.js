import {DynamicDrawUsage, MathUtils, Vector3} from "three";
import {wind, windDirection} from "./weatherUniforms.js";

const smooth=MathUtils.smoothstep, clamp=MathUtils.clamp;

// A strip of coupled springs follows each garment from its anchored seam.
// Interpolate the strip on the original bind mesh so bone animation, morphs
// and the shadow pass all see the same folds. All forces use metres and seconds.
export function garment(mesh, actor, style="outfit") {
  const g=mesh.geometry, pos=g.attributes.position, guide=style==="parka";
  const loose=style==="Gunyu" || style==="Daura hem";
  const scale=guide?100:1, reach=loose?(style==="Gunyu"?.115:.064):guide?.024:.036;
  const rest=pos.array.slice(), indices=[], params=[];
  pos.setUsage(DynamicDrawUsage);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)/scale, y=pos.getY(i)/scale, z=pos.getZ(i)/scale;
    let row, freedom;
    if(loose){
      row=g.attributes.uv.getY(i);
      freedom=smooth(row,.08,.86);
    }else{
      // T-pose atlas: keep hands, neck, footwear and joint contacts fixed.
      const arm=smooth(Math.abs(x),.21,.34);
      const jacket=smooth(y,.94,1.025)*(1-smooth(y,1.34,1.52));
      const sleeve=smooth(y,1.18,1.34)*(1-smooth(y,1.47,1.55))*(1-smooth(Math.abs(x),.60,.72));
      const pants=smooth(y,.105,.24)*(1-smooth(y,.76,.97));
      freedom=(1-arm)*(jacket+.58*pants)+arm*.58*sleeve;
      const leg=1-smooth(y,.86,1.02);
      const body=leg*(.98-y)/.82+(1-leg)*(1.54-y)/.54;
      row=arm*Math.abs(x)/.72+(1-arm)*body;
    }
    if(freedom<=0)continue;
    const r=clamp(row,0,.99999)*8;
    indices.push(i);
    params.push(Math.floor(r),r%1,freedom*scale,Math.sin(x*21+z*13+y*17),Math.cos(x*18-z*14+y*21));
  }
  const ids=new Uint32Array(indices), weights=new Float32Array(params);
  const last=new Vector3(), velocity=new Vector3(), delta=new Vector3();
  const offset=new Float32Array(27), speed=new Float32Array(27);
  let started=false,time=0,previousYaw=0;
  function update(dt,{wet=0,covered=false,resting=false,gust=0}={}){
    if(!(dt>0))return;
    const p=actor.position, yaw=actor.rotation.y;
    delta.subVectors(p,last);
    if(!started||dt>.3||delta.length()>1.5){
      started=true;delta.setScalar(0);velocity.setScalar(0);offset.fill(0);speed.fill(0);previousYaw=yaw;
    }
    last.copy(p);
    delta.multiplyScalar(1/dt).clampLength(0,9);
    const turn=clamp(Math.sin(yaw-previousYaw)/dt,-5,5);
    previousYaw=yaw;
    const air=covered?0:Math.min(3,wind.value+gust*1.8);
    const wx=air*windDirection.value.x-.36*delta.x-.22*(delta.x-velocity.x);
    const wz=air*windDirection.value.y-.36*delta.z-.22*(delta.z-velocity.z);
    const bounce=clamp((velocity.y-delta.y)*.17,-.8,.8);
    velocity.lerp(delta,1-Math.exp(-10*dt));
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const dx=wx*c-wz*s-turn*.18, dz=wx*s+wz*c;
    const strength=resting?0:reach*(1-.68*wet);
    const pressure=Math.min(2.8,Math.hypot(dx,dz));
    const steps=Math.ceil(Math.min(.12,dt)*120), h=Math.min(.12,dt)/steps;
    for(let step=0;step<steps;step++){
      time+=h;
      for(let j=1;j<=8;j++){
        const t=j/8, phase=time*(7+pressure*2)-t*4+p.x*.09+p.z*.13;
        const load=t*strength*(.46+.1*Math.sin(phase));
        const stiffness=(loose?125:225)/(1+wet*.6);
        for(let axis=0;axis<3;axis++){
          const k=j*3+axis;
          const target=load*(axis===0?dx:axis===2?dz:bounce+pressure*(.16+.29*Math.sin(phase)));
          const bend=offset[k-3]+offset[j===8?k:k+3]-2*offset[k];
          speed[k]+=h*(stiffness*(target-offset[k])+270*bend-(13+wet*10)*speed[k]);
        }
      }
      for(let k=3;k<27;k++)offset[k]=clamp(offset[k]+h*speed[k],-reach,reach);
    }
    for(let n=0,w=0;n<ids.length;n++,w+=5){
      const k=ids[n]*3,a=weights[w]*3,f=weights[w+1],m=weights[w+2];
      const lift=offset[a+1]*(1-f)+offset[a+4]*f;
      pos.array[k]=rest[k]+m*(offset[a]*(1-f)+offset[a+3]*f+lift*weights[w+3]*.58);
      pos.array[k+1]=rest[k+1]+m*lift;
      pos.array[k+2]=rest[k+2]+m*(offset[a+2]*(1-f)+offset[a+5]*f+lift*weights[w+4]*.58);
    }
    pos.needsUpdate=true;
  }
  return update;
}
