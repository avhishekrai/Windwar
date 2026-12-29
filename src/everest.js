import {avalanche} from "./avalanche.js";
import {safety} from "./mountainSafety.js";
import * as T from "three";
import {summitAltitude} from "./summitRoute.js";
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
    stakes = batch(steel, 0.038, 32),
    caps = batch(pin, 0.055, 32);
  root.visible = false;
  function segment(mesh, a, b) {
    const axis = b.clone().sub(a);
    dummy.position.lerpVectors(a, b, 0.5);
    dummy.scale.set(1, axis.length(), 1);
    dummy.quaternion.setFromUnitVectors(up, axis.normalize());
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
  }
  const point = (z) => {
    const x = lineX(z) - 0.3;
    return new V(x, world.sample(x, z).h + 1.13, z);
  };
  const flag = new T.Mesh(
    new T.PlaneGeometry(0.72, 0.39),
    new T.MeshStandardMaterial({ color: 0xff5926, side: T.DoubleSide }),
  );
  root.add(flag);
  const carabiner = new T.Mesh(new T.TorusGeometry(0.048, 0.012, 7, 16), pin);
  root.add(carabiner);
  function update(p, j, t) {
    root.visible =
      Math.abs(p.x - lineX(p.z)) < 105 && p.z > topZ - 100 && p.z < baseZ + 100;
    if (!root.visible) return;
    cord.count = stakes.count = caps.count = 0;
    const first = Math.min(baseZ, Math.ceil(p.z) + 88),
      last = Math.max(topZ, Math.floor(p.z) - 88);
    let prev;
    for (let z = first; z >= last; z--) {
      const a = point(z);
      if (prev) segment(cord, prev, a);
      if ((baseZ - z) % 12 === 0 || z === topZ) {
        segment(stakes, a.clone().addScaledVector(up, -1.36), a);
        segment(caps, a, a.clone().addScaledVector(up, 0.14));
      }
      prev = a;
    }
    const end = p.z < -1100 ? topZ : baseZ;
    flag.visible = Math.abs(p.z - end) < 80;
    if (flag.visible) {
      const a = point(end);
      segment(stakes, a, a.clone().addScaledVector(up, 1.55));
      flag.position.copy(a).add(new V(-0.36, 1.32, 0));
      flag.rotation.y = 0.15 * Math.sin(t * 6);
    }
    carabiner.visible = !!j;
    if (j) {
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
    belay.clear();slides.clear();job = null;
  }
  ui.detachLine = detach;
  const reachable = () =>
    ui.everestUnlocked!==false && p.z <= baseZ + 2 &&
    p.z >= topZ - 2 &&
    Math.abs(p.x - lineX(p.z)) < 1.6 &&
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
    job = ui.chore = {
      climb: true,
      started: true,
      yaw: Math.PI,
      goal: p.clone(),
      advance,
      weight: 0,
      step: 0,
    };
  }
  ui.catchMountainFall=()=>{
    if(job||!belay.available()||!onRoute(p.x,p.z)||p.z>baseZ-5||p.z<topZ+6||Math.abs(p.x-lineX(p.z))>1.55)return false;
    toggle();if(!job)return false;
    job.weight=1;
    return belay.advance(0,0,world.sample(p.x,p.z).slope,oxygen,storm,true);
  }
  function advance(dt, input) {
    if (!job || ui.photo) return;
    const z = clamp(p.z, topZ, baseZ);
    const slope =
      (world.sample(lineX(z - 1), z - 1).h -
        world.sample(lineX(z + 1), z + 1).h) /
      2;
    job.slope = clamp(slope, 0, 3);
    job.weight = Math.min(1, job.weight + dt * 2.6);
    if(slides.advance(dt,job.slope)){
      job.step=0;
      return;
    }
    if(belay.advance(dt,input,job.slope,oxygen,storm)){job.step=0;return}
    const speed =
      (1-.32*(world.gust||0))*(world.brushing?.26:1)*
      (input < 0 ? 2.45 : 2.1) *
      ((oxygen / 100) * 0.68 + 0.32) *
      (1 - 0.31 * storm);
    const dz = (dt * input * speed * job.weight) / Math.hypot(1, slope);
    const next = clamp(z - dz, topZ, baseZ);
    job.step = Math.abs(next - z) > 0.00001 ? input : 0;
    phase += ((z - next) * Math.hypot(1, slope) * Math.PI) / 0.72;
    p.z = next;
    p.x = T.MathUtils.damp(p.x, lineX(next), 12, dt);
    p.y = world.sample(p.x, p.z).h;
    job.yaw = Math.atan2(lineX(next - 1) - lineX(next + 1), -2);
  }
  function animate() {
    const w = job.weight,
      steep = smooth(job.slope, 0.18, 1.6);
    const hanging=world.haul?.hang||0,cover=world.slide?.cover||0;
    const swing = Math.sin(phase)*(1-hanging),
      drive = Math.cos(phase);
    pose = [
      "pelvis",
      "spine_02",
      "head",
      ...["l", "r"].flatMap((s) =>
        ["upperarm", "lowerarm", "hand", "thigh", "calf", "foot"].map(
          (k) => k + "_" + s,
        ),
      ),
    ].map((k) => [b[k], b[k].quaternion.clone()]);
    pose.start = b.pelvis.position.clone();
    b.pelvis.position.y -= w * (0.055 + 0.085 * steep + 0.024 * swing * swing);
    b.spine_02.rotation.x += w * (0.16 + 0.31 * steep + 0.035 * drive);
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
    const reach = hanging*.13+0.22 + 0.15 * swing;
    const grab = line.point(clamp(p.z - reach, topZ, baseZ));
    const strike = smooth(swing, -0.55, 0.25) * smooth(job.slope, 0.48, 1.34);
    const angle =
      0.17 + 0.62 * strike - 0.32 * Math.max(0, -swing) * Math.max(0, drive);
    const toolTarget = p
      .clone()
      .add(
        new V(0.265, 1.07 + steep * 0.34 + 0.19 * drive, -0.31 - 0.15 * swing),
      );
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
          bone.quaternion.slerp(q, 1 - w);
      hero.setVisualGrip?.(
        side,
        w * (left ? 0.85 - 0.28 * Math.max(0, drive) : 0.98),
      );
      if (!left) {
        axe.visible = true;
        axe.scale.setScalar(w);
        axe.position.copy(hand);
        axe.rotation.set(-angle, 0, 0.11 * swing);
      }
      const foot = b["foot_" + side],
        leg = b["thigh_" + side],
        knee = b["calf_" + side];
      const footRest = foot.getWorldQuaternion(new T.Quaternion());
      const step = (hanging*.14*s+s * swing * 0.2) / Math.hypot(1, job.slope),
        lift = Math.max(0, s * drive) * 0.15;
      const ankle = p
        .clone()
        .add(new V(-s * (0.13 + 0.035 * steep), 0, -step + 0.07 * steep));
      ankle.y = world.sample(ankle.x, ankle.z).h + 0.105 + lift;
      const hip = leg.getWorldPosition(new V()),
        dir = ankle.clone().sub(hip);
      const l1 = knee.position.length(),
        l2 = foot.position.length(),
        dist = clamp(dir.length(), 0.12, l1 + l2 - 0.002);
      dir.normalize();
      const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
      const forward = new V(-s * (0.1 + steep * 0.9), 0, -1)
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
          bone.quaternion.slerp(q, 1 - w);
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
    if (job){animate();if(world.slide?.cover>.2)axe.visible=false}
    const base = Math.hypot(p.x, p.z - baseZ) < 8;
    const summit = Math.hypot(p.x - 50, p.z - topZ) < 4;
    hud.hidden = !(high > 0.025 || base || summit || job || reachable());
    if (hud.hidden) return;
    const note = world.slide?(world.slide.guided?"Avalanche · Follow Nims Dai":world.slide.message):world.haul?"Rope rescue · Hold on":job&&belay.strain>.76?"Losing grip · Stop and rest":job
      ? summit
        ? "Summit reached · S Descend · 8 Unclip"
        : job.step < 0 && base
          ? "8 Unclip at base"
          : "W Ascend · S Descend · 8 Unclip"
      : reachable()
        ? "8 Clip in · Rope & ice axe"
        : base
          ? "Approach the orange rope"
          : summit
            ? "Summit reached"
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
