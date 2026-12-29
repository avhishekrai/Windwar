import * as T from "three";
import { reach } from "./bowPose.js";
import { waterLevel } from "./land.js";
const V = T.Vector3,
  Q = T.Quaternion,
  up = new V(0, 1, 0),
  z = new V(0, 0, 1),
  ease = T.MathUtils.smoothstep;
const point = (o) => o.getWorldPosition(new V());
const rotation = (o) => o.getWorldQuaternion(new Q());
function turn(b, axis, angle) {
  b.quaternion.copy(
    rotation(b.parent)
      .invert()
      .multiply(new Q().setFromAxisAngle(axis, angle))
      .multiply(rotation(b)),
  );
}
export function recovery(hero, ui, world, store, bow, save, say) {
  const b = hero.boneByName,
    p = hero.root.position,
    q = bow.quiver;
  const bones = [
    "spine_03",
    "neck_01",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
  ].map((k) => b[k]);
  const restoreBow = ui.restorePose;
  let original;
  ui.restorePose = () => {
    if (original) bones.forEach((bone, i) => bone.quaternion.copy(original[i]));
    original = null;
    restoreBow();
  };
  ui.cancelRecovery = () => {
    const job = ui.recovery;
    if (job?.shaft && !job.done) {
      job.shaft.mesh.position.copy(job.pos);
      job.shaft.mesh.quaternion.copy(job.rot);
    }
    ui.recovery = null;
  };
  function begin(a, retrieve) {
    const shaft = retrieve ? a.rig.shafts.at(-1) : null;
    if (retrieve && !shaft) return say("No arrows left");
    if (!retrieve && a.harvested) return say("Already harvested");
    const pos = shaft?.mesh.position.clone(),
      rot = shaft?.mesh.quaternion.clone();
    const axis = shaft ? z.clone().applyQuaternion(rot) : up;
    const grip = shaft
      ? T.MathUtils.clamp(
          (world.sample(pos.x, pos.z).h + 0.64 - pos.y) * axis.y,
          -0.18,
          0.29,
        )
      : 0;
    const target = shaft
      ? pos.clone().addScaledVector(axis, grip)
      : new V()
          .setFromMatrixPosition(a.rig.parts[0].matrix)
          .addScaledVector(up, 0.18 * a.scale);
    // Approach the exposed shaft from a stable patch of ground within arm's reach.
    const angle = Math.atan2(target.x - p.x, target.z - p.z);
    let goal,
      yaw,
      best = Infinity;
    for (const delta of [
      0,
      0.55,
      -0.55,
      1.1,
      -1.1,
      1.65,
      -1.65,
      2.2,
      -2.2,
      Math.PI,
    ]) {
      const dir = angle + delta;
      const x = target.x - 0.62 * Math.sin(dir),
        zz = target.z - 0.62 * Math.cos(dir);
      const { h, slope } = world.sample(x, zz);
      if (
        h < waterLevel(x, zz) ||
        slope > 0.89 ||
        world.blocked(x, h + 0.28, zz, 0.29, 1.5)
      )
        continue;
      const along = (x - a.x) * Math.cos(a.yaw) + (zz - a.z) * Math.sin(a.yaw);
      const side = (zz - a.z) * Math.cos(a.yaw) - (x - a.x) * Math.sin(a.yaw);
      const gap = Math.hypot(
        side,
        Math.max(0, Math.abs(along) - 0.58 * a.scale),
      );
      const cost =
        Math.abs(delta) * 0.22 +
        Math.abs(target.y - h - 0.63) +
        Math.max(0, 0.29 + 0.22 * a.scale - gap) * 6;
      if (cost < best) {
        goal = new V(x, h, zz);
        yaw = dir + 0.26;
        best = cost;
      }
    }
    if (!goal) return say("Move to firmer ground beside the animal");
    bow.toggle(false);
    ui.recovery = {
      a,
      shaft,
      pos,
      rot,
      axis,
      grip,
      target,
      goal,
      yaw,
      wait: 0,
      t: 0,
      started: false,
      crouch: false,
    };
  }
  function update(dt, grounded) {
    const j = ui.recovery;
    if (!j) return;
    const { a, shaft, target, axis, rot, grip } = j;
    if (!grounded || !a.rig.visible || Math.hypot(a.x - p.x, a.z - p.z) > 4) {
      ui.cancelRecovery();
      return;
    }
    if (!j.started) {
      j.wait += dt;
      if (j.wait > 3.6) {
        ui.cancelRecovery();
        say("Move closer with a clear path");
        return;
      }
      if (ui.equip > 0 || Math.hypot(j.goal.x - p.x, j.goal.z - p.z) > 0.08)
        return;
      j.started = true;
    }
    j.t += dt;
    const t = j.t,
      end = shaft ? 2.36 : 1.86;
    j.crouch = t > 0.12 && t < (shaft ? 0.94 : 1.46);
    const lean =
      ease(t, 0.11, 0.57) *
      (1 - ease(t, shaft ? 0.84 : 1.27, shaft ? 1.28 : 1.69));
    const pull = ease(t, 0.68, 0.97),
      lift = ease(t, 0.82, 1.53),
      stow = ease(t, 1.49, 1.99);
    const weight = ease(t, 0.16, 0.59) * (1 - ease(t, end - 0.36, end));
    const facing = hero.root.rotation.y;
    const right = new V(-Math.cos(facing), 0, Math.sin(facing)),
      forward = new V(Math.sin(facing), 0, Math.cos(facing));
    original = bones.map((bone) => bone.quaternion.clone());
    turn(
      b.spine_03,
      right,
      -lean * T.MathUtils.clamp(1.17 + p.y - target.y, 0.18, 1.25),
    );
    turn(
      b.spine_03,
      up,
      0.19 * lean - (shaft ? 0.21 * lift * (1 - ease(t, 1.9, end)) : 0),
    );
    turn(b.neck_01, right, -0.21 * lean);
    const shoulder = point(b.upperarm_r);
    const work = shaft ? 0 : 0.065 * Math.sin(15 * t) * lean;
    const hold = target
      .clone()
      .addScaledVector(axis, shaft ? 0.19 * pull : 0)
      .addScaledVector(forward, work);
    let orientation;
    if (shaft) {
      const slot = q.slot(store.arrows);
      const sweep = shoulder
        .clone()
        .addScaledVector(right, 0.37)
        .addScaledVector(forward, 0.21)
        .addScaledVector(up, 0.19);
      const nock = slot.pos
        .clone()
        .addScaledVector(slot.axis, 0.36 + 0.13 * (1 - ease(t, 1.78, 1.99)))
        .addScaledVector(slot.out, 0.115 * (1 - ease(t, 1.59, 1.92)));
      hold.lerp(sweep, lift).lerp(nock, stow);
      const carry = new Q().setFromUnitVectors(
        z,
        up.clone().addScaledVector(right, -0.68).normalize(),
      );
      orientation = rot
        .clone()
        .slerp(carry, lift)
        .slerp(slot.rot, ease(t, 1.42, 1.85));
    }
    const down = new Q().setFromUnitVectors(
      new V(-1, 0, 0),
      hold.clone().sub(shoulder).normalize(),
    );
    const high = new Q()
      .setFromAxisAngle(up, facing - Math.PI)
      .multiply(new Q().setFromAxisAngle(new V(1, 0, 0), 2.22))
      .multiply(
        new Q().setFromRotationMatrix(
          new T.Matrix4().makeBasis(z, new V(1, 0, 0), up),
        ),
      );
    const wrist = down.slerp(high, shaft ? lift : 0);
    const palm = new V(-0.091, -0.024, 0).applyQuaternion(wrist);
    const pole = right
      .clone()
      .addScaledVector(forward, -0.67 + lift)
      .addScaledVector(up, -0.37);
    const hand = reach(b, "r", hold.clone().sub(palm), pole, wrist, weight).add(
      palm,
    );
    q.curl(ease(t, 0.52, 0.67) * (1 - ease(t, end - 0.39, end - 0.2)));
    const brace = shaft
      ? point(b.calf_l).addScaledVector(up, 0.105)
      : target.clone().addScaledVector(right, -0.19).addScaledVector(up, 0.06);
    reach(
      b,
      "l",
      brace,
      right.clone().negate().sub(forward),
      new Q().setFromUnitVectors(
        new V(1, 0, 0),
        forward.clone().sub(up).normalize(),
      ),
      lean * 0.92,
    );
    if (shaft && !j.done && t > 0.68) {
      const mesh = shaft.mesh;
      mesh.quaternion.copy(orientation);
      const along = T.MathUtils.lerp(grip, 0.36, lift);
      mesh.position
        .copy(hold)
        .lerp(hand, ease(t, 0.74, 0.94) * (1 - ease(t, 1.8, 1.99)))
        .addScaledVector(z.clone().applyQuaternion(orientation), -along);
    }
    if (!j.done && t >= (shaft ? 1.99 : 1.42)) {
      j.done = true;
      if (shaft) {
        a.rig.shafts.splice(a.rig.shafts.indexOf(shaft), 1);
        shaft.mesh.removeFromParent();
        store.arrows++;
        q.show(store.arrows, false, -1);
        say("+1 arrow · Returned to quiver");
      } else {
        a.harvested = true;
        const meat = [4, 3, 1, 1, 5, 3, 8][a.kind]+(store.knife?1:0);
        store.meat += meat;store.hunted=(store.hunted||0)+meat;
        store.hides++;
        say("+" + meat + " meat · +1 hide");
      }
      save();
    }
    if (t >= end) ui.recovery = null;
  }
  return { begin, update };
}
