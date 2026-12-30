import {forestSite,jungle} from "./valleyMap.js";
import {reflections} from "./forestSound.js";
import {spatialCall} from "./wildlifeAudio.js";
import {MathUtils} from "three";

export function inDeepForest(p){
  return jungle(p.x,p.z)>.42 && forestSite(p.x,p.z,p.y);
}

// Pick a real trunk in the loaded forest. Leave room for a short retreat
// around its side, and reject ridges or other trees blocking the first glimpse.
export function findGlimpse(world,p,az,random){
  const options=[],seen=new Set();
  for(let i=Math.floor(p.x/8)-3;i<=Math.floor(p.x/8)+3;i++)
  for(let j=Math.floor(p.z/8)-3;j<=Math.floor(p.z/8)+3;j++){
    for(const row of world.obstacles?.get(i*4096+j)??[]){
      if(seen.has(row)||row[4]<4)continue;
      seen.add(row);
      const [x,y,z,r]=row,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
      if(d<9||d>22||Math.abs(y-p.y)>5||-(dx*Math.sin(az)+dz*Math.cos(az))/d<.64)continue;
      const ux=dx/d,uz=dz/d,sign=random()<.5?-1:1;
      const side=r+.74;
      const path=t=>({x:x+ux*(.2+t*1.35)+sign*uz*side*(1-t*t),
                      z:z+uz*(.2+t*1.35)-sign*ux*side*(1-t*t)});
      const start=path(0),h=world.heightAt(start.x,start.z);
      if(!forestSite(start.x,start.z,h)||jungle(start.x,start.z)<.2)continue;
      let clear=true;
      for(let k=0;k<=6;k++){
        const a=path(k/6),s=world.sample(a.x,a.z);
        if(s.slope>.82||s.h<1||world.blocked(a.x,s.h+.08,a.z,.27,1.58)){clear=false;break;}
      }
      for(let k=1;clear&&k<d-.5;k+=.7){
        const u=k/d,ax=p.x+(start.x-p.x)*u,az0=p.z+(start.z-p.z)*u,ay=p.y+1.6+(h-p.y-.36)*u;
        if(world.heightAt(ax,az0)>ay||world.blocked(ax,ay,az0,.08,.16))clear=false;
      }
      if(clear)options.push(path);
    }
  }
  return options[Math.floor(random()*options.length)];
}

export function forestVisits(world,audio,random=Math.random){
  let wait=19+random()*33,encounter=null,misses=0;
  return function update(dt,p,hour,az,blocked){
    if(blocked||!inDeepForest(p)){
      encounter=null;wait=Math.max(wait,12);return null;
    }
    const dusk=hour>=17||hour<6;
    if(!encounter){
      wait-=dt*(dusk?1:.74);
      if(wait>0)return null;
      wait=48+random()*104;
      const visual=misses>=3||random()<(dusk?.53:.33);
      const path=visual?findGlimpse(world,p,az,random):null;
      misses=path?0:misses+1;
      const theta=az+(random()-.5)*4.8,range=13+random()*16;
      const source=path?path(0):{x:p.x-Math.sin(theta)*range,z:p.z-Math.cos(theta)*range};
      encounter={source,path,t:0,lastBeat:-10,retreat:3.8+random()*1.8,
        beats:path?[0,1.32+random()*.22,2.06+random()*.25,2.89+random()*.17]:[0,.34+random()*.52,1.75+random()*.52,2.57+random()*.23].slice(0,2+Math.floor(random()*3)),
        pitch:.77+.32*random()};
    }
    const e=encounter;
    e.t+=dt;
    const {pan,distance}=spatialCall(e.source.x,e.source.z,p.x,p.z,az,45);
    if(distance>40){encounter=null;return null;}
    if(e.beats.length&&e.t>=e.beats[0]){
      e.beats.shift();e.lastBeat=e.t;
      if(audio.drum(pan,(.76-.012*distance)*(.74+random()*.26),e.pitch*(.95+.1*random()),{distance,taps:reflections(world,p,e.source,az)})!==false)world.drumCue=e.source;
    }
    if(distance<7){e.retreat=Math.min(e.retreat,e.t);e.beats.length=0;}
    const elapsed=e.t-e.retreat;
    if(elapsed>1.55||distance<3.8){encounter=null;return null;}
    if(!e.path||e.t<.65)return null;
    const u=MathUtils.smoothstep(elapsed,0,1.55),a=e.path(u),next=e.path(Math.min(1,u+.02));
    const face=Math.atan2(p.x-a.x,p.z-a.z),turn=Math.atan2(next.x-a.x,next.z-a.z)-face;
    const turnAngle=Math.atan2(Math.sin(turn),Math.cos(turn));
    const pose={since:e.t-e.lastBeat,until:(e.beats[0]??99)-e.t,
      leave:MathUtils.smoothstep(elapsed,-.45,.54),
      look:Math.sign(turnAngle)*(.47*MathUtils.smoothstep(elapsed,-.58,-.17)-.93*MathUtils.smoothstep(elapsed,.05,.6))*(1-MathUtils.smoothstep(elapsed,.68,1.24))};
    return {...a,pose,yaw:face+turnAngle*MathUtils.smoothstep(elapsed,-.17,.49),
      fade:MathUtils.smoothstep(e.t,.65,1.17)*(1-MathUtils.smoothstep(elapsed,.86,1.55))};
  };
}
