import {createCameraClearance} from "./cameraOcclusion.js";
import {standingFloor,recoverOverlap} from "./standingFloor.js";
import { waterLevel } from "./land.js";
import {routePointAtDistance} from "./summitRoute.js";
import {clearPersonOverlap} from "./peopleCollision.js";
import {relaxIdleArms} from "./restingArms.js";
import {jumpTimings} from "./jumpMotion.js";
import { plantFeet,clearFooting,movementSpeed,strideSpeed } from "./footing.js";
import {footfallClock} from "./footstepAudio.js";
import * as T from "three";
import { player, clock } from "./material.js";
export function controls(hero, camera, world, canvas, ui) {
  const p = hero.root.position,
    keys = new Set(),
    v = new T.Vector3(),
    dir = new T.Vector3(),
    focus = new T.Vector3();
  const boat = ui.boat;
  const cameraClearance=createCameraClearance(world),cameraEnd=new T.Vector3(),cameraSide=new T.Vector3();let talkView=0,talkSide=null;
  ui.player = p;
  let recoveryWait=0;
  let craftAngle=0,armRelax=0,jumpPrep=0;
  const footsteps=footfallClock();
  let yaw = 0,
    pitch = 0.13,
    az = 0,
    el = pitch,
    dist = 4.25,
    zoom = dist,
    first = false,
    grounded = true,
    jump = false,
    landing = 0,
    swim = false,
    lookYaw = 0, lookPitch = 0, lookAz = 0, lookEl = 0, wasFree = false;
  hero.root.rotation.y = Math.PI;
  const freeLook = () => !first && !ui.recovery && !ui.chore && !ui.photo && !ui.paused && !ui.cinematic &&
    (keys.has("AltLeft") || keys.has("AltRight"));
  function clearLook() {
    lookYaw = lookPitch = lookAz = lookEl = 0;
    wasFree = ui.freeLook = ui.bowFreeLook = false;
    ui.bowLookBlend = ui.bowLookYaw = ui.bowLookPitch = 0;
  }
  ui.freeLookRequested = freeLook;
  function reset(x = 0, z = 0, heading = 0) {
    clearLook();
    world.playerMoveIntent=null;
    ui.detachLine?.();
    clearFooting(hero);footsteps.reset();
    ui.cancelRecovery?.();ui.cancelVillageWork?.(false);
    boat.aboard = false;
    hero.root.rotation.set(0, Math.PI, 0);
    recoveryWait=0;
    p.set(x, Math.max(-1.36, world.sample(x, z).h), z);
    v.setScalar(0);
    grounded = true;
    swim = false;
    jump = false;
    jumpPrep=0;
    landing = 0;
    az = yaw = heading;
    player.value.copy(p);
    pitch = el = 0.13;
    hero.root.rotation.y = Math.PI;
  }
  reset();
  addEventListener("keydown", (e) => {
    if (!ui.paused && (e.code === "AltLeft" || e.code === "AltRight")) e.preventDefault();
    if (e.repeat || ui.paused || ui.cinematic) return;
    if (
      !ui.recovery && !ui.chore &&
      e.code === "KeyE" &&
      !ui.photo &&
      (boat.aboard || (!ui.patchBoat && boat.canBoard(p)))
    ) {
      e.stopImmediatePropagation();
      if (boat.aboard) {
        const exit = boat.exit();
        if (!exit) return;
        reset(exit.x, exit.z);
        p.copy(exit);
      } else {
        ui.cancelVillageWork?.();
        boat.aboard = true;
        v.setScalar(0);
        jump = swim = grounded = false;jumpPrep=0;
        first = false;
        yaw = az = boat.yaw();
        pitch = el = 0.32;
      }
      return;
    }
    keys.add(e.code);
    if (e.code === "Space") jump = true;
    if (e.code === "KeyV") { first = !first; clearLook(); }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  addEventListener("mousemove", (e) => {
    if (ui.paused || ui.cinematic || (!document.pointerLockElement && !e.buttons && !ui.aim && !freeLook()))
      return;
    if (freeLook()) {
      lookYaw -= e.movementX * 0.0024 * ui.sensitivity;
      lookPitch = T.MathUtils.clamp(lookPitch + e.movementY * 0.0022 * ui.sensitivity, -1.33 - pitch, 1.38 - pitch);
      return;
    }
    yaw -= e.movementX * 0.0024 * ui.sensitivity;
    pitch = T.MathUtils.clamp(
      pitch + e.movementY * 0.0022 * ui.sensitivity,
      -1.33,
      1.38,
    );
  });
  canvas.onwheel = (e) =>
    (zoom = T.MathUtils.clamp(
      zoom + e.deltaY * 0.004,
      1.9,
      ui.photo ? 30 : 10,
    ));
  return {
    reset,
    keys,
    resumeBoat(){clearLook();world.playerMoveIntent=null;v.setScalar(0);boat.aboard=true;grounded=swim=jump=false;jumpPrep=0;first=false;yaw=az=boat.yaw();pitch=el=.32;p.copy(boat.root.position);player.value.copy(p);clearFooting(hero);footsteps.reset();},
    visitBoat() {
      const { x, z } = boat.root.position;
      if (Math.abs(z + 122.5) < 0.2 && Math.abs(x) < 0.1) {
        reset(0, -118.9);
        pitch = el = 0.29;
      } else {
        const spot = boat.exit();
        if (spot) {
          reset(spot.x, spot.z);
          yaw = az = Math.atan2(spot.x - x, spot.z - z);
          pitch = el = 0.31;
        }
      }
      player.value.copy(p);
    },
    jump() {
      jump = true;
    },
    update(dt) {
      ui.restorePose?.();
      world.playerMoveIntent=null;
      world.crossing?.advance(ui.photo?0:dt,grounded&&!swim&&!boat.aboard,Math.hypot(v.x,v.z));
      az = T.MathUtils.damp(az, yaw, 28, dt);
      el = T.MathUtils.damp(el, pitch, 28, dt);
      const looking = freeLook();
      if (first || ui.recovery || ui.photo || ui.cinematic) clearLook();
      else if (wasFree && !looking) {
        lookAz = Math.atan2(Math.sin(lookAz), Math.cos(lookAz));
        lookYaw = lookPitch = 0;
      }
      lookAz = T.MathUtils.damp(lookAz, lookYaw, looking ? 20 : 9, dt);
      lookEl = T.MathUtils.damp(lookEl, lookPitch, looking ? 20 : 9, dt);
      wasFree = ui.freeLook = looking;
      const returning = Math.abs(lookAz) + Math.abs(lookEl) > 0.025;
      ui.bowFreeLook = !!ui.aim && (looking || returning);
      ui.aimYaw = az;
      ui.aimPitch = el;
      const headYaw = Math.atan2(Math.sin(lookAz), Math.cos(lookAz));
      ui.bowLookBlend = T.MathUtils.damp(ui.bowLookBlend || 0, ui.bowFreeLook ? 1 : 0, 10, dt);
      ui.bowLookYaw = T.MathUtils.damp(ui.bowLookYaw || 0, ui.bowFreeLook ? T.MathUtils.clamp(headYaw, -1.25, 1.25) : 0, 12, dt);
      ui.bowLookPitch = T.MathUtils.damp(ui.bowLookPitch || 0, ui.bowFreeLook ? T.MathUtils.clamp(-lookEl, -0.48, 0.55) : 0, 12, dt);
      const unarmed=!ui.aim && !(ui.equip>0) && !ui.recovery && !ui.cinematic;
      ui.headLookYaw=T.MathUtils.damp(ui.headLookYaw||0,unarmed?T.MathUtils.clamp(headYaw,-1.05,1.05):0,12,dt);
      ui.headLookPitch=T.MathUtils.damp(ui.headLookPitch||0,unarmed?T.MathUtils.clamp(-lookEl,-.38,.42):0,12,dt);
      // Ease around to the working side, then follow the hand back to the sling.
      const craft=ui.chore?.craft?ui.chore:null;
      if(craft && craft.orbit===undefined){
        const goal=craft.yaw+(craft.arrows ? .68 : -.68)-az;
        craft.orbit=Math.atan2(Math.sin(goal),Math.cos(goal));
      }
      craftAngle=T.MathUtils.damp(craftAngle,craft?craft.orbit*craft.view:0,8,dt);
      let cameraAz = az + lookAz + craftAngle;
      let cameraEl = T.MathUtils.clamp(el + lookEl, -1.33, 1.38);
      const deal=ui.chore?.exchange?ui.chore:null;
      if(deal){
        const delta=deal.yaw+1.84-cameraAz;
        cameraAz+=Math.atan2(Math.sin(delta),Math.cos(delta))*deal.view;
        cameraEl=T.MathUtils.lerp(cameraEl,.14,deal.view);
      }
      const homeJob=ui.chore?.home?ui.chore:null;
      if(homeJob){
        const delta=(homeJob.rack && homeJob.rack.phase!=="bed"?-.82:homeJob.kind==="bed"?1.44:homeJob.kind==="seat"?-2.36:-.73)-cameraAz;
        cameraAz+=Math.atan2(Math.sin(delta),Math.cos(delta))*homeJob.view;
        cameraEl=T.MathUtils.lerp(cameraEl,.32,homeJob.view);
      }
      const job = ui.recovery||ui.chore,
        down = (k) => keys.has(k),
        crouch = job ? job.crouch : down("ControlLeft") || down("ControlRight"),
        fast = !job && !ui.winded && !ui.aim && (down("ShiftLeft") || down("ShiftRight"));
      const heading = boat.yaw();
      if(ui.cinematic){keys.clear();jump=false;jumpPrep=0;v.x=v.z=0;}
      boat.update(dt, clock.value, keys, ui.photo || ui.cinematic);
      hero.setRowGrip?.(boat.aboard);
      let moving = false,
        deep = false;
      if (boat.aboard) {
        yaw += boat.yaw() - heading;
        hero.animate("idle", dt);
        boat.pose();
        grounded = swim = jump = false;
        clearFooting(hero);footsteps.reset();
      } else {
        dir
          .set(+down("KeyD") - down("KeyA"), 0, +down("KeyS") - down("KeyW"))
          .normalize()
          .applyAxisAngle(T.Object3D.DEFAULT_UP, az);
        let speed = swim
          ? fast
            ? 2.8
            : 1.83
          : crouch
            ? movementSpeed.crouch_fwd_l
            : fast
              ? movementSpeed.run
              : movementSpeed.walk;
        if (!job&&!swim)speed*=ui.altitudePace??1;
        if (job) {
          jump = false;jumpPrep=0;
          dir.copy(job.goal).sub(p);
          dir.y = 0;
          speed = job.started ? 0 : Math.min(1.75, dir.length() * 9);
          dir.normalize();
        }
        if (ui.photo) dir.setScalar(0);
        // Keep measured steps on the suspension bridge and its approaches.
        const crossing = world.crossing && Math.abs(p.x-49)<15 && Math.abs(p.z+82)<2;
        if(!job&&grounded&&!swim) {
          if(crossing) speed=Math.min(speed, fast ? 4.7 : 1.85);
          speed *= world.crossing?.speed?.() ?? 1;
        }
        // Publish the requested heading, even if physical collision prevents
        // translation. Nearby NPCs can clear the lane before actual contact.
        if(!ui.photo&&!ui.cinematic&&!ui.titleOpen&&!ui.menuReplay&&!job&&!swim&&grounded&&dir.lengthSq()>.001)
          world.playerMoveIntent={x:dir.x,z:dir.z,speed};
        for (let axis of ["x", "z"])
          v[axis] = T.MathUtils.damp(
            v[axis],
            dir[axis] * speed,
            grounded ? (crossing ? 15 : dir.lengthSq() ? 23 : 34) : 6,
            dt,
          );
        if (jump && grounded && !swim && !ui.photo && !job && jumpPrep<=0 && (world.crossing?.reaction?.()?.amount??0)<.55) {jumpPrep=jumpTimings.jump_prepare;landing=0;}
        jump = false;
        if(jumpPrep>0){
          if(!grounded||swim||ui.photo||ui.cinematic||job)jumpPrep=0;
          else{jumpPrep=Math.max(0,jumpPrep-dt);if(jumpPrep<=0){v.y=5.6;grounded=false;}}
        }
        const collidePeople=!ui.cinematic&&!ui.titleOpen&&!ui.menuReplay;
        if(collidePeople&&grounded&&!swim&&!job&&!ui.photo&&!crossing)clearPersonOverlap(p,world,crouch?.97:1.55);
        const beforeX=p.x,beforeZ=p.z;
        for (let axis of ["x", "z"]) {
          let prev = p[axis],
            old = world.sample(p.x, p.z).h;
          p[axis] = T.MathUtils.clamp(prev + dt * v[axis], -5100, 5100);
          let { h, slope } = world.sample(p.x, p.z);
          if (
            (p.y > -1.86 &&
              Math.hypot(
                p.x - boat.root.position.x,
                p.z - boat.root.position.z,
              ) < 1.23) ||
            (slope > 1.28 && world.bridgeDeck?.(p.x,p.z,p.y)==null && h > old && p.y < h - 0.02) ||
            world.bridgeRail?.(p.x,p.y+.28,p.z,.29) ||
            world.blocked(p.x, p.y + 0.28, p.z, 0.29, crouch ? 0.91 : 1.47) ||
            (collidePeople && world.personBlocked?.(axis==="x"?prev:p.x,axis==="z"?prev:p.z,p.x,p.y+.16,p.z,.29,crouch?.97:1.55))
          )
            p[axis] = prev;
        }
        if(grounded && world.crossing && Math.abs(beforeX-49)<11 &&
           Math.abs((world.bridgeDeck(beforeX,beforeZ,p.y)??Infinity)-p.y)<.3)
          p.z+=world.crossing.side(p.x-49)-world.crossing.side(beforeX-49);
        if(job?.climb){
          v.setScalar(0);
          job.advance(dt,Number(down("KeyW"))-Number(down("KeyS")),Number(down("KeyD"))-Number(down("KeyA")));
          grounded=true;
        }
        let floor=standingFloor(world,p.x,p.z,p.y);
        let level = waterLevel(p.x, p.z);
        swim = floor < level - (swim ? 1.29 : 1.37) && p.y < level - 1.2;
        if (swim) {
          v.y = crouch
            ? -2.8
            : down("Space")
              ? 3.1
              : Math.min(1.1, (level - 1.38 - p.y) * 4);
          grounded = false;
        } else v.y -= 16 * dt;
        p.y += v.y * dt;
        if (swim && v.y > 0 && p.y > level - 1.38) {
          p.y = level - 1.38;
          v.y = 0;
        }
        if (v.y > 0 && world.blocked(p.x, p.y + 1.68, p.z, 0.21, 0.14)) {
          p.y -= v.y * dt;
          v.y = 0;
        }
        let landingImpact=0;
        if (p.y <= floor || (grounded && p.y - floor < 0.43)) {
          if(!job&&!grounded&&v.y< -5){
            p.y=floor;
            if(ui.catchMountainFall?.())v.setScalar(0);
          }
          if (v.y < -14) {
            reset();
            floor = p.y;
          }
          if (!grounded && v.y < -3) { landing=jumpTimings.jump_down;landingImpact=-v.y; }
          p.y = floor;
          recoveryWait=Math.max(0,recoveryWait-dt);
          if(!job&&!swim&&!ui.photo&&collidePeople&&(!grounded||!recoveryWait)){
            if(recoverOverlap(p,world,crouch?.91:1.47,boat.root.position)){
              v.x=v.z=0;clearFooting(hero);
            }
            recoveryWait=.16;
          }
          grounded = true;
          v.y = 0;
        } else grounded = false;
        landing -= dt;
        const actualSpeed=Math.hypot(p.x-beforeX,p.z-beforeZ)/Math.max(dt,.001);
        moving = actualSpeed > 0.16;
        const handlingBow =
          ui.aim || (ui.equip > 0 && grounded && !swim && !moving);
        if (moving || handlingBow || job) {
          const stance = T.MathUtils.smoothstep(ui.equip ?? 0, 0.48, 0.92);
          const target =
            job && (!moving || job.started || job.exchange)
              ? job.yaw
              : handlingBow
                ? az + Math.PI - 0.715 * stance
                : Math.atan2(v.x, v.z);
          let angle = target - hero.root.rotation.y;
          hero.root.rotation.y +=
            Math.atan2(Math.sin(angle), Math.cos(angle)) *
            (1 - Math.exp(-21 * dt));
        }
        deep = swim && p.y < level - 1.8;
        let clip = job?.climb?(job.walking&&moving?"walk":"idle"):swim
          ? deep
            ? "submerged"
            : moving
              ? "crawl"
              : "tread"
          : !grounded
            ? v.y > 2
              ? "jump_up"
              : "jump_loop"
            : jumpPrep>0
              ? "jump_prepare"
            : landing > 0
              ? "jump_down"
              : crouch
                ? "crouch_fwd_l"
                : moving
                  ? fast
                    ? "run"
                    : "walk"
                  : "idle";
        hero.animate(
          clip,
          dt,
          swim
            ? moving
              ? fast
                ? 1.38
                : 1
              : deep
                ? 0.52
                : 1
            : crouch && !moving
              ? 0
              : grounded && moving && strideSpeed[clip] ? T.MathUtils.clamp(actualSpeed/strideSpeed[clip],.12,1.4) : 1,
        );
        ui.jumpPhase=clip.startsWith("jump_")?clip:"ground";
        const relaxed=clip==="idle"&&unarmed&&!job&&!ui.cinematic&&!boat.aboard;
        armRelax=unarmed?T.MathUtils.damp(armRelax,relaxed?1:0,relaxed?8:16,dt):0;
        relaxIdleArms(hero,armRelax);
        const contacts=[];
        const gait=clip==="walk"||clip==="run"||clip==="crouch_fwd_l";
        const activeFootfalls=!!world.playerFootfall&&!ui.photo&&!ui.cinematic&&!ui.paused&&!ui.titleOpen&&(!job?.climb||job.walking)&&!swim;
        if (grounded && !swim && (!job?.climb||job.walking)) plantFeet(hero,world,{dt,moving,clip,onContact:activeFootfalls&&gait?(side,point)=>contacts.push({side,point}):undefined});
        else clearFooting(hero);
        if(world.playerFootfall){
          const stride=(strideSpeed[clip]||strideSpeed.walk)*(hero.clips?.[clip]?.duration||1)/2;
          const foot=footsteps.tick(p,{dt,active:activeFootfalls,moving:moving&&gait,grounded,contacts,landing:landingImpact,stride:Math.max(.30,stride),crouch,fast});
          if(foot)world.playerFootfall(foot);
        }
        if(unarmed && !swim && !first) hero.applyLook?.(ui.headLookYaw,ui.headLookPitch);
        world.crossing?.balance(ui.photo?0:dt,actualSpeed,grounded&&!swim,crouch);
      }
      player.value.copy(p);
      focus.copy(p);let rescueView=0;
      const pov = first && !job;
      ui.first = craft || homeJob || deal || job?.climb ? false : first;
      ui.shoulder = T.MathUtils.damp(
        ui.shoulder ?? 0,
        !pov ? T.MathUtils.smoothstep(ui.equip ?? 0, 0.57, 1) : 0,
        10,
        dt,
      );
      const shoulderAt = (t) =>
        Math.min(0.31 + 0.67 * ui.shoulder, t * (0.09 + 0.42 * ui.shoulder));
      focus.y += boat.aboard
        ? pov
          ? 1.05
          : 0.76
        : swim
          ? deep
            ? 1.18
            : 1.53
          : crouch
            ? 1.02
            : pov
              ? 1.69
              : 1.51;
      ui.closeUp = T.MathUtils.damp(ui.closeUp ?? 0, job ? 1 : 0, 6, dt);
      if (!pov) focus.y = T.MathUtils.lerp(focus.y, p.y + (craft?1.24:0.94), ui.closeUp);
      if(homeJob){
        const w=homeJob.view;
        focus.x+=w*(homeJob.rack && homeJob.rack.phase!=="bed"?.20:homeJob.kind==="bed"?-.85:homeJob.kind==="seat"?.55:.27);
        focus.y+=w*(homeJob.rack && homeJob.rack.phase!=="bed"?.25:homeJob.kind==="bed"?-.24:homeJob.kind==="seat"?-.16:.11);
      }
      if(deal){
        focus.x+=Math.sin(deal.yaw)*.51*deal.view;
        focus.z+=Math.cos(deal.yaw)*.51*deal.view;
        focus.y+=.29*deal.view;
      }
      if(job?.climb){
        focus.y+=.23;
        job.sideView=T.MathUtils.damp(job.sideView??0,job.walking||world.haul||world.slide?0:1,5,dt);
        cameraAz+=job.sideView*.59;
        cameraEl-=job.weight*Math.min(.32,.22*job.slope);
        if(world.slide?.buried){
          const e=world.slide;
          rescueView=T.MathUtils.smoothstep(e.time,8,9.25)*(e.recoveredAt===null?1:1-T.MathUtils.smoothstep(e.time,e.recoveredAt,e.recoveredAt+2.2));
          // Frame the guide and snow mound from downhill; never put the
          // close-up camera inside the slope just as the shovel appears.
          const low=routePointAtDistance(e.s-.9),high=routePointAtDistance(e.s+.9);
          const downhill=new T.Vector2(low.x-high.x,low.z-high.z).normalize();
          if(downhill.lengthSq()>.01){
            const side=new T.Vector2(-downhill.y,downhill.x).multiplyScalar(-e.side*.23);
            const aim=downhill.add(side).normalize(),desired=Math.atan2(aim.x,aim.y);
            cameraAz+=Math.atan2(Math.sin(desired-cameraAz),Math.cos(desired-cameraAz))*rescueView;
          }
          cameraEl=T.MathUtils.lerp(cameraEl,.47,rescueView);
          if(e.guided&&Number.isFinite(e.guideX)&&Math.hypot(p.x-e.guideX,p.z-e.guideZ)<4.5){
            focus.x=T.MathUtils.lerp(focus.x,(p.x+e.guideX)*.5,rescueView);
            focus.z=T.MathUtils.lerp(focus.z,(p.z+e.guideZ)*.5,rescueView);
          }
          focus.y=T.MathUtils.lerp(focus.y,Math.max(p.y,world.sample(focus.x,focus.z).h)+1.05,rescueView);
        }
      }
      // A short two-person shot only while Kiran remains still and unarmed.
      // Input/free-look immediately relinquishes the camera to the player.
      const partner=ui.dialogueTarget,dx=partner?partner.x-p.x:0,dz=partner?partner.z-p.z:0;
      const closeTalk=!!partner&&Math.hypot(dx,dz)>.5&&Math.hypot(dx,dz)<4.8&&Math.abs(partner.y-p.y)<1.85&&grounded&&!moving&&!pov&&!looking&&!job&&!ui.photo&&!ui.cinematic&&!ui.aim&&!(ui.equip>.08);
      talkView=T.MathUtils.damp(talkView,closeTalk?1:0,closeTalk?4.5:10,dt);
      if(closeTalk&&talkView>.015){
        const face=Math.atan2(dx,dz);
        if(talkSide===null){const a=face+Math.PI/2,b=face-Math.PI/2;const turn=t=>Math.abs(Math.atan2(Math.sin(t-cameraAz),Math.cos(t-cameraAz)));talkSide=turn(a)<turn(b)?1:-1;}
        const shot=face+talkSide*Math.PI/2,turn=Math.atan2(Math.sin(shot-cameraAz),Math.cos(shot-cameraAz));
        cameraAz+=turn*talkView;cameraEl=T.MathUtils.lerp(cameraEl,.17,talkView);
        focus.x+=dx*.48*talkView;focus.z+=dz*.48*talkView;
        focus.y+=(partner.y-p.y)*.48*talkView;
        hero.root.rotation.y+=Math.atan2(Math.sin(face-hero.root.rotation.y),Math.cos(face-hero.root.rotation.y))*Math.min(1,dt*5*talkView);
      }else if(talkView<.03)talkSide=null;
      focus.y += ui.shoulder * 0.19;
      focus.y += moving && grounded ? 0.018 * Math.sin(clock.value * 12) : 0;
      let offset = new T.Vector3(
        Math.sin(cameraAz) * Math.cos(cameraEl),
        Math.sin(cameraEl),
        Math.cos(cameraAz) * Math.cos(cameraEl),
      );
      if ((boat.aboard || (swim && !deep)) && !pov) {
        offset.y = Math.max(offset.y, 0.36);
        offset.normalize();
      }
      let safe = boat.aboard
        ? Math.max(5.3, zoom)
        : T.MathUtils.lerp(zoom, 2.14, ui.shoulder);
      if (!pov) {
        safe = T.MathUtils.lerp(safe, job?.climb?3.55:craft?2.45:2.85, ui.closeUp);
        safe=T.MathUtils.lerp(safe,5.0,rescueView);
        if(closeTalk)safe=T.MathUtils.lerp(safe,Math.max(3.8,Math.min(5.8,Math.hypot(dx,dz)*1.4)),talkView);
        if(!job?.climb)offset.y = Math.max(offset.y, 0.31 * ui.closeUp);
        offset.normalize();
      }
      if (!pov)
        for (let t = 0.18; t < safe; t += 0.135) {
          const shoulder = shoulderAt(t),
            x = focus.x + offset.x * t + Math.cos(cameraAz) * shoulder,
            z = focus.z + offset.z * t - Math.sin(cameraAz) * shoulder,
            y = focus.y + offset.y * t;
          if (
            world.sample(x, z).h > y - 0.17 ||
            world.blocked(x, y - 0.11, z, 0.18, 0.22)
          ) {
            safe = t - 0.14;
            break;
          }
        }
      if(!pov&&safe>.28){
        cameraSide.set(Math.cos(cameraAz),0,-Math.sin(cameraAz));
        cameraEnd.copy(focus).addScaledVector(offset,safe).addScaledVector(cameraSide,shoulderAt(safe));
        safe=cameraClearance(focus,cameraEnd,safe);
      }
      dist = Math.min(safe, T.MathUtils.damp(dist, safe, 7, dt));
      camera.position.copy(focus).addScaledVector(offset, pov ? 0 : dist);
      if (!pov)
        camera.position.addScaledVector(
          new T.Vector3(Math.cos(cameraAz), 0, -Math.sin(cameraAz)),
          shoulderAt(dist),
        );
      camera.rotation.set(-Math.asin(offset.y), cameraAz, 0, "YXZ");
      hero.root.visible = !pov && dist > 0.69;
      camera.fov = T.MathUtils.damp(
        camera.fov,
        ui.equip > 0
          ? 56 - 10 * T.MathUtils.smoothstep(ui.equip, 0.54, 1)
          : fast && moving
            ? 63
            : 56,
        6,
        dt,
      );
      if (ui.combat?.flash) {
        const hit = ui.combat.flash / 0.44;
        camera.rotateX(0.055 * hit * Math.sin(Math.PI * hit));
        camera.rotateZ(0.045 * hit * Math.sin(Math.PI * hit * 2));
      }
      camera.updateProjectionMatrix();
      return { az: cameraAz, moveAz: az, freeLook: looking, moving, grounded, swim, fast };
    },
  };
}
