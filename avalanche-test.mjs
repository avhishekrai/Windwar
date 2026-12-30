import assert from "node:assert/strict";
import * as T from "three";
import { avalanche } from "./src/avalanche.js";
import {lineX,sectionAt,routeDistanceAtZ,routePointAtDistance} from "./src/summitRoute.js";
const pitchZ=-985;assert(sectionAt(pitchZ).rope);
for (const guided of [false, true])
  for (const dodge of [false, true]) {
    const keys = new Set(),
      leader = new T.Group(),
      p = new T.Vector3(lineX(pitchZ),300,pitchZ);
    leader.position.set(lineX(pitchZ-2),304,pitchZ-2);
    leader.visible=guided;leader.userData.onIce=false; // a walking guide can rescue too
    const world = {
      scene: new T.Scene(),
      sample: (x, z) => ({ h: 300 - (z-pitchZ) * 2 }),
      snowRate: 0.52,
      gust: 0.8,
      leader,
    };
    const slide = avalanche(world, p, keys);
    for (let i = 0; i < 2400; i++) assert.equal(slide.advance(0.05, 2), false);
    world.snowRate = 0.96;
    let started = false,
      dug = false,
      depth = 0;
    for (let i = 0; i < 1000; i++) {
      slide.advance(0.05, 2);
      if (!world.slide) {
        if (started) break;
        continue;
      }
      const e = world.slide;
      started = true;
      if (dodge) keys.add(e.side > 0 ? "KeyD" : "KeyA");
      assert.equal(e.guided, guided);
      depth = Math.max(depth, e.cover);
      if (e.message.includes("Digging you")) dug = true;
    }
    assert.ok(started && !world.slide);
    assert.equal(dug, guided && !dodge);
    assert.equal(depth, dodge ? 0 : 1);
    assert.equal(p.x,lineX(p.z));
    for (let i = 0; i < 300; i++) assert.equal(slide.advance(0.05, 2), false);
  }
console.log(
  "Avalanche thresholds, shelter, burial, guided and solo recovery, cooldown passed",
);

// A long walking traverse is the common case: the guide is neither roped nor
// tagged onIce. The avalanche must not lock W/S or prevent his rescue.
{
 const walkZ=-850;assert(!sectionAt(walkZ).rope);
 const s0=routeDistanceAtZ(walkZ),start=routePointAtDistance(s0),ahead=routePointAtDistance(s0+3);
 const player=new T.Vector3(start.x,100,start.z),leader=new T.Group(),keys=new Set();
 leader.position.set(ahead.x,100,ahead.z);leader.userData.onIce=false;
 const world={scene:new T.Scene(),sample:()=>({h:100}),snowRate:1,gust:.8,leader};
 const rescue=avalanche(world,player,keys);
 for(let i=0;i<500&&!world.slide;i++)rescue.advance(.05,.62);
 assert(world.slide?.guided,"a visible walking guide is a valid rescuer");
 const p0=player.clone();keys.add("KeyW");
 for(let i=0;i<24;i++)rescue.advance(.05,.62);
 assert(player.distanceTo(p0)>1.6&&world.slide.moving,"W must move during the warning");
 const p1=player.clone();keys.delete("KeyW");keys.add("KeyS");
 for(let i=0;i<12;i++)rescue.advance(.05,.62);
 assert(player.distanceTo(p1)>.7&&world.slide.moving,"S must move during the warning");
 keys.clear();
 let ready=false,dug=false,covered=false,movedGuide=false,previousDig=0,duringBurial=false;
 for(let i=0;i<800&&world.slide;i++){
   const e=world.slide;
   if(e.buried){duringBurial=true;keys.add("KeyW");}
   rescue.advance(.05,.62);
   if(!world.slide)break;
   const u=world.slide;
   if(u.buried){covered ||= u.cover>.5;ready ||= u.guideReady;
     if(u.dig>previousDig&&u.recoveredAt===null){assert(u.guideReady,"digging begins only after the guide arrives");dug=true;}
     previousDig=u.dig;
   }
   movedGuide ||= Math.hypot(u.guideX-ahead.x,u.guideZ-ahead.z)>.5;
 }
 assert(duringBurial&&covered&&ready&&dug&&movedGuide&&!world.slide,"walking guide must move to buried player, dig and recover");
 assert.equal(world.scene.getObjectByName("Avalanche runout").visible,false);
 console.log("Walking avalanche: W/S warning travel, nearby non-rope guide approach, digging after arrival and recovery verified.");
}