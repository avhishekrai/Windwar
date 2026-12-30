import {MathUtils} from "three";
import {spatialCall} from "./wildlifeAudio.js";
import {reflections} from "./forestSound.js";

const site={x:-1.3,z:-35.95};
const discussions=[
  ["The roof above our grain bin leaks. We moved the sacks into the kitchen.",
   "I have spare slate. I can come by after milking and help you lay it.",
   "I’ll bring a basket. Let’s get the grain out in the sun first."],
  ["My father can’t manage the steps to the spring anymore.",
   "Send his water pot with mine. I make the trip every morning.",
   "I’ll clear the loose stones and put a rail beside the steps."],
  ["My sister and I both need the upper channel for our seedlings.",
   "Could one household take the morning and the other the evening?",
   "Let’s walk the channel together tomorrow and see where it leaks."],
  ["The wind blew our goat pen open twice this week.",
   "There’s a spare latch at my house. Come and take it after the puja.",
   "I’ll bring bamboo to brace the gate before dark."]
];

// One shared walking map per gathering. Keep paths clear of buildings and
// leave the centre aisle free for the player and village mission objectives.
function walkingMap(world,player){
  const cells=new Map(),key=(x,z)=>x*1000+z;
  function open(x,z){
    if(Math.hypot(player.x-x/2,player.z-z/2)<.87)return false;
    const id=key(x,z);
    if(cells.has(id))return cells.get(id);
    const h=world.heightAt(x/2,z/2);
    const ok=h>1&&!world.blocked?.(x/2,h+.12,z/2,.33,1.48);
    cells.set(id,ok);return ok;
  }
  return function route(pos,dest){
    const x=Math.round(pos.x*2),z=Math.round(pos.z*2),queue=[{x,z}],seen=new Set([key(x,z)]);
    for(let i=0;i<queue.length&&i<6800;i++){
      let a=queue[i];
      if(Math.hypot(a.x/2-dest.x,a.z/2-dest.z)<(Math.hypot(dest.x-player.x,dest.z-player.z)<1.15?1.4:.38)){
        const path=[];
        for(;a;a=a.prev)path.push({x:a.x/2,z:a.z/2});
        return path.reverse();
      }
      for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const nx=a.x+u,nz=a.z+v,id=key(nx,nz);
        if(nx< -32||nx>64||nz< -86||nz>0||seen.has(id)||!open(nx,nz))continue;
        if(u&&v&&(!open(a.x,nz)||!open(nx,a.z)))continue;
        seen.add(id);queue.push({x:nx,z:nz,prev:a});
      }
    }
  };
}

export function villagePuja(world,ui,audio,random=Math.random){
  let wait=26+random()*48,session=null,topic=Math.floor(random()*discussions.length);
  const visitors=new Map();
  function finish(){
    for(const [a,r] of visitors)if(!r.returning){
      r.returning=true;r.arrived=false;r.i=Math.min(r.path.length-1,r.i-1);
      if(r.path[0]!==r.home)r.stuck=1;
    }
    session=null;ui.pujaLine="";ui.pujaSpeaker=null;ui.pujaActive=false;
  }
  function update(dt,p,hour,az,weather,blocked){
    const d=Math.hypot(p.x-site.x,p.z-site.z);
    if(!dt)return session?.appearance;
    if(blocked||hour<7||hour>19||weather>.78||d>46){
      if(session)finish();
      return;
    }
    if(!session){
      if(d>30||hour>17.9||weather>.58||visitors.size||(wait-=dt)>0)return;
      session={t:0,route:walkingMap(world,p),next:0,previous:-9,beat:0,seats:[],last:0};
      for(let row=0;row<4;row++)for(const s of [-1,1])for(let i=0;i<3;i++){
        const x=site.x+s*(.97+i*1.12),z=site.z+2.53+row*1.22-i*.14;
        if(!world.blocked?.(x,world.heightAt(x,z)+.12,z,.4,1.65))session.seats.push({x,z});
      }
      ui.pujaActive=true;wait=330+random()*270;
      topic=(topic+1)%discussions.length;
    }
    const e=session,t=e.t+=dt;
    if(t>69){finish();return;}
    const start=MathUtils.smoothstep(t,0,4),end=MathUtils.smoothstep(t,64,69);
    const x=site.x-2.45*(1-start+end),z=site.z-.24*(1-start+end);
    const beats=[1.32,.71,1.06,2.2];
    if(t>=e.next&&t<62){
      const {pan,distance}=spatialCall(x,z,p.x,p.z,az,45);
      const talk=t>=39&&t<57;
      if(distance<38&&audio.drum(pan,(talk?.2:.78)/(1+.042*distance),.94+.035*(e.beat%3),{distance,taps:reflections(world,p,{x,z},az)})!==false)
        world.drumCue={x,z};
      e.previous=t;e.next=t+(talk?4.6:beats[e.beat++%4]);
    }
    const arrived=[...visitors].filter(([a,r])=>r.arrived&&!a.brain.profile.child&&!a.chat);
    if(t>=39&&!e.speakers&&arrived.length>=2)e.speakers=arrived.map(([a])=>a);
    const turn=Math.floor((t-39)/6);
    ui.pujaSpeaker=null;
    ui.pujaLine=t<37?"The village jhakri is leading a puja at the shrine.":"";
    if(turn>=0&&turn<3&&e.speakers&&d<19&&!ui.npcSpeech?.speaker){
      const speaker=e.speakers[turn%e.speakers.length];
      if(visitors.get(speaker)?.arrived){
        ui.pujaSpeaker=speaker.name;
        ui.pujaLine=speaker.name+"  ·  "+discussions[topic][turn];
      }
    }
    e.appearance={x,z,yaw:1.45*(1-start)-1.55*end,fade:MathUtils.smoothstep(t,0,.9)*(1-MathUtils.smoothstep(t,68,69)),
      pose:{since:t-e.previous,until:t<62&&e.next<62?e.next-t:10,leave:1-start+end,look:.24*Math.sin(.61*t)}};
    return e.appearance;
  }
  function duty(a,dt,face,story){
    const p=a.root.position,e=session;
    let r=visitors.get(a);
    if(a.brain.goal==="flee"||a.indoor||a.route||a.bedRoute||a.name===story){
      if(r&&!a.family)visitors.delete(a);
      else if(r)r.returning=true;
      return;
    }
    if(!r){
      if(!e||e.t>23||e.t<e.last||a.job==="special"||a.pt[1]<-48||e.seats.length===0)return;
      e.last=e.t+.22;
      const seat=e.seats[0],path=e.route(p,seat);
      if(!path)return;
      e.seats.shift();r={path,i:0,route:e.route,home:path[0],seat};visitors.set(a,r);
    }
    if(r.stuck>.45){
      const path=r.route(p,r.returning?r.home:r.seat);
      if(path){
        // The first snapped grid point may be behind the walker.
        if(path.length>1)path.shift();
        r.path=r.returning?path.reverse():path;r.i=r.returning?r.path.length-1:0;
      }
      r.stuck=-.65;
    }
    const target=r.path[r.i];
    if(!target){
      if(r.returning){visitors.delete(a);return;}
      r.arrived=true;
      face(a,site.x,site.z,dt);
      if(ui.pujaSpeaker===a.name)return "talk";
      return e.t>31&&e.t<40||e.t>56&&e.t<65?"prayer":"idle";
    }
    const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
    if(d<.09){r.i+=r.returning?-1:1;return "idle";}
    face(a,target.x,target.z,dt);
    const step=Math.min(d,dt*(a.brain.profile.child?1.36:1.52));
    const x=p.x+dx*step/d,z=p.z+dz*step/d;
    const h=world.heightAt(x,z);
    if(world.blocked?.(x,h+.12,z,.23,1.38)){r.stuck=(r.stuck||0)+dt;return "idle";}
    p.set(x,h,z);
    return "idle";
  }
  return {update,duty,visitors};
}
