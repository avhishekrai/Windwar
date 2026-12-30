import {climbTrack} from "./climbTrack.js";
import {avalanche} from "./avalanche.js";
import {safety} from "./mountainSafety.js";
import * as T from "three";
import {summitAltitude,sectionAt,routeDistanceAtZ,routePointAtDistance,nearestSummitRoute,summitRouteLength} from "./summitRoute.js";
import {makeClimbContacts,routeFrame,ropeSpans,ropeAt,ropeKnots,alignClimbTorso,limb,settleClimbPhase} from "./climbContacts.js";
import {
  baseZ,
  topZ,
  lineX,
  onRoute,
  mountainAir,
  whiteout,
} from "./summitRoute.js";
import { solveOarGrip } from "./rowingGrip.js";
import { aim } from "./footing.js";
const V = T.Vector3,
  up = new V(0, 1, 0),
  clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
function metal(color, metalness = 0.2) {
  return new T.MeshStandardMaterial({ color, metalness, roughness: 0.48 });
}
function rod(parent, mat, r, h, x, y, z) {
  const obj = new T.Mesh(new T.CylinderGeometry(r, r, h, 10), mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
export function tool(scene) {
  const axe = new T.Group(),
    steel = metal(0xadc5cf, 0.68),
    orange = metal(0xff6815),
    rubber = metal(0x20242a);
  rod(axe, orange, 0.018, 0.56, 0, 0.11, 0);
  rod(axe, rubber, 0.023, 0.19, 0, -0.05, 0);
  for (let i = 0; i < 7; i++)
    rod(axe, orange, 0.024, 0.005, 0, -0.135 + i * 0.026, 0);
  rod(axe, steel, 0.022, 0.22, 0, 0.39, 0).rotation.x = Math.PI / 2;
  const pick = new T.Mesh(new T.ConeGeometry(0.024, 0.16, 6), steel);
  pick.rotation.x = -2.03;
  pick.position.set(0, 0.354, -0.17);
  axe.add(pick);
  const blade = new T.Mesh(new T.BoxGeometry(0.104, 0.015, 0.085), steel);
  blade.position.set(0, 0.38, 0.118);
  blade.rotation.x = 0.32;
  axe.add(blade);
  axe.name = "Everest ice axe";
  axe.visible = false;
  scene.add(axe);
  return axe;
}
function fixedLine(world) {
  const root = new T.Group();
  world.scene.add(root);
  root.name = "South ridge safety line";
  const pin = metal(0xffad17),
    rope = metal(0xef4611),
    steel = metal(0x3b414b, 0.6),
    dummy = new T.Object3D();
  function batch(mat, r, n) {
    const obj = new T.InstancedMesh(new T.CylinderGeometry(r, r, 1, 8), mat, n);
    obj.frustumCulled = false;
    obj.count = 0;
    root.add(obj);
    return obj;
  }
  const cord = batch(rope, 0.019, 220),
    stakes = batch(steel, 0.038, 96),
    caps = batch(pin, 0.055, 96);
  root.visible = false;
  function segment(mesh, a, b) {
    const axis = b.clone().sub(a);
    dummy.position.lerpVectors(a, b, 0.5);
    dummy.scale.set(1, axis.length(), 1);
    dummy.quaternion.setFromUnitVectors(up, axis.normalize());
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
  }
  const point=(z)=>ropeAt(world,routeDistanceAtZ(z))?.p??new V(lineX(z),world.sample(lineX(z),z).h+.69,z);
  let staticCord=0,staticStakes=0,staticCaps=0,built=false;
  function build(){
    cord.count=stakes.count=caps.count=0;
    for(const span of ropeSpans){
      const nodes=ropeKnots(world,span);
      for(let i=0;i<nodes.length;i++){
        const at=nodes[i].p;
        if(i)segment(cord,nodes[i-1].p,at);
        if(i===0||i===nodes.length-1||i%4===0){
          const frame=routeFrame(nodes[i].s),anchor=at.clone().addScaledVector(frame.left,.29);
          anchor.y=world.sample(anchor.x,anchor.z).h-.055;
          segment(stakes,anchor,at);
          segment(caps,at,at.clone().addScaledVector(up,.13));
        }
      }
    }
    staticCord=cord.count;staticStakes=stakes.count;staticCaps=caps.count;built=true;
  }
  const flag = new T.Mesh(
    new T.PlaneGeometry(0.82, 0.48, 16, 9),
    new T.MeshStandardMaterial({ color: 0xff5926, side: T.DoubleSide }),
  );
  root.add(flag);const flagRest=flag.geometry.attributes.position.array.slice();
  const carabiner = new T.Mesh(new T.TorusGeometry(0.048, 0.012, 7, 16), pin);
  root.add(carabiner);
  function update(p, j, t) {
    root.visible=p.z>topZ-120&&p.z<baseZ+120&&(nearestSummitRoute(p.x,p.z)?.distance??Infinity)<95;
    if(!root.visible)return;
    if(!built)build();
    cord.count=staticCord;stakes.count=staticStakes;caps.count=staticCaps;
    const end=p.z<(baseZ+topZ)*.5?topZ:baseZ;
    flag.visible=Math.abs(p.z-end)<65;
    if(flag.visible){
      const frame=routeFrame(routeDistanceAtZ(end)),side=end===baseZ?1:-1,
        flagGround=new V(frame.p.x,0,frame.p.z).addScaledVector(frame.left,1.35*side),a=flagGround.clone();
      a.y=world.sample(a.x,a.z).h+.04;
      segment(stakes,a,a.clone().addScaledVector(up,1.55));
      flag.position.copy(a).addScaledVector(frame.left,.36*side).addScaledVector(up,1.32);flag.rotation.y=.15*Math.sin(t*2.4);const cloth=flag.geometry.attributes.position;for(let i=0;i<cloth.count;i++){const x=flagRest[i*3],y=flagRest[i*3+1],free=(x+.41)/.82;cloth.setXYZ(i,x,y+.035*free*Math.sin(7*x-t*4.5),.10*free*Math.sin(11*x+t*4.4)+.035*free*Math.sin(18*y+t*6.2));}cloth.needsUpdate=true;flag.geometry.computeVertexNormals();
    }
    carabiner.visible = !!j&&!j.walking&&!world.slide;
    if (carabiner.visible) {
      const hip = p.clone().add(new V(-0.17, 0.9, 0.01)),
        clip = point(p.z);
      carabiner.position.copy(clip);
      const mid = hip.clone().lerp(clip, 0.5);
      mid.y -= 0.09;
      segment(cord, hip, mid);
      segment(cord, mid, clip);
    }
    for (const m of [cord, stakes, caps]) m.instanceMatrix.needsUpdate = true;
  }
  return { update, point };
}
export function everest(world, hero, ui, controller, hud) {
  const p = hero.root.position,
    b = hero.boneByName,
    axe = tool(world.scene),
    line = fixedLine(world);
  const track=climbTrack(hero);
  hero.syncVisual?.();
  const contacts=makeClimbContacts(world,hero.root,{axe,mesh:hero.visual?.mesh,arms:['l','r'].map(side=>['upperarm','lowerarm','hand'].map(n=>b[n+'_'+side])),legs:['l','r'].map(side=>['thigh','calf','foot','ball'].map(n=>b[n+'_'+side])),setGrip:(i,v)=>hero.setVisualGrip?.(i?'r':'l',v)});
  const belay=safety(world,p),slides=avalanche(world,p,controller.keys);
  const harness = new T.Group();
  const belt = new T.Mesh(
    new T.TorusGeometry(0.185, 0.026, 8, 32),
    metal(0xb44518),
  );
  belt.scale.set(1.16, 0.86, 1);
  belt.rotation.x = Math.PI / 2;
  harness.add(belt);
  const buckle = new T.Mesh(
    new T.TorusGeometry(0.042, 0.009, 7, 12),
    metal(0xffb037, 0.7),
  );
  buckle.position.set(-0.18, 0, 0.095);
  harness.add(buckle);
  world.scene.add(harness);
  harness.visible = false;
  let job = null,
    phase = 0,
    elapsed = 0,
    fatigue = 0,
    pose,
    storm = 0,
    oxygen = 100;
  const before = ui.restorePose;
  function undo() {
    if (!pose) return;
    for (const [bone, q] of pose) bone.quaternion.copy(q);
    track?.restore();
    b.pelvis.position.copy(pose.start);
    pose = null;
    for (const side of ["l", "r"]) hero.setVisualGrip?.(side, 0);
  }
  ui.restorePose = () => {
    undo();
    before?.();
  };
  function detach() {
    if (!job) return;
    undo();
    harness.visible = axe.visible = false;
    if (ui.chore === job) ui.chore = null;
    belay.clear();slides.clear();contacts.reset();job = null;
  }
  ui.detachLine = detach;
  const reachable = () =>
    ui.everestUnlocked!==false && p.z <= baseZ + 2 &&
    p.z >= topZ - 2 &&
    (nearestSummitRoute(p.x,p.z)?.distance??Infinity)<1.6 &&
    Math.abs(p.y - world.sample(p.x, p.z).h) < 0.42;
  function toggle() {
    if(world.haul||world.slide)return;
    if (job) {
      detach();
      return;
    }
    if (
      !reachable() ||
      ui.chore ||
      ui.aim ||
      ui.equip > 0.04 ||
      ui.recovery ||
      ui.boat?.aboard ||
      ui.combat?.threat
    )
      return;
    ui.lowerBow?.();
    const near=nearestSummitRoute(p.x,p.z),s=near?.s??routeDistanceAtZ(p.z),frame=routeFrame(s);
    contacts.reset();phase=0;
    job = ui.chore = {
      climb: true, walking:!sectionAt(frame.p.z).rope, offset:0,s,direction:1,
      contacts:null,
      started: true,
      yaw: Math.PI,
      goal: p.clone(),
      advance,
      weight: 0,
      step: 0,
    };
  }
  ui.catchMountainFall=()=>{
    if(job||!sectionAt(p.z).rope||!belay.available()||!onRoute(p.x,p.z)||p.z>baseZ-5||p.z<topZ+6||Math.abs(p.x-lineX(p.z))>1.55)return false;
    toggle();if(!job)return false;
    job.weight=1;
    return belay.advance(0,0,world.sample(p.x,p.z).slope,oxygen,storm,true);
  }
  function advance(dt, input, lateral=0) {
    if (!job || ui.photo) return;
    // Travel consumes true horizontal route metres; a steep zigzag is not a shortcut.
    const s=clamp(job.s??routeDistanceAtZ(p.z),0,summitRouteLength),frame=routeFrame(s),
      before=routePointAtDistance(s-.35),after=routePointAtDistance(s+.35),run=Math.max(.05,Math.hypot(after.x-before.x,after.z-before.z)),
      slope=clamp((world.sample(after.x,after.z).h-world.sample(before.x,before.z).h)/run,0,3);
    job.slope=slope;
    job.weight=Math.min(1,job.weight+dt*2.6);
    if(slides.advance(dt,slope)){
      const e=world.slide,at=nearestSummitRoute(p.x,p.z);
      job.s=e?.s??at?.s??routeDistanceAtZ(p.z);job.offset=0;
      job.step=e?.moving?(input||lateral||1):0;
      job.walking=e?(!e.buried||e.recoveredAt!==null):!sectionAt(p.z).rope;
      if(e?.yaw!==null&&e?.yaw!==undefined)job.yaw=e.yaw;
      if(e?.buried){phase+=dt*(e.effort?7:3.5);job.yaw=routeFrame(job.s).yaw;}
      contacts.reset();job.contacts=null;
      return;
    }
    if((!job.walking||world.haul)&&belay.advance(dt,input,slope,oxygen,storm)){job.step=0;job.s=routeDistanceAtZ(p.z);return;}
    const speed=(1-.32*(world.gust||0))*(world.brushing?.26:1)*
      (job.walking?(input<0?2.45:2.1):(input<0?.73:.70))*
      ((oxygen/100)*.68+.32)*(1-.31*storm);
    const next=clamp(s+dt*input*speed*job.weight/Math.hypot(1,slope),0,summitRouteLength),
      nextFrame=routeFrame(next);
    job.step=Math.abs(next-s)>1e-6?input:0;
    if(input)job.direction=Math.sign(input);
    const oldPhase=phase;
    phase+=Math.abs(next-s)*Math.hypot(1,slope)*Math.PI/.36;
    if(!job.walking&&!job.step)phase=settleClimbPhase(phase,dt);
    job.settling=phase>oldPhase&&!job.step;
    job.s=next;
    const wasWalking=job.walking;
    job.walking=!sectionAt(nextFrame.p.z).rope;
    if(wasWalking!==job.walking){contacts.reset();job.contacts=null;phase=0;job.settling=false;}
    const free=job.walking&&!sectionAt(routePointAtDistance(next+1.4).z).rope&&!sectionAt(routePointAtDistance(next-1.4).z).rope;
    job.offset=free?clamp(job.offset+lateral*dt*1.55,-1.35,1.35):0;
    const target=new V(nextFrame.p.x,0,nextFrame.p.z).addScaledVector(nextFrame.left,job.offset);
    p.x=target.x;p.z=target.z;p.y=world.sample(p.x,p.z).h;
    if(input||lateral||!job.walking)job.yaw=nextFrame.yaw+(job.walking&&job.direction<0?Math.PI:0);
  }
  function animate() {
    const w = job.weight,
      steep = smooth(job.slope, 0.18, 1.6);
    const hanging=world.haul?.hang||0,cover=world.slide?.cover||0;
    const swing = Math.sin(phase)*(1-hanging),
      drive = Math.cos(phase);
    const remaining=p.z-topZ;
    const strength=w*(1-hanging)*(1-cover)*Math.max(.72+.26*steep,1-smooth(remaining,2.5,3.1));
    const naturalClimb=!world.slide&&!world.haul;
    const neutralHips=b.pelvis.quaternion.clone();
    const motion=world.slide?null:track?.sample(phase,remaining,strength);
    if(naturalClimb)b.pelvis.quaternion.slerp(neutralHips,.74);
    job.sourceFrame=motion?.frame;
    pose = [
      "pelvis",
      "spine_01", "spine_02",
      "head",
      ...["l", "r"].flatMap((s) =>
        ["upperarm", "lowerarm", "hand", "thigh", "calf", "foot", "ball"].map(
          (k) => k + "_" + s,
        ),
      ),
    ].map((k) => [b[k], b[k].quaternion.clone()]);
    pose.start = b.pelvis.position.clone();
    const mantle=motion?strength*(1-smooth(remaining,.85,1.64)):0;
    const transfer=motion?strength*clamp((motion.point(1,1)-.39)/.42,0,1):0;
    if(naturalClimb)b.pelvis.position.x+=w*.048*Math.sin(phase);
    else if(motion)b.pelvis.position.x+=motion.shift*strength*.68;
    b.pelvis.position.y -= w * ((1-mantle)*(.012+.022*steep+.012*swing*swing));
    b.spine_02.rotation.x += w * (1-strength) * (0.16 + 0.31 * steep + 0.035 * drive);
    b.spine_02.rotation.y += w * 0.12 * swing;
    b.pelvis.position.y-=hanging*.19+cover*.48;
    b.spine_02.rotation.x+=cover*.44;
    b.spine_02.rotation.x-=hanging*.55;
    b.spine_02.rotation.z+=hanging*.11*Math.sin((world.haul?.time||0)*5);
    b.head.rotation.x-=hanging*.24;
    b.head.rotation.x -= w * 0.14;
    harness.visible = true;
    harness.scale.setScalar(w);
    harness.position.copy(b.pelvis.getWorldPosition(new V()));
    harness.position.y += 0.07;
    if(world.haul)world.haul.belt=harness.position;
    harness.rotation.y = hero.root.rotation.y - Math.PI;
    if(world.slide?.buried&&world.slide.recoveredAt===null){
      const e=world.slide,frame=routeFrame(job.s??routeDistanceAtZ(p.z));
      axe.visible=false;job.contacts=null;
      const effort=e.effort?1:.5;
      for(const [i,side] of ["l","r"].entries()){
        const sign=i?-1:1,wave=Math.sin(phase+i*Math.PI);
        const reach=p.clone().addScaledVector(frame.forward,.22+wave*.08*effort).addScaledVector(frame.left,.23*sign);
        reach.y=p.y+.88+.24*(1-e.cover)+Math.max(0,wave)*.14*effort;
        limb(b["upperarm_"+side],b["lowerarm_"+side],b["hand_"+side],reach,frame.left.clone().multiplyScalar(sign).addScaledVector(up,-1));
        hero.setVisualGrip?.(side,.18+.16*Math.max(0,wave));
        const ankle=p.clone().addScaledVector(frame.left,.14*sign).addScaledVector(frame.forward,.025);
        ankle.y=world.sample(ankle.x,ankle.z).h+.105;
        limb(b["thigh_"+side],b["calf_"+side],b["foot_"+side],ankle,frame.forward.clone().addScaledVector(frame.left,.24*sign));
      }
      return;
    }
    if(!world.haul&&!world.slide){
      alignClimbTorso(b.spine_01,b.neck_01,routeFrame(job.s??routeDistanceAtZ(p.z)),job.slope,w);
      job.contacts=contacts.solve({s:job.s??routeDistanceAtZ(p.z),phase,moving:!!job.step||job.settling,direction:job.direction,sourceWeight:strength,topOut:mantle});
      return;
    }
    job.contacts=null;
    // Project the recorded left wrist onto the rope, preserving the reach and pull.
    const reach = hanging*.13+(motion?
      T.MathUtils.lerp(.19,(.19+clamp(motion.point(0,1)-.31,-.24,.36))/Math.max(.85,job.slope),strength)
      :.22+.15*swing);
    const grab = line.point(clamp(p.z - reach, topZ, baseZ));
    // Cock the pick as the right elbow rises. Plant at full extension,
    // then pull the torso past it as the recorded hand descends.
    const strike=(motion?smooth(transfer,.64,.96):smooth(swing,-.55,.25))*smooth(job.slope,.48,1.34)*(1-mantle);
    const angle=.09+.81*strike-.49*Math.max(0,swing)*(1-strike);
    const toolTarget=p.clone().add(new V(.265,1.07+steep*.34+.19*drive,-.31-.15*swing));
    if(motion){
      toolTarget.x+=strength*clamp(-motion.point(1,0)-.22,-.08,.18);
      toolTarget.y=T.MathUtils.lerp(toolTarget.y,p.y+1.14+transfer*.68,strength);
      toolTarget.z-=strength*clamp(motion.point(1,2)-.32,-.12,.14);
    }
    // Find the surface under the pick along the direction of the swing.
    if (strike > 0) {
      const tip = new V(0, 0.32, -0.24).applyAxisAngle(new V(1, 0, 0), -angle);
      let lo = 0.08,
        hi = 0.73;
      for (let i = 0; i < 7; i++) {
        const d = (lo + hi) / 2;
        if (
          world.sample(toolTarget.x, p.z - d + tip.z).h <
          toolTarget.y + tip.y
        )
          lo = d;
        else hi = d;
      }
      toolTarget.z = T.MathUtils.lerp(toolTarget.z, p.z - hi - 0.012, strike);
    }
    for (const side of ["l", "r"]) {
      const left = side === "l",
        s = left ? 1 : -1;
      const axis = left
        ? new V(0, job.slope, -1).normalize()
        : new V(0, Math.cos(angle), -Math.sin(angle));
      const hand = solveOarGrip(
        b,
        side,
        left ? grab : toolTarget,
        axis,
        hero.root,
      );
      for (const [bone, q] of pose)
        if (
          [
            b["upperarm_" + side],
            b["lowerarm_" + side],
            b["hand_" + side],
          ].includes(bone)
        )
          bone.quaternion.slerp(q, 1 - w + mantle*.88);
      hero.setVisualGrip?.(
        side,
        w * (left ? 0.85 - 0.28 * Math.max(0, drive) : 0.98),
      );
      if (!left) {
        axe.visible = mantle<.28;
        axe.scale.setScalar(w);
        axe.position.copy(hand);
        axe.rotation.set(-angle, 0, 0.11 * swing);
      }
      const foot = b["foot_" + side],
        leg = b["thigh_" + side],
        knee = b["calf_" + side];
      const footRest = foot.getWorldQuaternion(new T.Quaternion());
      const step = (hanging*.14*s+s * (motion?-swing:swing) * 0.23) / Math.hypot(1, job.slope),
        lift = Math.max(0, s * drive) * 0.15;
      const ankle = p
        .clone()
        .add(new V(-s * (0.13 + 0.035 * steep), 0, -step + 0.07 * steep));
      ankle.y = world.sample(ankle.x, ankle.z).h + 0.105 + lift;
      if(motion){
        const k=left?2:3;
        ankle.z-=strength*clamp(motion.point(k,2)-.32,-.12,.18);
        const kneeLift=clamp(motion.point(k,1)+.78,0,.53);
        ankle.y=world.sample(ankle.x,ankle.z).h+.105+T.MathUtils.lerp(lift,kneeLift*.69,strength);
      }
      // Leave room for the toe box on steep ground.
      ankle.z+=.095*steep*(1-mantle);
      const hip = leg.getWorldPosition(new V()),
        dir = ankle.clone().sub(hip);
      const l1 = knee.position.length(),
        l2 = foot.position.length(),
        dist = clamp(dir.length(), 0.12, l1 + l2 - 0.002);
      dir.normalize();
      const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
      const forward = new V(-s * (0.1 + steep * 0.32), 0, -1)
        .projectOnPlane(dir)
        .normalize();
      aim(
        leg,
        knee,
        hip
          .clone()
          .addScaledVector(dir, along)
          .addScaledVector(
            forward,
            Math.sqrt(Math.max(0, l1 * l1 - along * along)),
          ),
      );
      aim(knee, foot, ankle);
      const sole = new T.Quaternion().setFromAxisAngle(
        new V(1, 0, 0),
        Math.min(0.63, Math.atan(job.slope)) * 0.85,
      );
      foot.quaternion.copy(
        knee
          .getWorldQuaternion(new T.Quaternion())
          .invert()
          .multiply(sole)
          .multiply(footRest),
      );
      for (const [bone, q] of pose)
        if (bone === leg || bone === knee || bone === foot)
          // Blend back to the actual FBX pose as the boot leaves the ice.
          bone.quaternion.slerp(q,1-w+Math.max(mantle,strength*(motion?
            .13+.59*smooth(motion.point(left?2:3,1),-.75,-.35):0)));
    }
  }
  function update(dt, weather) {
    if (
      job &&
      (ui.chore !== job ||
        ui.combat?.threat ||
        ui.cinematic ||
        ui.titleOpen ||
        !onRoute(p.x, p.z))
    )
      detach();
    const high = mountainAir(p.x, p.y, p.z);
    elapsed += dt;
    storm = whiteout(elapsed, high, weather);
    fatigue = clamp(fatigue + dt * (job?.step > 0 ? high * 0.42 : -1.3), 0, 12);
    if (!high) fatigue = 0;
    oxygen = clamp(100 - 55 * high - fatigue - 6 * storm, 25, 100);
    ui.altitudePace = 1 - 0.43 * high - 0.15 * storm;
    world.squall = storm;
    if(ui.cinematic){hud.hidden=true;return}
    line.update(p, job, elapsed);
    if(job?.walking&&!world.haul&&(!world.slide||!world.slide.buried||world.slide.recoveredAt!==null)){
      axe.visible=false;
      job.contacts=null;
      harness.visible=true;
      harness.position.copy(b.pelvis.getWorldPosition(new V()));
      harness.position.y+=.07;
      harness.rotation.y=hero.root.rotation.y-Math.PI;
    }else if (job){animate();if(world.slide?.cover>.2)axe.visible=false}
    const base = Math.hypot(p.x, p.z - baseZ) < 8;
    const summit = Math.hypot(p.x - lineX(topZ), p.z - topZ) < 4;
    hud.hidden = !(high > 0.025 || base || summit || job || reachable());
    if (hud.hidden) return;
    const note = world.slide?world.slide.message:world.haul?"Rope rescue · Hold on":job&&belay.strain>.76?"Losing grip · Stop and rest":job
      ? summit
        ? "Summit reached · 6 Panorama · S Descend · 8 Unclip"
        : job.step < 0 && base
          ? "8 Unclip at base"
          : sectionAt(p.z).name+(job.walking?" · Walk W/S · A/D steer · 8 Leave":" · Rope W/S · 8 Unclip")
      : reachable()
        ? sectionAt(p.z).rope?"8 Clip in · Rope & ice axe":"8 Join summit trail"
        : base
          ? "Approach the orange rope"
          : summit
            ? "Summit reached · 6 Panorama"
            : "";
    hud.textContent =
      (summit
        ? "EVEREST SUMMIT"
        : base
          ? "SUMMIT ROPE APPROACH"
          : storm > 0.53
            ? "SNOWSTORM"
            : "EVEREST") +
      "   •   " +
      summitAltitude(p.z) +
      " m   •   O₂ " +
      Math.round(oxygen) +
      "%" + (world.gust>.58?" · Strong wind":"") +
      (note ? "\n" + note : "") +
      (base && !job ? " · 9 Village" : "");
    hud.classList.toggle("low", oxygen < 50);
  }
  return {
    update,
    toggle,
    detach,
    reachable,axe,
    atBase: () => !ui.chore && Math.hypot(p.x, p.z - baseZ) < 8,
    get storm() {
      return storm;
    },
    get oxygen() {
      return oxygen;
    },
  };
}
