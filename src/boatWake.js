import * as T from "three";
const V = T.Vector3;

// World-fixed ripple events and a bounded particle pool. Gliding and rowing
// leave trails behind rather than dragging the same waves along with the boat.
export function createBoatWake(capacity=24, particleCapacity=120) {
  const ripples=Array.from({length:capacity},()=>new T.Vector4(0,0,-100,0));
  const splash=Array.from({length:particleCapacity},()=>({born:-100,life:0,x:0,z:0,vx:0,vy:0,vz:0}));
  const positions=new Float32Array(particleCapacity*3), fades=new Float32Array(particleCapacity);
  let next=0, nextSplash=0, lastStern=-100, prevTime=-1;
  const oars=Array.from({length:2},()=>({wet:false,p:new V(),last:-100,valid:false}));
  const blade=new V();
  const rand=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  function ripple(x,z,time,strength) {
    ripples[next].set(x,z,time,strength);
    next=(next+1)%capacity;
  }
  function droplets(x,z,time,strength,vx,vz,count) {
    for(let i=0;i<count;i++){
      const k=nextSplash, p=splash[k];
      nextSplash=(nextSplash+1)%particleCapacity;
      const r=rand(k*9+time*237+i);
      const angle=rand(k*13+time*99)*Math.PI*2;
      p.born=time;p.life=.35+r*.37;
      p.x=x+(r-.5)*.16;p.z=z+(rand(k+time*312)-.5)*.16;
      p.vx=vx*.23+Math.cos(angle)*(.22+r*.8);
      p.vz=vz*.23+Math.sin(angle)*(.22+r*.8);
      p.vy=(.65+1.45*r)*Math.min(1.2,strength);
    }
  }
  function update(boat,time) {
    const dt=prevTime<0?0:Math.max(0,Math.min(.1,time-prevTime));
    prevTime=time;
    const signed=boat.speed(), speed=Math.abs(signed);
    const pos=boat.root.position, yaw=boat.yaw();
    if(dt>0 && speed>.16 && time-lastStern>.23){
      const sign=Math.sign(signed), rear=1.95*sign;
      ripple(pos.x+Math.sin(yaw)*rear,pos.z+Math.cos(yaw)*rear,time,.23+.17*Math.min(3,speed));
      lastStern=time;
    }
    for(let i=0;i<2;i++){
      const o=oars[i];
      if(!boat.aboard||!boat.oarBladePosition){o.wet=o.valid=false;continue;}
      boat.oarBladePosition(i,blade);
      const power=boat.rowingPower?.(i)||0;
      const surface=boat.surfaceHeightAt?.(blade.x,blade.z,time)||0;
      const wet=blade.y<surface+.055 && power>.09;
      const dx=o.valid?blade.x-o.p.x:0,dz=o.valid?blade.z-o.p.z:0;
      const velocity=dt>0?Math.hypot(dx,dz)/dt:0;
      const entry=wet&&!o.wet;
      const strike=wet&&o.wet&&time-o.last>.17&&velocity>.25;
      if(dt>0 && (entry||strike)){
        const strength=Math.min(1.25,(.48+velocity*.14)*power);
        ripple(blade.x,blade.z,time,strength);
        droplets(blade.x,blade.z,time,strength,dx/dt,dz/dt,entry?8:3);
        o.last=time;
      }
      o.p.copy(blade);o.wet=wet;o.valid=true;
    }
    let alive=0;
    for(let i=0;i<splash.length;i++){
      const p=splash[i],a=time-p.born,y=.035+p.vy*a-4.9*a*a;
      const active=a>=0&&a<p.life&&y>-.015;
      const k=i*3;
      if(active){
        positions[k]=p.x+p.vx*a;positions[k+1]=Math.max(.02,y);positions[k+2]=p.z+p.vz*a;
        fades[i]=Math.max(0,1-a/p.life);alive++;
      }else{positions[k+1]=-10;fades[i]=0;}
    }
    return alive;
  }
  return {ripples,positions,fades,update};
}

// Dense geometry near the player, progressively wider spacing in the distance.
// A surface-wide uniform grid has 32m cells, so nearby waves are almost flat.
export function waterGrid(span=5200, segments=160) {
  const geo=new T.PlaneGeometry(span,span,segments,segments);
  const p=geo.attributes.position,half=span*.5;
  function shape(value){const t=value/half;return half*(.012*t+.988*t**5);}
  for(let i=0;i<p.count;i++)p.setXY(i,shape(p.getX(i)),shape(p.getY(i)));
  p.needsUpdate=true;geo.computeBoundingSphere();
  return geo;
}
