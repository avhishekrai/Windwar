import { trading } from "./villageTrade.js";
import * as T from "three";
import {bodyBlocks} from "./peopleCollision.js";
import {planCourtesy,moveCourtesy} from "./npcCourtesy.js";
import {createBrain,observeBrain,finishWork,metPlayer,meetNeighbor,loadNpcMemories,snapshotBrains,npcSaveKey,goalLabel,perceivedDanger} from "./npcBrain.js";
import { villagerRig } from "./villagerRig.js";
const speakers = {
  aama: "Aama",
  meal: "Aama",
  maya: "Maya",
  landing: "Lakeside elder",
  rai: "Sumi",
  limbu: "Nima",
  yakkha: "Mira",
  sunuwar: "Arun",
  rescue: "Pema",
  choice: "Dhanraj",
  harka: "Harka Baje",
  harvest: "Aama",
};
const reply = {
  Aama: (s) =>
    s.stage === 0
      ? "I can't find Baje's bag."
      : s.stage < 3
        ? "Leave a bowl for the lower houses. Their kitchen flooded."
        : s.stage < 10
          ? "Your grandfather tied blue thread along the path to his old hut."
          : s.stage === 10
            ? "Bring him home slowly, Kiran. I’ll keep the pot warm."
            : "Sit beside me. Tell me what you saw at the waterfall.",
  Maya: (s) =>
    s.stage < 5
      ? "Keep clear of the den above the inlet. Listen for the cubs."
      : "First row toward open water, then turn west. Look for the kitchen above the far bank.",
  Sumi: () =>
    "The cart wheels left ruts deep enough to fill with rain. Follow them uphill.",
  Nima: () =>
    "I used to count the harvest in baskets. This year I count how many families we can feed.",
  Mira: () =>
    "The spring turned brown before the storm. Ask Arun about the trucks.",
  Arun: (s) =>
    s.stage < 9
      ? "The blue marks on the stumps match the paint on the carts."
      : "The spring is clear again. We can mend the rest of the crossing.",
  "Lakeside elder": () =>
    "Stand still by the falls. There’s a quieter sound behind the water.",
  "Harka Baje": (s) =>
    s.stage === 10
      ? "Let me catch my breath. I can manage if we go slowly."
      : "You know the way now. Next time, take someone with you.",
  Dhanraj: (s) =>
    s.rescue
      ? "I owe these families more than an apology. I’ll help with the repairs."
      : "The bank is giving way. Throw me a rope!",
  Pema: (s) =>
    s.stage < 10
      ? "My family is up here! The path washed out below us."
      : "The seed grain stayed dry. We have enough for the next planting.",
  Tara: (s) =>
    s.stage < 3
      ? "The deer keep to the deep alders west of here. Leave the young ones be."
      : s.stage < 10
        ? "I put the good grain in baskets above the flood line."
        : "Aama saved you a place by the hearth.",
  Bir: () =>
    "I clear the steps before the baskets come down. Wet millet husks are slippery.",
  Dipa: () => "This open Than is where our village gives thanks for the land, water and ancestors. Each Kirat community honours its own ways.",
  Kaji: () => "The carving beside the sacred stone remembers Ban Jhakri, the forest teacher of old stories. The stone and the spirit memorial have their own places.",
  Lakpa: () => "I carry firewood before the evening rain.",
  Sanu: () => "The millet needs water, but the roots must not stay flooded.",
  Nawang: () => "We keep the water jars full for everyone.",
  Rupa: () => "The children play here where we can keep an eye on them.",
  Piku: () => "Look! I found a pretty leaf.",
  "Nima Junior": () => "I am helping to count the baskets.",
  "Tara Junior": () => "I like to play beside my family.",
  Sonam: () => "I want to help carry the seeds when I grow up.",
};
export const npcReplyNames=Object.freeze(Object.keys(reply));
export function npcLine(a,s,task=false,bridge=false){
  return !task&&a.route
      ? (a.work==="haul"?"Hold the line tight. I'll keep the tension on this side.":bridge?"We can carry our baskets across again. Watch your footing.":"Bring the timber. The rope is waiting at the west landing.")
      : !task&&(a.work==="feed" || (a.work==="carry"&&a.name==="Bir"))
        ? (a.name==="Bir"?"The cows need fresh fodder. I'll check the water while they eat.":"I keep the chicks close to their mother. The goats get their hay next.")
        : reply[a.name]?.(s);
}
export function villagers(world, ui, hero) {
  const people = [],
    byName = new Map(),
    pot = new T.Vector3(9, 0, -18);
  let nearest = null,
    clock = 0;
  function bodySize(a){const child=a.brain.profile.child;return child?[.215,1.08+(a.brain.profile.age-6)*.09]:[.32,1.76];}
  world.personBlocked=(fromX,fromZ,x,y,z,r,h,ignore)=>people.some(a=>{
    const o=a.root;if(o===ignore||!o.visible)return false;
    const [radius,size]=bodySize(a),sleeping=!!o.userData.sleeping;
    return bodyBlocks(fromX,fromZ,x,z,y,r,h,o.position,sleeping?radius*1.18:radius,sleeping?Math.min(.70,size):size);
  });
  const previousPose=ui.restorePose;
  ui.restorePose=()=>{deals.undo();previousPose?.()};
  const memories=loadNpcMemories(ui.npcStorage);
  ui.saveNpcBrains=()=>{if(!ui.npcStorage||ui.titleOpen||ui.cinematic||ui.menuReplay)return;try{ui.npcStorage.setItem(npcSaveKey,JSON.stringify(snapshotBrains(people)))}catch{}};
  ui.npcLife=()=>people.map(a=>({name:a.name,role:a.brain.profile.role,goal:a.brain.goal,reason:a.brain.reason,visits:a.brain.visits,hunger:a.brain.hunger,fatigue:a.brain.fatigue,completed:a.brain.completed}));
  let activePlayer=null;
  const physical=()=>!ui.cinematic&&!ui.titleOpen&&!ui.menuReplay;
  const playerBlocks=(a,fromX,fromZ,x,y,z)=>{
    const [r,h]=bodySize(a),blocked=physical()&&activePlayer&&!ui.boat?.aboard&&bodyBlocks(fromX,fromZ,x,z,y+.08,r,h-.11,activePlayer,.29,1.77);
    if(blocked&&Math.hypot(x-fromX,z-fromZ)>.002&&!a.yieldAttempt)a.yieldAttempt={x:x-fromX,z:z-fromZ};
    return blocked;
  };
  function courtesy(a,p,dt) {
    const v=a.root.position,b=a.brain,eligible=physical()&&activePlayer&&dt>0&&!ui.photo&&!ui.boat?.aboard&&
      !a.root.userData.sleeping&&!a.indoor&&!a.bedRoute&&!deals.trading(a)&&!a.chat&&ui.npcSpeech?.speaker!==a.name&&
      (a.job!=="special"||a.released)&&b.goal!=="flee"&&Math.abs(v.y-p.y)<.85&&Math.hypot(v.x-p.x,v.z-p.z)<3.45&&
      !(world.bridgeDeck?.(v.x,v.z,v.y)!=null);
    if(!eligible){a.courtesy=null;a.blockedIntent=null;a.root.userData.yielding=false;return false;}
    a.yieldRetry=Math.max(0,(a.yieldRetry||0)-dt);
    const [radius,height]=bodySize(a);
    const opts={radius,height,ignore:a.root,bounds:a.family?.bounds,speed:b.profile.child?1.25:1.48};
    if(!a.courtesy&&!a.yieldRetry){
      a.courtesy=planCourtesy(v,p,world.playerMoveIntent,a.blockedIntent,world,opts);
      a.blockedIntent=null;
      if(!a.courtesy){a.yieldRetry=.18;a.root.userData.yielding=false;return false;}
    }
    if(!a.courtesy)return false;
    const step=moveCourtesy(a.courtesy,v,p,world.playerMoveIntent,world,opts,dt);
    if(step.done){a.courtesy=null;a.yieldRetry=step.blocked?.13:.32;a.root.userData.yielding=false;return false;}
    if(step.next){face(a,step.target.x,step.target.z,dt);v.set(step.next.x,step.next.y,step.next.z);}
    else if(a.courtesy.kind==="yield")face(a,p.x,p.z,dt);
    a.root.userData.yielding=true;
    // Courtesy pauses the original itinerary; it does not replace the NPC's
    // role, quest objective, bed path, or scheduled work.
    b.blockedTime=Math.max(0,b.blockedTime-dt);
    return true;
  }
  const deals=trading(world,ui,hero,people,face,playerBlocks);
  function person(pt, color, name, job = "idle", visualIndex = people.length, family = null) {
    const root = new T.Group();
    root.name = name;
    root.position.set(pt[0], world.heightAt(...pt), pt[1]);
    root.visible = false;
    world.scene.add(root);
    const a = {
      name,
      root,
      pt,
      index: people.length,
      visualIndex,
      job,
      family,
      chat: 0,
      brain:createBrain(name,people.length,memories),
      prev: root.position.clone(),
    };
    people.push(a);
    root.userData.brain=a.brain;
    if(family){root.userData.family={...family};root.userData.child=!!a.brain.profile.child;}
    byName.set(name, a);
    return root;
  }
  ui.villageChatterActors=state=>people.map(a=>({name:a.name,position:a.root.position,continuing:a.root.visible&&!a.root.userData.sleeping&&!a.indoor&&!a.bedRoute&&!a.workerRest&&a.chat<=0&&!deals.trading(a)&&!["sleep","flee","shelter"].includes(a.brain.goal),available:
    a.root.visible&&!a.root.userData.sleeping&&!a.indoor&&!a.bedRoute&&!a.workerRest&&!a.route&&!a.farmDuty&&
    !a.brain.profile.child&&a.job!=="special"&&a.job!=="shrine"&&a.name!==speakers[state.step]&&
    a.chat<=0&&!deals.trading(a)&&!["sleep","flee","shelter","quest","worship","meal"].includes(a.brain.goal)&&
    !["repair","cook","haul","feed","injured","sleep"].includes(a.work)
  }));
  ui.relocateNpc=(root,pt)=>{const a=people.find(n=>n.root===root);if(!a||a.released)return; a.released=true;a.pt=[...pt];a.dailyJob=a.name==="Dhanraj"?"carry":a.name==="Pema"?"sweep":"idle";root.position.set(pt[0],world.heightAt(...pt),pt[1]);a.prev.copy(root.position);};
  if (hero) {ui.speaker = (step) => byName.get(speakers[step])?.root.position;ui.cinematicActor=name=>byName.get(name)?.root;}
  ui.questHostStatus=step=>{
    const name=speakers[step]||(["fire","dry"].includes(step)?"Aama":null);
    const a=byName.get(name),d=world.household?.doors?.find(d=>d.beds.some(b=>b.name===name));
    if(!a||!d)return null;
    const waiting=!!(a.bedRoute||a.root.userData.sleeping);
    // Keep Kiran off the narrow door/bedroom exit lane so the host can pass.
    const z=d.z+3.05;const x=[d.x+1.35,d.x-1.35].find(x=>!world.blocked?.(x,world.heightAt(x,z)+.15,z,.29,1.55))??d.x+1.35;
    return {name,waiting,waking:!!a.root.userData.questWake,x,z};
  };
  function face(a, x, z, dt) {
    const r = a.root,
      v = r.position,
      angle = Math.atan2(x - v.x, z - v.z) - r.rotation.y;
    r.rotation.y +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-7 * dt));
  }
  // Bounded family courtyard: children alternate nearby waypoints under a
  // dedicated adult's supervision and retire to their own mats before dark.
  // This never uses the world-wide adult social or bridge pursuit routines.
  function familyRoutine(a,dt,hour,weather){
    const f=a.family,b=a.brain,p=a.root.position,child=!!b.profile.child;
    const retreat=b.goal==="flee";let home=retreat||b.goal==="familyRest"||b.goal==="sleep"||b.goal==="shelter"||b.goal==="rest"||b.goal==="meal"||hour<6||hour>=18.7||weather>.60;
    let goal=(home?f.home:f.play).slice();
    if(child&&!home){
      const supervisor=byName.get(f.guardian);
      if(!supervisor||Math.hypot(p.x-supervisor.root.position.x,p.z-supervisor.root.position.z)>3.4){goal=f.home.slice();home=true;}
      else {goal[0]+=(b.workSlot%2?-.36:.36);goal[1]+=(b.workSlot%2?.36:-.24);}
    }
    if(!child&&!home){goal[0]+=(b.workSlot%2?.30:-.30);goal[1]+=(b.workSlot%2?.30:-.25);}
    // If an abnormal predator/fire reaches the protected village, still stay
    // with the family instead of choosing a remote unsafe wilderness target.
    if(retreat&&b.danger){
      const safe=[f.home,...f.safe],danger=b.danger;
      goal=safe.reduce((best,q)=>Math.hypot(q[0]-danger.x,q[1]-danger.z)>Math.hypot(best[0]-danger.x,best[1]-danger.z)?q:best,safe[0]).slice();
    }
    const dx=goal[0]-p.x,dz=goal[1]-p.z,dist=Math.hypot(dx,dz),[r,h]=bodySize(a);
    if(dist>.11){
      face(a,goal[0],goal[1],dt);
      const step=Math.min(dist,dt*(child?(retreat?1.75:1.18):retreat?1.7:.98)*b.profile.pace);
      for(const angle of [0,.56,-.56,1,-1,1.4,-1.4]){
        const nx=p.x+step*(dx*Math.cos(angle)-dz*Math.sin(angle))/dist,nz=p.z+step*(dz*Math.cos(angle)+dx*Math.sin(angle))/dist;
        if(nx<f.bounds[0]||nx>f.bounds[1]||nz<f.bounds[2]||nz>f.bounds[3])continue;
        const gy=world.heightAt(nx,nz);
        if(Math.abs(gy-p.y)>.24||gy<1||world.blocked?.(nx,gy+.11,nz,r,h-.11))continue;
        if(physical()&&(playerBlocks(a,p.x,p.z,nx,gy,nz)||world.personBlocked(p.x,p.z,nx,gy+.06,nz,r,h-.08,a.root)))continue;
        p.set(nx,gy,nz);break;
      }
      return "idle";
    }
    if(home){if(b.goal==="meal")return "eat";if(child&&retreat)return "idle";if(child)return "sit";return "idle";}
    if(child){const g=byName.get(f.guardian);if(g)face(a,g.root.position.x,g.root.position.z,dt);return b.goal==="help"?"help":"play";}
    const patient=people.find(q=>q.family?.guardian===a.name&&q.root.visible);
    if(patient)face(a,patient.root.position.x,patient.root.position.z,dt);
    if(b.goal!=="flee"){b.goal="family";b.reason="Supervising children";}
    return a.name==="Sanu"?"sweep":"idle";
  }
  const workerNight=(a,hour,weather)=>!!world.workerRestSites?.[a.name]&&(hour>=18.05||hour<5.8||weather>.82)&&a.brain.goal!=="flee";
  // Route on the actual walkable outdoor grid. The final step is the open
  // veranda aisle beside the stool, never through a house or fence.
  function restPath(a,target){
    const v=a.root.position,step=.5,x0=Math.round(v.x/step),z0=Math.round(v.z/step),key=(x,z)=>x*8192+z;
    const queue=[{x:x0,z:z0,prev:null}],seen=new Set([key(x0,z0)]);
    for(let i=0;i<queue.length&&i<7000;i++){
      const q=queue[i],x=q.x*step,z=q.z*step;
      if(Math.hypot(x-target.x,z-target.z)<.52){
        const route=[{x:target.x,z:target.z}];for(let n=q;n?.prev;n=n.prev)route.push({x:n.x*step,z:n.z*step});return route.reverse();
      }
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
       const nx=q.x+dx,nz=q.z+dz,id=key(nx,nz),u=nx*step,w=nz*step;if(seen.has(id))continue;seen.add(id);
       const h=world.heightAt(u,w);if(h<=.25||Math.abs(h-world.heightAt(x,z))>.42||world.blocked?.(u,h+.23,w,.24,1.36))continue;
       if(Math.hypot(u-v.x,w-v.z)>42)continue;
       queue.push({x:nx,z:nz,prev:q});
      }
    }
    return null;
  }
  function workerRest(a,dt,hour,weather){
    if(!workerNight(a,hour,weather)){if(a.workerRest){a.workerRest=null;a.root.userData.sleeping=false;}return null;}
    const target=world.workerRestSites[a.name],v=a.root.position,r=a.workerRest??={path:null,i:0,wait:0};
    if(Math.hypot(v.x-target.x,v.z-target.z)<.15){
      face(a,v.x,v.z+1,dt);a.root.userData.sleeping=true;a.brain.goal=hour>=18.05||hour<5.8?"sleep":"shelter";a.brain.reason="Resting under the veranda";return "doze";
    }
    a.root.userData.sleeping=false;
    if(!r.path){if(r.wait>0){r.wait-=dt;return "idle";}r.path=restPath(a,target);r.i=0;if(!r.path){r.wait=1.2;return "idle";}}
    const q=r.path[r.i];if(!q){r.path=null;return "idle";}
    const dx=q.x-v.x,dz=q.z-v.z,dist=Math.hypot(dx,dz);if(dist<.075){r.i++;return "idle";}
    const step=Math.min(dist,dt*1.25),x=v.x+dx*step/dist,z=v.z+dz*step/dist,h=world.heightAt(x,z);
    if(world.blocked?.(x,h+.23,z,.23,1.36)||physical()&&(playerBlocks(a,v.x,v.z,x,h,z)||world.personBlocked(v.x,v.z,x,h+.08,z,.30,1.6,a.root))){
      r.wait+=dt;if(r.wait>.85){r.path=null;r.wait=.35;}return "idle";
    }
    r.wait=0;face(a,q.x,q.z,dt);v.set(x,h,z);return "idle";
  }
  function routine(a, dt, hour, weather, s) {
    if(a.family)return familyRoutine(a,dt,hour,weather);
    const b=a.brain,goal=b.goal;
    if (a.job === "shrine"&&goal!=="flee"&&(goal==="worship"||a.prayer?.phase==="worship"||a.prayer?.phase==="depart")) return world.shrine?.duty(a,dt,hour,goal==="worship"?weather:1) || "idle";
    const shelteredWork=workerRest(a,dt,hour,weather);if(shelteredWork)return shelteredWork;
    const workJob=a.dailyJob||a.job;
    const v = a.root.position,
      [x, z] = a.pt;
    const rest = hour < 5.5 || hour >= 19.5 || weather > 0.8;
    const morning = hour < 11,
      meal = hour < 8 || hour > 15;
    const cook = a.name === "Aama" && meal && s.stage < 11 && !rest;
    const end = b.workSlot%2===0;
    let gx = x + (end ? 1.65 : -1.24),
      gz = z + (end ? 0.65 : -0.48);
    if (rest || s.stage >= 11) {
      gx = x;
      gz = z;
    }
    if (cook) {
      gx = 8.26;
      gz = -18.05;
    }
    if (a.name === "Maya" && rest) {
      gx = x - 1.35;
      gz = z + 1;
    }
    const duty = goal==="flee"?null:a.farmDuty;
    const repair=world.floodRepairs?.assignment(a,s,hour,weather);
    if(repair){gx=repair.position.x;gz=repair.position.z;}
    if (duty) {
      gx = duty.gx;
      gz = duty.gz;
      if (duty.at) {
        face(a, ...duty.look, dt);
        duty.serve(dt);
        return "feed";
      }
    }
    let socialPartner=null;
    if(goal==="flee"&&b.danger){let dx=v.x-b.danger.x,dz=v.z-b.danger.z;if(Math.hypot(dx,dz)<.02){dx=Math.cos(a.index*2.4);dz=Math.sin(a.index*2.4);}const l=Math.hypot(dx,dz);gx=v.x+dx/l*5;gz=v.z+dz/l*5;}
    else if(!repair&&!duty&&!cook&&!rest){
      if(goal==="rest"||goal==="shelter"||goal==="meal"){gx=x;gz=z;}
      else if(goal==="watch"){gx=v.x;gz=v.z;}
      else if(goal==="social"&&b.partner){socialPartner=people.find(n=>n.brain.id===b.partner&&n.root.visible&&!n.indoor&&!n.bedRoute&&!n.route);if(socialPartner){const q=socialPartner.root.position,dx=v.x-q.x,dz=v.z-q.z,l=Math.hypot(dx,dz)||1;gx=q.x+(dx||.01)/l*1.25;gz=q.z+dz/l*1.25;}}
    }
    const dist = Math.hypot(gx - v.x, gz - v.z);
    if (dist > 0.07) {
      face(a, gx, gz, dt);
      const step = Math.min(dist, dt * (goal==="flee"?2.45:(a.name === "Aama" ? 0.84 : 1.13*b.profile.pace)));
      const dx = (gx - v.x) / dist,
        dz = (gz - v.z) / dist;
      const offsets=b.blockedTime>.9?[b.detour||1.27,-(b.detour||1.27),1.8,-1.8,0]:[0,.76,-.76,1.27,-1.27];let advanced=false;
      for (const offset of offsets) {
        const nx = v.x + step * (dx * Math.cos(offset) - dz * Math.sin(offset)),
          nz = v.z + step * (dz * Math.cos(offset) + dx * Math.sin(offset)),
          h = world.heightAt(nx, nz);
        if (
          h > 0.25 &&
          Math.abs(h - v.y) < 0.32 &&
          !world.blocked?.(nx, h + 0.24, nz, 0.22, 1.35) &&
          (!physical() || (!playerBlocks(a,v.x,v.z,nx,h,nz) && !world.personBlocked(v.x,v.z,nx,h+.08,nz,.32,1.65,a.root)))
        ) {
          v.set(nx, h, nz);advanced=true;if(offset)b.detour=offset;
          break;
        }
      }
      b.blockedTime=advanced?Math.max(0,b.blockedTime-dt*2):b.blockedTime+dt;
      return goal==="flee"?"idle":duty || (!rest && workJob === "carry"&&goal==="work") ? "carry" : "idle";
    }
    if(repair){
      face(a,repair.contact.x,repair.contact.z,dt);b.reason="Repairing a flood-damaged house";
      a.root.userData.floodRepair=repair;return "repair";
    }
    if (cook) {
      world.courtyardCooking=true;
      face(a, 9, -18, dt);
      return "cook";
    }
    if(socialPartner){face(a,socialPartner.root.position.x,socialPartner.root.position.z,dt);face(socialPartner,v.x,v.z,dt);socialPartner.invite={from:a,ttl:2.1};b.socialTime=(b.socialTime||0)+dt;if(b.socialTime>3){meetNeighbor(b,socialPartner.brain);meetNeighbor(socialPartner.brain,b);b.socialTime=0;}return "social";}
    b.socialTime=0;
    if(goal==="meal"&&!rest&&!cook)return "eat";
    if(goal==="watch"&&activePlayer){face(a,activePlayer.x,activePlayer.z,dt);return "idle";}
    face(a, x, z + 2, dt);
    if (rest || s.stage >= 11 || goal==="rest"||goal==="shelter"||goal==="quest"||goal==="flee") return "idle";
    return morning && workJob === "carry" && !end ? "sweep" : workJob==="shrine"?"idle":workJob;
  }
  function tick(dt, p, s, hour, weather, o,poseDt=dt) {
    clock += dt;
    activePlayer=p;
    nearest = null;
    let best = 2.65;
    const story = speakers[s.step],houseStory=story||(["build","fire","dry"].includes(s.step)?"Aama":undefined);
    deals.tick(dt,p,hour,weather,story);
    for (const a of people) {
      if(ui.food?.cast.includes(a.name)){
        a.animate??=villagerRig(hero,a.root,a.visualIndex,a.name,a);
        ui.food.place(a,poseDt);continue;
      }
      if(s.step==="meal"&&s.foodPhase&&(a.name==="Rupa"||a.name==="Sanu")){
        const r=a.root,x=a.name==="Sanu"?16.8:21.4;
        r.visible=true;r.position.set(x,world.heightAt(x,-13.7),-13.7);a.prev.copy(r.position);
        r.rotation.y=Math.atan2(p.x-x,p.z+13.7);
        a.animate??=villagerRig(hero,r,a.visualIndex,a.name,a);
        a.animate(poseDt,clock,0,s.foodPhase===2&&a.name==="Sanu"?"eat":"idle",p.distanceTo(r.position),null,null,0,false);
        continue;
      }
      if(ui.hearth&&a.name==="Aama"){
        const d=ui.aamaHouse,r=a.root,speaking=ui.cinematicSpeech?.speaker==="Aama";
        r.visible=true;r.position.set(d.x-.46,d.y+.16,d.z-.52);r.rotation.y=.87;
        a.animate??=villagerRig(hero,r,a.visualIndex,a.name,a);
        a.animate(poseDt,ui.hearth.time,0,speaking?"talk":"idle",2,null,null,speaking?ui.cinematicSpeech.amount:0,true);
        continue;
      }
      const v0=a.root.position,b=a.brain,pd=p.distanceTo(v0);
      a.yieldAttempt=null;
      a.farmDuty=a.family?null:world.farm?.care(a,hour,weather);
      if(a.workerRest&&!workerNight(a,hour,weather))workerRest(a,dt,hour,weather);
      if(physical()&&dt>0){
        const activeStory=a.job==="special"&&!a.released?(a.name==="Dancer"?"festival":a.name==="Harka Baje"||a.name==="Dhanraj"||a.name==="Pema"?"story":"mystery"):null;
        let partner=null,range=10;
        if(pd<60&&b.think<=dt)for(const other of people){if(other===a||other.brain.profile.child||other.family||other.job==="special"||other.route||other.indoor||other.bedRoute||!other.root.visible||other.name===story)continue;const d=v0.distanceTo(other.root.position);if(d<range){partner=other.brain.id;range=d;}}
        const danger=pd<80&&b.think<=dt?perceivedDanger(world,v0,9+b.profile.caution*4):null;
        observeBrain(b,dt,{hour,weather,work:a.work,offscreen:pd>49,special:activeStory,quest:a.name===story,questWake:a.name===houseStory&&!!a.root.userData.questWake,playerDistance:pd,care:!!a.farmDuty,worship:a.job==="shrine",earlyNight:a.job==="shrine"||!!world.workerRestSites?.[a.name],partner:b.think<=dt?partner:b.partner,interesting:pd>2&&pd<7&&(b.visits===0&&b.profile.curiosity>.82||b.visits>0&&b.trust>.58&&b.social>.42),danger});
      }
      const curfew=a.job==="shrine"&&(hour>=18||hour<5.8);
      const r = a.root,
        v = r.position,
        oldX=v.x,oldY=v.y,oldZ=v.z,oldDeck=a.deckOffset,
        yielding=courtesy(a,p,dt),
        crossing=!yielding&&!deals.trading(a)&&!a.family&&!a.indoor&&!a.bedRoute&&(b.goal!=="flee"||a.route)&&world.crossing?.duty(a,dt,hour,weather,s),
        d = p.distanceTo(v);
      if (a.job !== "special") {
        r.visible = d < (ui.pujaActive?48:a.index>=23?29:42);
        if (r.visible && !crossing && !yielding && !a.indoor && !a.bedRoute) v.y = world.heightAt(v.x, v.z);
      }
      if (!r.visible || d > 49) {
        r.visible = false;
        // Keep the routine on schedule even outside the animation draw distance.
        if(workerNight(a,hour,weather)){workerRest(a,dt,hour,weather);a.prev.copy(v);}
        else if(curfew){world.puja?.visitors.delete(a);world.household?.duty(a,dt,hour,weather,houseStory,face);a.prev.copy(v);}
        else if(world.puja?.visitors.get(a)?.returning){world.puja.duty(a,dt,face,story);a.prev.copy(v);}
        else if(a.family){if(d<75)familyRoutine(a,dt,hour,weather);a.prev.copy(v);}
        else if(!crossing&&a.job!=="special"&&(a.bedRoute||hour>=19.6||hour<5.8)){
          world.household?.duty(a,dt,hour,weather,houseStory,face);
          a.prev.copy(v);
        }
        continue;
      }
      const ambient = !deals.trading(a) && !a.bedRoute && !r.userData.sleeping && reply[a.name] && d < 2.65 && Math.abs(v.y - p.y) < 1.75;
      if (
        ambient &&
        (a.name === story || (d < best && (!nearest || nearest.name !== story)))
      ) {
        nearest = a;
        best = d;
      }
      a.chat = Math.max(0, a.chat - dt);
      if(d>3.2)a.greetTime=undefined;
      if(ambient&&d<1.75&&a.greetTime===undefined)a.greetTime=2.4+b.profile.sociability*1.4;
      if(a.greetTime!==undefined)a.greetTime=Math.max(0,a.greetTime-dt);
      if(a.invite){a.invite.ttl-=dt;if(a.invite.ttl<=0||a.invite.from.root.position.distanceTo(v)>2.1)a.invite=null;}
      const sceneActor=ui.cinematic&&a.name===ui.cinematicActorName&&d<6;
      const sceneSpeaking=sceneActor&&ui.cinematicSpeech?.speaker===a.name;
      const npcSpeaking=!ui.cinematic&&ui.npcSpeech?.speaker===a.name;
      const overheard=ui.villageChatter;
      const chatterActor=!ui.cinematic&&!npcSpeaking&&a.chat<=0&&overheard?.participants.includes(a.name);
      const chatterSpeaking=chatterActor&&overheard.speaker===a.name;
      const chatterPartner=chatterActor&&byName.get(overheard.participants.find(n=>n!==a.name))?.root;
      const repairingNow=world.floodRepairs?.assignment(a,s,hour,weather);
      const conversing =
        sceneActor || npcSpeaking || chatterActor || a.chat > 0 ||
        (!repairingNow && ambient && hour>=6 && hour<19.6 && !a.indoor && d < 1.75 && a.greetTime>0 && a.job !== "shrine") ||
        (ui.cinematic && a.name === ui.lastSpeaker && d < 4);
      const gathering=(!yielding&&!curfew&&!workerNight(a,hour,weather)&&!conversing&&!deals.trading(a)&&!crossing&&b.goal!=="flee")?world.puja?.duty(a,dt,face,story):null;
      delete r.userData.floodRepair;
      let work = "idle";
      if(yielding)work="idle";
      else if(deals.trading(a))work=deals.act(a,dt);
      else if(gathering)work=gathering;
      else if(crossing)work=crossing;
      else if(curfew&&!sceneActor&&!npcSpeaking&&a.chat<=0){world.puja?.visitors.delete(a);work=world.household?.duty(a,dt,hour,weather,houseStory,face)??routine(a,dt,hour,weather,s);}
      else if(workerNight(a,hour,weather)&&!sceneActor&&!npcSpeaking&&a.chat<=0){world.puja?.visitors.delete(a);work=workerRest(a,dt,hour,weather)??"idle";}
      else if(b.goal==="flee"&&(a.job!=="special"||a.released)&&!a.indoor&&!a.bedRoute)work=routine(a,dt,hour,weather,s);
      else if (conversing) {
        if(chatterActor&&chatterPartner){face(a,chatterPartner.position.x,chatterPartner.position.z,dt);work=chatterSpeaking?"talk":"idle";}
        else {
        face(a, p.x, p.z, dt);
        work = sceneActor?(sceneSpeaking?"talk":"idle"):(npcSpeaking||a.chat > 0 || ui.cinematic ? "talk" : "idle");
        }
      } else if(a.family)work=familyRoutine(a,dt,hour,weather);
      else if(!repairingNow&&a.invite&&!a.indoor&&!a.bedRoute&&!a.farmDuty&&!["meal","rest","shelter","sleep","quest","worship"].includes(b.goal)&&a.name!==story){face(a,a.invite.from.root.position.x,a.invite.from.root.position.z,dt);work="social";}
      else if (a.job !== "special"||a.released) work = world.household?.duty(a,dt,hour,weather,houseStory,face) ?? routine(a, dt, hour, weather, s);
      else if((a.name==="Pema"&&s.stage>=10)||(a.name==="Dhanraj"&&s.rescue)||(a.name==="Harka Baje"&&s.stage>=11))
        work=world.household?.duty(a,dt,hour,weather,houseStory,face)??(a.name==="Dhanraj"?"sweep":"idle");
      else if (a.name === "Dancer") work = "dance";
      else if (
        (a.name === "Harka Baje" && s.step === "harka") ||
        (a.name === "Dhanraj" && s.step === "choice") ||
        (a.name === "Pema" && s.step === "rescue")
      )
        work = "injured";
      else if (a.name === "Dhanraj" && s.rescue) work = "sweep";
      // Authored bed, shrine and bridge movements yield to the player, too.
      // Ordinary walking already tries side steps; a scripted move waits rather
      // than clipping through the player or cutting through a wall.
      if((v.x!==oldX||v.z!==oldZ)&&playerBlocks(a,oldX,oldZ,v.x,v.y,v.z)){
        v.set(oldX,oldY,oldZ);a.deckOffset=oldDeck;
        const attendee=world.puja?.visitors.get(a);
        if(attendee)attendee.stuck=(attendee.stuck||0)+dt;
        if(work!=="sleep")work="idle";
      }
      if(!yielding&&a.yieldAttempt&&Math.hypot(v.x-oldX,v.z-oldZ)<Math.max(.003,dt*.1))a.blockedIntent=a.yieldAttempt;
      else if(!yielding&&Math.hypot(v.x-oldX,v.z-oldZ)>Math.max(.003,dt*.1))a.blockedIntent=null;
      a.work = work;
      if(work==="repair"&&r.userData.floodRepair){world.floodRepairs?.active.add(a.name);const phase=Math.floor((clock+a.index*1.31)*1.65);if(((clock+a.index*1.31)*1.65)%1>.73)world.floodRepairs?.worked(r.userData.floodRepair,v,phase,p);}
      const speed = dt
        ? Math.min(3.4, Math.hypot(v.x - a.prev.x, v.z - a.prev.z) / dt)
        : 0;
      a.prev.copy(v);
      if(physical()&&dt>0&&speed<.12)finishWork(b,dt,work);
      if (hero && poseDt) {
        a.poseDebt=(a.poseDebt||0)+poseDt;
        const interval=r.userData.drumPose||deals.trading(a)?0:d>31?.115:d>18?.055:0;
        if(a.animate&&a.poseDebt<interval)continue;
        const poseStep=a.poseDebt;a.poseDebt=0;
        a.animate ??= villagerRig(hero, r, a.visualIndex, a.name,a);
        if (work === "cook") pot.y = world.heightAt(9, -18) + 0.668;
        a.animate(poseStep, clock + a.index * 1.31, speed, work, d, a.indoor && a.pot ? a.pot : pot, crossing ? a.bridgeReaction : null,sceneSpeaking?ui.cinematicSpeech.amount:npcSpeaking?(ui.npcSpeech.amount||0):chatterSpeaking?(overheard.amount||0):ui.pujaSpeaker===a.name?.23+.42*Math.abs(Math.sin(clock*12)):0,!!a.indoor);
      }
    }
    if(poseDt)deals.draw();
    const quest = story && byName.get(story);
    const atGoal =
      o.target &&
      o.distance <= (quest ? 2.65 : 4) &&
      !["dry", "camp", "listen", "row", "fire", "escort"].includes(s.step);
    const talkable =
      nearest && !ui.boat?.aboard && !ui.cinematic && !ui.photo && !ui.aim;
    ui.trader=talkable && !nearest.route && !nearest.indoor && Math.abs(nearest.root.position.y-p.y)<.31 && !nearest.brain.profile.child && nearest.brain.profile.role!=="Forest figure" && !["sleep","flee","mystery"].includes(nearest.brain.goal)?nearest.brain:null;
    ui.nearbyNpc=nearest?{name:nearest.name,role:nearest.brain.profile.role,goal:nearest.brain.goal,reason:nearest.brain.reason,label:nearest.work==="repair"?"Repairing house":goalLabel[nearest.brain.goal],visits:nearest.brain.visits}:null;
    ui.talkPrompt =
      talkable && (!atGoal || nearest === quest) && s.step !== "choice"
        ? "Y   Talk to " + nearest.name + "  |  " + (nearest.work==="repair"?"Repairing house":goalLabel[nearest.brain.goal]) + (nearest.brain.visits>0?"  ·  Familiar":"")
        : "";
  }
  ui.endNpcChat = name => { const a=byName.get(name);if(a)a.chat=0; };
  ui.converse = (s, o) => {
    ui.lastConversation=null;
    const active = byName.get(speakers[s.step]);
    const task =
      o.target &&
      o.distance <= (active ? 2.65 : 4) &&
      !["dry", "camp", "listen", "row", "fire", "escort"].includes(s.step);
    const a = task ? active : nearest;
    if (
      !a ||
      ui.boat?.aboard ||
      ui.aim ||
      !a.root.visible ||
      (task && a !== nearest)
    )
      return;
    a.chat = 4.7;
    metPlayer(a.brain,s.respect??0);ui.saveNpcBrains?.();
    ui.lastSpeaker = a.name;
    ui.meet?.(a.name);
    const en=npcLine(a,s,!!task,!!ui.campInfo?.().bridge);
    if(en)ui.lastConversation={speaker:a.name,en,position:a.root.position,task:!!task};
    // Keep the earlier API: an ambient conversation returns text, while a
    // quest interaction returns undefined so the mission still receives KeyY.
    if(!task&&en)return a.name+" • "+en;
  };
  return { person, tick };
}
