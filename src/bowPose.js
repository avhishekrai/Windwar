import { slingPath, gripAt } from "./bowSling.js";
import * as T from "three";
import { aim } from "./footing.js";
const V = T.Vector3,
  Q = T.Quaternion,
  Y = new V(0, 1, 0),
  X = new V(1, 0, 0),
  Z = new V(0, 0, 1);
const point = (b) => b.getWorldPosition(new V());
const orientation = (b) => b.getWorldQuaternion(new Q());
const setWorld = (b, q) =>
  b.quaternion.copy(orientation(b.parent).invert().multiply(q));
const ease = (v, a = 0, b = 1) => T.MathUtils.smoothstep(v, a, b);

// Two-link arm solve. Keep some elbow bend even at full draw.
export function reach(b, side, goal, pole, rotation, weight = 1) {
  const upper = b["upperarm_" + side],
    elbow = b["lowerarm_" + side],
    hand = b["hand_" + side];
  const rest = [upper, elbow, hand].map((bone) => bone.quaternion.clone());
  const shoulder = point(upper),
    axis = goal.clone().sub(shoulder);
  const a = elbow.position.length(),
    c = hand.position.length();
  const d = T.MathUtils.clamp(axis.length(), 0.055, a + c - 0.003);
  axis.normalize();
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const u = (d * d + a * a - c * c) / (2 * d);
  const joint = shoulder
    .clone()
    .addScaledVector(axis, u)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - u * u)));
  aim(upper, elbow, joint);
  aim(elbow, hand, shoulder.addScaledVector(axis, d));
  setWorld(hand, rotation);
  if (weight < 1)
    [upper, elbow, hand].forEach((bone, i) =>
      bone.quaternion.slerp(rest[i], 1 - weight),
    );
  return point(hand);
}
export function bowPose(hero, ui) {
  const b = hero.boneByName;
  const joints = [
    "spine_03",
    "neck_01",
    "head",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
  ].map((n) => b[n]);
  const original = joints.map(() => new Q());
  let applied = false;
  // The mixer may skip writing unchanged tracks, especially for a stationary crouch.
  ui.restorePose = () => {
    if (applied) joints.forEach((bone, i) => bone.quaternion.copy(original[i]));
    applied = false;
  };
  return function pose(
    rig,
    camera,
    lift,
    draw,
    elapsed,
    lastDraw,
    axis,
    quiver,
    time,
    socket,
    progress,
  ) {
    joints.forEach((bone, i) => original[i].copy(bone.quaternion));
    applied = true;
    const heading = ui.bowFreeLook ? (ui.aimYaw ?? camera.rotation.y) : camera.rotation.y;
    const lookYaw = ui.bowLookYaw || 0, lookPitch = ui.bowLookPitch || 0, lookBlend = ui.bowLookBlend || 0;
    // Allow a modest upper-body turn while the hands keep their bow grip.
    const torsoLook = lookYaw * 0.13 * lift;
    const facing = new Q().setFromAxisAngle(Y, heading);
    const right = X.clone().applyQuaternion(facing);
    const pitch = Math.asin(T.MathUtils.clamp(axis.y, -1, 1));
    const release = ease(elapsed, 0, 0.095) * (1 - ease(elapsed, 0.14, 0.42));
    const tension = Math.max(draw, lastDraw * (1 - ease(elapsed, 0.095, 0.41)));
    const retrieving = ease(time, 0, 0.34) * (1 - ease(time, 0.63, 1.1));
    const turnBack = ease(progress, 0, 0.36) * (1 - ease(progress, 0.42, 0.77));
    const twist =
      (0.28 + 0.19 * tension - 0.26 * retrieving) * lift + 0.155 * turnBack;
    const torso = new Q()
      .setFromAxisAngle(right, pitch * 0.65 * lift)
      .multiply(new Q().setFromAxisAngle(Y, -twist + torsoLook));
    setWorld(b.spine_03, torso.multiply(orientation(b.spine_03)));
    const turn = new Q()
      .setFromAxisAngle(right, pitch * 0.29 * lift)
      .multiply(new Q().setFromAxisAngle(Y, twist + 0.715 * lift));
    setWorld(b.neck_01, turn.multiply(orientation(b.neck_01)));
    const up = right.clone().cross(axis).normalize();
    const lateral = axis.clone().cross(up).normalize();
    const anchor = point(b.head)
      .addScaledVector(right, 0.111)
      .addScaledVector(axis, 0.075)
      .addScaledVector(up, -0.027);
    // Lower the bow slightly while nocking, then push the grip toward the target.
    const drop = (1 - tension) * 0.209 + release * 0.026 + 0.065 * retrieving + 0.105 * lookBlend;
    const extension = 0.465 + 0.155 * tension + 0.018 * release;
    const grip = anchor
      .clone()
      .addScaledVector(axis, extension)
      .addScaledVector(up, -0.069 - drop)
      .addScaledVector(right, -0.029 - 0.012 * (1 - tension));
    const high = new Q()
      .setFromRotationMatrix(
        new T.Matrix4().makeBasis(lateral, up, axis.clone().negate()),
      )
      .multiply(
        new Q().setFromAxisAngle(
          Z,
          -0.17 - 0.14 * (1 - tension) + release * 0.09,
        ),
      );
    const {
      hand,
      rotation,
      pole: leftPole,
      raise,
    } = slingPath(socket, point(b.upperarm_l), progress, grip, high);
    rig.quaternion.copy(rotation);
    const grasp = ease(progress, 0, gripAt);
    const mountGrip = hand.clone();
    leftPole.lerp(new V(-1, -0.76, 0.18).applyQuaternion(facing), raise);
    const L = (x, y, z) => new V(x, y, z).applyQuaternion(rig.quaternion);
    const palm = L(0.012, 0.005, -0.083);
    const left = reach(
      b,
      "l",
      hand.sub(palm),
      leftPole,
      rig.quaternion
        .clone()
        .multiply(
          new Q().setFromRotationMatrix(
            new T.Matrix4().makeBasis(
              Z.clone().negate(),
              X,
              Y.clone().negate(),
            ),
          ),
        ),
      grasp,
    );
    rig.position
      .copy(progress <= gripAt ? mountGrip : left.add(palm))
      .add(L(0, 0.066, 0));
    function lookHead() {
      if (Math.abs(lookYaw) + Math.abs(lookPitch) < 0.0001) return;
      // Add the glance after solving the arms, so it cannot detach the bow.
      const glance = (bone, y, p) => setWorld(bone, new Q().setFromAxisAngle(Y, y * lift).multiply(new Q().setFromAxisAngle(right, p * lift)).multiply(orientation(bone)));
      glance(b.neck_01, lookYaw * 0.52, lookPitch * 0.58);
      glance(b.head, lookYaw * 0.35, lookPitch * 0.42);
    }
    if (progress < 0.76) { lookHead(); return; }
    // The free hand starts reaching only after the bow clears the sling.
    const nock = rig.position.clone().add(L(0.025, 0, 0.213 + 0.407 * tension));
    // The release hand follows the jaw briefly before returning to the next arrow.
    const wrist = nock.clone();
    const recoilOffset = new V()
      .addScaledVector(axis, -0.145 * release)
      .addScaledVector(right, 0.056 * release);
    const pole = new V(
      1 - 0.88 * tension,
      -1.24 + 1.93 * tension,
      1.65,
    ).applyQuaternion(facing);
    const handRotation = rig.quaternion
      .clone()
      .multiply(
        new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(Z, X, Y)),
      );
    const path = quiver.path(
      time,
      rig,
      point(b.upperarm_r),
      right,
      new V(0, 0, -1).applyQuaternion(facing),
    );
    // Use the same visible finger-contact point throughout pickup, holding,
    // nocking and reverse stow. Previously its offset changed at ready.
    const weight = ease(time, 0, 0.34) * (1 - path.settle);
    const contactOffset = new V(0.091, 0.024, 0);
    wrist.add(contactOffset.clone().applyQuaternion(handRotation)).add(recoilOffset);
    if (weight > 0) {
      const overhand = new Q()
        .setFromAxisAngle(Y, heading)
        .multiply(new Q().setFromAxisAngle(X, 2.22))
        .multiply(
          new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(Z, X, Y)),
        );
      // The glove extends along its local -X axis.
      handRotation.slerp(overhand, weight);
      const offset = contactOffset.clone().applyQuaternion(handRotation);
      wrist.lerp(path.finger.clone().add(offset), path.reach);
      pole.lerp(new V(1, -0.43, -0.24).applyQuaternion(facing), weight);
    }
    if (time >= 0 && time < 0.225 && elapsed >= 1) {
      const enter = ease(time, 0, 0.225);
      const resting = point(b.hand_r);
      wrist
        .lerp(resting, 1 - enter)
        .addScaledVector(right, 0.11 * Math.sin(Math.PI * enter));
      handRotation.slerp(orientation(b.hand_r), 1 - enter);
      pole.lerp(new V(0.3, 0, 1).applyQuaternion(facing), 1 - enter);
    }
    reach(b, "r", wrist, pole, handRotation, ease(progress, 0.76, 1));
    lookHead();
    return path;
  };
}
