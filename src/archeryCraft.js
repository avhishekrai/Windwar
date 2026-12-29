import * as T from "three";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";
import { slingPath, gripAt } from "./bowSling.js";
const V = T.Vector3,
  Q = T.Quaternion,
  ease = T.MathUtils.smoothstep;
const up = new V(0, 1, 0),
  along = new V(0, 0, 1);
const worldPoint = (b) => b.getWorldPosition(new V());
const bell = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

export function archeryCraft(world, hero, ui, bow) {
  const { rig, arrow, socket, quiver, string, wood, flex } = bow;
  const b = hero.boneByName,
    root = hero.root;
  const props = new T.Group();
  props.name = "Fletching and carving";
  world.scene.add(props);
  const blade = new T.Group();
  blade.name = "Carving knife";
  props.add(blade);
  function block(parent, c, x, y, z, w, h, d) {
    const part = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: c, roughness: 0.6 }),
    );
    part.position.set(x, y, z);
    part.castShadow = true;
    parent.add(part);
    return part;
  }
  block(blade, 0x573622, 0, 0, 0, 0.026, 0.026, 0.115);
  block(blade, 0xb7bfbe, 0, 0, 0.113, 0.009, 0.035, 0.115);
  const chips = Array.from({ length: 8 }, () =>
    block(props, 0xcf9157, 0, 0, 0, 0.008, 0.004, 0.044),
  );
  const shafts = Array.from({ length: 6 }, (_, i) => {
    const shaft = arrow.clone();
    shaft.name = "Crafted shaft " + (i + 1);
    props.add(shaft);
    return shaft;
  });
  props.visible = false;
  let job = null;
  const joints = [
    "spine_02",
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
  const saved = joints.map(() => new Q());
  const restore = ui.restorePose;
  let posed = false;
  ui.restorePose = () => {
    if (posed) {
      joints.forEach((bone, i) => bone.quaternion.copy(saved[i]));
      quiver.grip(0);
      quiver.curl(0);
      posed = false;
    }
    restore?.();
  };
  function begin(kind, store, finish) {
    bow.toggle(false);
    const arrows = kind === "arrows";
    job = ui.chore = {
      craft: true,
      arrows,
      level: store.bow,
      count: store.arrows,
      t: 0,
      end: arrows ? 4.65 : 5.65,
      goal: root.position.clone(),
      yaw: root.rotation.y,
      started: true,
      crouch: false,
      view: 0,
      finish,
    };
  }
  function cancel() {
    if (!job) return;
    props.visible = false;
    if (!job.arrows && job.t > 0) {
      flex(0, 0);
      string.visible = true;
      rig.scale.setScalar(1);
      socket.add(rig);
      rig.position.setScalar(0);
      rig.quaternion.identity();
      socket.visible = quiver.mount.visible = rig.visible = job.level > 0;
    }
    ui.craftHint = "";
    ui.chore = job = null;
  }
  function update(dt, canWork) {
    if (!job) return;
    if (!canWork || root.position.distanceTo(job.goal) > 0.85) {
      cancel();
      return;
    }
    if (ui.equip > 0) {
      ui.craftHint = "Putting bow away · X Cancel";
      return;
    }
    const j = job,
      t = (j.t += dt);
    if (t >= j.end) {
      cancel();
      j.finish();
      if (!j.arrows) socket.visible = quiver.mount.visible = rig.visible = true;
      else quiver.show(j.count + 6, false, -1);
      return;
    }
    const arrows = j.arrows;
    const stash = arrows ? 2.35 : 3.8;
    j.view = bell(t, 0, 1.3, stash - 0.34, j.end - 0.35);
    const label = arrows
      ? t < 1.36
        ? "Trimming shafts"
        : t < 2.4
          ? "Binding feathers"
          : "Filling the quiver"
      : t < 2.14
        ? "Shaping the limbs"
        : t < 3.05
          ? "Fitting the string"
          : t < 3.8
            ? "Checking tension"
            : "Securing the bow";
    ui.craftHint =
      label + " · " + Math.floor((100 * t) / j.end) + "% · X Cancel";
    joints.forEach((bone, i) => saved[i].copy(bone.quaternion));
    posed = true;
    const rot = root.quaternion,
      local = (x, y, z) => new V(x, y, z).applyQuaternion(rot);
    const left = local(1, 0, 0);
    function tilt(bone, axis, angle) {
      const localAxis = axis
        .clone()
        .applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert());
      bone.quaternion.premultiply(new Q().setFromAxisAngle(localAxis, angle));
    }
    const work = bell(t, 0.05, 0.79, stash - 0.24, stash + 0.48),
      turn = bell(t, stash - 0.1, stash + 0.85, j.end - 0.53, j.end);
    const scrape = Math.sin(14 * t) * bell(t, 0.73, 1.03, 1.74, 2.12);
    tilt(b.spine_02, left, work * (0.16 + 0.024 * scrape));
    tilt(b.spine_03, up, (arrows ? -1 : 1) * (0.11 * work + 0.33 * turn));
    tilt(b.neck_01, left, 0.28 * work - 0.07 * turn);
    tilt(b.head, up, (arrows ? -1 : 1) * (0.095 * work + 0.26 * turn));
    const shoulder = worldPoint(b.upperarm_l).lerp(
      worldPoint(b.upperarm_r),
      0.5,
    );
    const point = (x, y, z) => shoulder.clone().add(local(x, y, z));
    function hand(side, goal, axis, w, curl) {
      const bones = ["upperarm_", "lowerarm_", "hand_"].map(
        (key) => b[key + side],
      );
      const initial = bones.map((bone) => bone.quaternion.clone());
      solveOarGrip(b, side, goal, axis, root);
      bones.forEach((bone, i) => bone.quaternion.slerp(initial[i], 1 - w));
      (side === "l" ? quiver.grip : quiver.curl)(w * curl);
      return bones[2].localToWorld(palmInHand(side));
    }
    props.visible = true;
    for (const shaft of shafts) shaft.visible = arrows && t > 0.32;
    for (const chip of chips) chip.visible = false;
    blade.visible = false;
    function shave(palm, contact, amount) {
      blade.visible = amount > 0.02;
      blade.position.copy(palm);
      blade.quaternion.setFromUnitVectors(
        along,
        contact.clone().sub(palm).normalize(),
      );
      blade.scale.set(
        amount,
        amount,
        amount * T.MathUtils.clamp(palm.distanceTo(contact) / 0.16, 0.85, 1.1),
      );
      chips.forEach((chip, i) => {
        const age = t - 0.87 - i * 0.144;
        chip.visible = age >= 0 && age < 0.41 && amount > 0.2;
        if (!chip.visible) return;
        chip.position
          .copy(contact)
          .add(
            local(
              -age * (0.17 + 0.14 * Math.sin(i)),
              age * (0.23 - 4.9 * age),
              age * 0.33,
            ),
          );
        chip.rotation.set(i + age * 9, age * 12, i * 0.71);
        chip.scale.setScalar(1 - ease(age, 0.29, 0.41));
      });
    }
    if (!arrows) {
      // The real weapon follows the same shoulder arc used when equipping it.
      const unstrap = j.level ? ease(t, 0.01, 1.03) : 1;
      const progress = unstrap * (1 - ease(t, 3.78, 5.55));
      const stringing = bell(t, 1.95, 2.57, 2.84, 3.18);
      const pull = bell(t, 3.05, 3.48, 3.54, 3.69);
      const pickup = j.level ? 1 : ease(t, 0.13, 0.77);
      const grip = point(
        0.12 + 0.19 * stringing,
        -0.32 - 0.065 * stringing + 0.016 * scrape,
        0.43 + 0.04 * stringing + 0.06 * pull,
      ).lerp(point(0.31, -0.53, 0.14), 1 - pickup);
      const holdRotation = rot
        .clone()
        .multiply(
          new Q().setFromEuler(
            new T.Euler(
              0.02,
              0.04,
              1.45 - 0.27 * stringing + 0.04 * scrape - 1.31 * (1 - pickup),
              "YXZ",
            ),
          ),
        );
      // Keep the string facing the torso while testing the draw.
      holdRotation.multiply(new Q().setFromAxisAngle(up, Math.PI));
      const path = slingPath(
        socket,
        worldPoint(b.upperarm_l),
        progress,
        grip,
        holdRotation,
      );
      const axis = up.clone().applyQuaternion(path.rotation);
      const w = j.level
        ? ease(progress, 0, gripAt)
        : bell(t, 0, 0.55, 5.01, 5.55);
      const palm = hand("l", path.hand, axis, w, 1);
      if (rig.parent !== world.scene) world.scene.add(rig);
      rig.visible = j.level > 0 || t > 0.24;
      arrow.visible = false;
      rig.getObjectByName("First person glove").visible = false;
      socket.visible = quiver.mount.visible = j.level > 0 || t > 3.68;
      rig.quaternion.copy(path.rotation);
      const held = ease(progress, gripAt, gripAt + 0.16);
      rig.position
        .copy(path.hand)
        .lerp(palm, held)
        .addScaledVector(axis, 0.066);
      rig.scale.setScalar(1);
      const color = [0, 0xd28a50, 0xa85631, 0x59646a];
      wood.color
        .setHex(color[Math.max(j.level, 1)])
        .lerp(new T.Color(color[j.level + 1]), ease(t, 1, 2.3));
      const bend = 0.11 * stringing + 0.24 * pull;
      flex(bend, 0);
      const contact = rig.localToWorld(
        new V(
          0,
          0.284 + 0.091 * scrape,
          0.255 * ((0.144 + 0.091 * scrape) / 0.61) ** 2,
        ),
      );
      const bladeWeight = bell(t, 0.62, 0.93, 1.86, 2.12);
      const nock = rig.localToWorld(
        new V(0, 0.75 - 0.057 * bend, 0.199 + 0.117 * bend),
      );
      const check = rig.localToWorld(new V(0, 0, 0.213 + 0.407 * bend));
      const target = contact
        .clone()
        .add(local(-0.074, 0.125, -0.063))
        .lerp(nock, stringing)
        .lerp(check, ease(t, 2.84, 3.14));
      const right = hand(
        "r",
        target,
        local(0.074, -0.125, 0.063)
          .normalize()
          .lerp(axis, ease(t, 1.88, 2.46))
          .normalize(),
        bell(t, 0.34, 0.84, 3.68, 4.2),
        0.86,
      );
      shave(right, contact, bladeWeight);
      string.visible = t >= 2.06 || (j.level > 0 && t < 1.06);
      if (t >= 2.06 && t < 2.8) {
        const pos = string.geometry.attributes.position,
          tip = rig
            .worldToLocal(right.clone())
            .lerp(
              new V(0, 0.75 - 0.057 * bend, 0.199 + 0.117 * bend),
              ease(t, 2.56, 2.8),
            );
        pos.setXYZ(0, tip.x, tip.y, tip.z);
        pos.setXYZ(
          1,
          tip.x * 0.5,
          (tip.y - 0.75 + 0.057 * bend) * 0.5,
          (tip.z + 0.199 + 0.117 * bend) * 0.5 + 0.04 * (1 - stringing),
        );
        pos.needsUpdate = true;
      }
    } else {
      const lift = ease(t, 2.32, 3.19),
        reach = ease(t, 3.02, 3.63),
        insert = ease(t, 3.57, 4.24);
      const first = quiver.slot(Math.min(j.count, 6)),
        axis = first.axis;
      const pickup = ease(t, 0.17, 0.77);
      const hub = point(0.05, -0.29 + 0.02 * scrape, 0.42).lerp(
        point(0.27, -0.54, 0.15),
        1 - pickup,
      );
      const shaftAxis = local(
        -pickup,
        1 - pickup + 0.09 + 0.04 * scrape,
        0,
      ).normalize();
      const leftGrip = hand(
        "l",
        hub.clone().addScaledVector(shaftAxis, -0.09),
        shaftAxis,
        bell(t, 0, 0.6, 2.4, 2.98),
        0.86,
      );
      const center = leftGrip.addScaledVector(shaftAxis, 0.09);
      const binding = bell(t, 1.27, 1.6, 2.14, 2.38);
      const contact = center
        .clone()
        .addScaledVector(shaftAxis, 0.21 + 0.058 * scrape + 0.084 * binding);
      const target = contact
        .clone()
        .add(
          local(
            0,
            0.14 * (1 - binding) + 0.039 * binding * Math.cos(20 * t),
            -0.07 + 0.04 * binding * Math.sin(20 * t),
          ),
        );
      target.lerp(
        center.clone().addScaledVector(shaftAxis, 0.17),
        ease(t, 2.13, 2.35),
      );
      const sweep = point(-0.61, 0.22, 0.18);
      const endGrip = first.pos
        .clone()
        .addScaledVector(axis, 0.18 + 0.33 * (1 - insert));
      target.lerp(sweep, lift).lerp(endGrip, reach);
      const direction = shaftAxis
        .clone()
        .lerp(local(-0.48, 1, 0.05).normalize(), lift)
        .normalize()
        .lerp(axis, reach)
        .normalize();
      const palm = hand(
        "r",
        target,
        local(0, -0.14, 0.07)
          .normalize()
          .lerp(direction, ease(t, 1.24, 1.56))
          .normalize(),
        bell(t, 0.28, 0.75, 4.2, 4.62),
        0.86,
      );
      shave(palm, contact, bell(t, 0.62, 0.86, 1.28, 1.52));
      center.lerp(palm.addScaledVector(direction, -0.17), ease(t, 2.25, 2.47));
      const q = new Q().setFromUnitVectors(along, direction);
      shafts.forEach((shaft, i) => {
        const slot = quiver.slot(Math.min(j.count, 6) + i),
          a = (i * Math.PI) / 3;
        const offset = new V(
          0.019 * Math.cos(a),
          0.019 * Math.sin(a),
          0,
        ).applyQuaternion(q);
        const seat = slot.pos
          .clone()
          .addScaledVector(slot.axis, 0.42 * (1 - insert));
        shaft.position
          .copy(center)
          .add(offset)
          .lerp(seat, ease(t, 3.35, 3.77));
        shaft.quaternion.copy(q).slerp(slot.rot, reach);
        shaft.scale.setScalar(1);
        shaft.children
          .slice(2)
          .forEach((part) => (part.visible = t > 1.42 + i * 0.12));
      });
    }
  }
  return { begin, cancel, update };
}
