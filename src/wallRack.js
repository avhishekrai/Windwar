import { Object3D, Vector3 as V, Quaternion as Q, MathUtils } from "three";
import { solveOarGrip } from "./rowingGrip.js";
const ease = MathUtils.smoothstep;
export function wallRack(j, hero, bow, ui) {
  const { rig, socket, quiver } = bow,
    mount = quiver.mount,
    spine = mount.parent,
    wall = j.d.house;
  const anchor = new Object3D();
  anchor.position.copy(mount.position);
  anchor.quaternion.copy(mount.quaternion);
  spine.add(anchor);
  const bed = j.goal.clone(),
    rack = new V(j.d.x - 2.95, bed.y, j.d.z - 0.925);
  const b = hero.boneByName,
    root = hero.root;
  let t = 0;
  j.goal.copy(rack);
  const kit = [
    [rig, socket, "l", -0.066, new V(-2.43, 1.37, -1.21), new Q(), 0.28],
    [
      mount,
      anchor,
      "r",
      0.38,
      new V(-2.45, 0.96, -0.66),
      new Q().setFromAxisAngle(new V(0, 1, 0), -Math.PI / 2),
      2.21,
    ],
  ];
  function restore() {
    if (state.active) {
      socket.add(rig);
      rig.position.setScalar(0);
      rig.quaternion.identity();
      spine.add(mount);
      mount.position.copy(anchor.position);
      mount.quaternion.copy(anchor.quaternion);
      socket.visible = rig.visible = mount.visible = true;
      quiver.grip(0);
      quiver.curl(0);
    }
    anchor.removeFromParent();
  }
  function move(phase, goal) {
    state.phase = phase;
    j.goal.copy(goal);
    j.wait = j.view = j.t = 0;
    j.started = j.exiting = false;
  }
  function place() {
    socket.visible = false;
    rig.visible = mount.visible = true;
    for (const [obj, , , , end, q] of kit) {
      obj.position.copy(end);
      obj.quaternion.copy(q);
    }
  }
  function animate(dt) {
    const reverse = state.phase === "dress";
    t = MathUtils.clamp(t + (reverse ? -dt : dt), 0, 4.22);
    j.view = ease(t, 0, 0.52) * (1 - ease(t, 3.82, 4.22));
    ui.homeHint =
      (reverse ? "Putting on " : "Hanging up ") +
      (t < 2.21 ? "bow" : "quiver") +
      (reverse ? "" : " · X Cancel");
    if (!state.active) {
      state.active = true;
      for (const [obj] of kit) wall.add(obj);
    }
    socket.visible = false;
    rig.visible = mount.visible = true;
    const inv = wall.getWorldQuaternion(new Q()).invert();
    for (const [obj, source, side, height, end, q, start] of kit) {
      const u = t - start,
        sign = side === "l" ? -1 : 1;
      const w = ease(u, 0, 0.53) * (1 - ease(u, 1.47, 1.92));
      const f = ease(u, 0.52, 1.46),
        lift = Math.sin(Math.PI * f);
      if (w) {
        b.spine_02.rotation.y += sign * w * (0.31 - 0.47 * f);
        b.head.rotation.y += sign * w * 0.19 * (1 - f);
        b.spine_02.rotation.x += 0.09 * w * f;
      }
      const rot = source
        .getWorldQuaternion(new Q())
        .premultiply(inv)
        .slerp(q, f);
      const grip = wall
        .worldToLocal(source.localToWorld(new V(0, height, 0)))
        .lerp(end.clone().add(new V(0, height, 0)), f);
      grip.z += sign * 0.36 * lift;
      grip.y += 0.19 * lift;
      grip.x -= 0.07 * lift;
      obj.quaternion.copy(rot);
      obj.position.copy(grip).sub(new V(0, height, 0).applyQuaternion(rot));
      if (w) {
        const arm = [
          b["upperarm_" + side],
          b["lowerarm_" + side],
          b["hand_" + side],
        ];
        const before = arm.map((a) => a.quaternion.clone());
        solveOarGrip(
          b,
          side,
          wall.localToWorld(grip),
          new V(0, 1, 0).applyQuaternion(obj.getWorldQuaternion(new Q())),
          root,
        );
        arm.forEach((a, i) => a.quaternion.slerp(before[i], 1 - w));
      }
      (side === "l" ? quiver.grip : quiver.curl)(
        ease(u, 0.39, 0.54) * (1 - ease(u, 1.45, 1.63)),
      );
    }
    if (t >= 4.22) move("bed", bed);
    return reverse && t === 0;
  }
  const state = {
    phase: "approach",
    active: false,
    restore,
    place,
    animate,
    back: () => move("return", rack),
  };
  return state;
}
