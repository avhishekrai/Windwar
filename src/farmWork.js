import * as T from "three";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";
const V = T.Vector3,
  up = new V(0, 1, 0),
  ease = T.MathUtils.smoothstep;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function farmWork(world, hero, ui, store, save, say) {
  const p = hero.root.position,
    b = hero.boneByName;
  store.milk ??= 0;
  store.eggs ??= 0;
  store.milkAt ??= {};
  store.layAt ??= 0;
  const nest = new V(-2.93, 30.73, -17.52);
  function prop(shape, color, parent = world.scene) {
    const m = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({ color, roughness: 0.78 }),
    );
    parent.add(m);
    m.castShadow = true;
    return m;
  }
  const straw = prop(new T.TorusGeometry(0.235, 0.073, 8, 28), 0xb1813d);
  straw.position.copy(nest);
  straw.rotation.x = Math.PI / 2;
  const base = prop(new T.CylinderGeometry(0.24, 0.19, 0.21, 16), 0x85592e);
  base.position.copy(nest);
  base.position.y -= 0.121;
  const eggs = [-0.074, 0.074].map((x) => {
    const egg = prop(new T.SphereGeometry(0.055, 12, 10), 0xffe8ba);
    egg.scale.y = 1.32;
    egg.position.copy(nest);
    egg.position.x += x;
    egg.position.y += 0.04;
    return egg;
  });
  const pail = new T.Group();
  world.scene.add(pail);
  const rim = prop(
    new T.CylinderGeometry(0.14, 0.108, 0.216, 16, 1, true),
    0x865633,
    pail,
  );
  rim.material.side = T.DoubleSide;
  rim.position.y = 0.11;
  for (const h of [0.045, 0.193]) {
    const ring = prop(
      new T.TorusGeometry(0.108 + 0.145 * h, 0.009, 6, 18),
      0x50545a,
      pail,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = h;
  }
  const milk = prop(
    new T.CylinderGeometry(0.114, 0.104, 0.01, 16),
    0xfff4d9,
    pail,
  );
  const streams = [0, 1].map(() =>
    prop(new T.CylinderGeometry(0.004, 0.004, 1, 5), 0xfffcde, pail),
  );
  const grain = new T.InstancedMesh(
    new T.SphereGeometry(0.019, 5, 4),
    new T.MeshStandardMaterial({ color: 0xeaba54 }),
    28,
  );
  world.scene.add(grain);
  grain.frustumCulled = false;
  pail.visible = grain.visible = false;
  const restore = ui.restorePose;
  let saved = [],
    j;
  ui.restorePose = () => {
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    if (saved.length)
      for (const side of ["l", "r"]) hero.setVisualGrip(side, 0);
    saved = [];
    restore?.();
  };
  const ready = (a) => !(store.milkAt[a.i] > Date.now());
  function nearby() {
    if (!world.farm || Math.abs(p.y - 30.5) > 2 || distance(p, nest) > 18)
      return {};
    const a = world.farm.herd
      .filter((a) => !a.sleeping && !a.mesh.userData.settled && distance(a.p, p) < 2.65)
      .sort((a, b) => distance(a.p, p) - distance(b.p, p))[0];
    return { a, coop: distance(p, nest) < 2.15 && p.z > nest.z - 0.15 };
  }
  function cancel() {
    if (j?.a) j.a.tended = false;
    ui.chore = j = null;
    grain.visible = pail.visible = false;
  }
  function begin(key) {
    const { a: animal, coop } = nearby(),
      collect = key === "KeyL",
      milking = key === "KeyM",
      a = collect ? null : animal;
    if (collect && (!coop || store.layAt > Date.now()))
      return say(
        coop ? "The hens need more time" : "Look for the nest at the coop",
      );
    if (!collect && !a) return say("Come closer to a farm animal");
    if (milking) {
      if (a.i > 3) return say("Milk an adult cow or goat");
      if (!ready(a)) return say("Already milked · let her rest");
      if (!a.calm) return say("Feed her with Q first");
    }
    const target = (collect ? nest : a.p).clone();
    let dir = target.clone().sub(p).setY(0).normalize();
    if (!dir.lengthSq()) dir.z = -1;
    if (milking) {
      const yaw = a.mesh.rotation.y,
        side = new V(Math.cos(yaw), 0, -Math.sin(yaw));
      if (dir.dot(side) < 0) side.negate();
      dir = side;
      target.addScaledVector(
        new V(Math.sin(yaw), 0, Math.cos(yaw)),
        -0.22 * a.height,
      );
    }
    if (collect) dir.set(0, 0, -1);
    const goal = target
      .clone()
      .addScaledVector(
        dir,
        collect
          ? -0.62
          : milking
            ? a.kind
              ? -0.6
              : -0.79
            : -(a.radius + 0.58),
      );
    goal.y = p.y;
    if (world.blocked(goal.x, p.y + 0.28, goal.z, 0.29, 1.47))
      return say("Try from the other side");
    if (a) a.tended = true;
    ui.chore = j = {
      a,
      collect,
      milking,
      target,
      goal,
      dir,
      yaw: Math.atan2(dir.x, dir.z),
      started: false,
      crouch: false,
      t: 0,
      end: milking ? 4.7 : collect ? 2.5 : 2.05,
    };
  }
  function update(dt, enabled) {
    const { a: animal, coop } = nearby();
    ui.farmHint = "";
    straw.visible = base.visible = !!world.farm;
    eggs.forEach((e, i) => {
      e.visible = !!world.farm && store.layAt <= Date.now();
      e.position.copy(nest);
      e.position.x += i ? 0.074 : -0.074;
      e.position.y += 0.04;
    });
    if (!enabled) {
      if (j) cancel();
      return;
    }
    if (!j) {
      const hints = [];
      if (coop)
        hints.push(
          store.layAt > Date.now()
            ? "Nest · " + Math.ceil((store.layAt - Date.now()) / 1000) + "s"
            : "L Collect eggs",
        );
      if (animal) {
        hints.push("Q Feed " + animal.name);
        if (animal.i < 4)
          hints.push(
            !ready(animal)
              ? "Milked"
              : animal.calm
                ? "M Milk"
                : "Feed before milking",
          );
      }
      ui.farmHint = hints.join("  |  ");
      return;
    }
    const { a, goal, target, dir, end, collect, milking } = j;
    ui.farmHint =
      (collect ? "Gathering eggs" : milking ? "Milking" : "Feeding") +
      " · X Cancel";
    j.t += dt;
    if (!j.started) {
      if (j.t > 3.5) {
        cancel();
        say("Path blocked · try from closer");
        return;
      }
      if (distance(p, goal) > 0.085 || ui.equip > 0) return;
      j.started = true;
      j.t = 0;
    }
    const t = j.t;
    if (t >= end) {
      if (collect) {
        store.eggs += 2;
        store.layAt = Date.now() + 180000;
        say("+2 eggs · K to cook at camp");
      } else if (milking) {
        store.milk++;
        store.milkAt[a.i] = Date.now() + 240000;
        say("+1 milk · K to boil at camp");
      } else {
        a.hunger = 0;
        a.calm = 30;
        a.chew = 4;
        say(a.name + " fed" + (a.i < 4 && ready(a) ? " · M to milk" : ""));
      }
      save();
      cancel();
      return;
    }
    const weight = ease(t, 0.08, 0.62) * (1 - ease(t, end - 0.61, end));
    const low = milking || collect || a.kind === 2;
    j.crouch = low && t > 0.09 && t < end - 0.35;
    const right = new V(-dir.z, 0, dir.x);
    const remember = (bone) => saved.push([bone, bone.quaternion.clone()]);
    function lean(bone, angle) {
      remember(bone);
      const axis = right
        .clone()
        .applyQuaternion(
          bone.parent.getWorldQuaternion(new T.Quaternion()).invert(),
        );
      bone.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(axis, -angle * weight),
      );
    }
    lean(b.spine_03, collect ? 0.82 : milking ? (a.kind ? 0.78 : 0.54) : 0.4);
    lean(b.neck_01, 0.22);
    function hand(side, pos, grip) {
      const bones = ["upperarm_", "lowerarm_", "hand_"].map((k) => b[k + side]);
      bones.forEach(remember);
      solveOarGrip(b, side, pos, right, hero.root);
      for (const [bone, q] of saved.slice(-3))
        bone.quaternion.slerp(q, 1 - weight);
      hero.setVisualGrip(side, grip * weight);
      return bones[2].localToWorld(palmInHand(side));
    }
    if (milking) {
      pail.visible = true;
      pail.position.copy(target).addScaledVector(dir, -0.23);
      pail.scale.setScalar(Math.max(0.001, weight));
      milk.position.y = 0.02 + 0.17 * ease(t, 0.67, end - 0.68);
      streams.forEach((stream, i) => {
        const squeeze = 0.5 + 0.5 * Math.sin(t * 9 + i * Math.PI);
        const pos = target
          .clone()
          .addScaledVector(right, i ? 0.066 : -0.066)
          .addScaledVector(dir, -0.17);
        pos.y += a.height * 0.43 - 0.055 * squeeze;
        const palm = hand(i ? "r" : "l", pos, 0.34 + 0.65 * squeeze);
        const delta = palm.sub(pail.position);
        const bottom = new V(0, milk.position.y, 0);
        stream.position.lerpVectors(bottom, delta, 0.5);
        delta.sub(bottom);
        stream.scale.y = delta.length();
        stream.quaternion.setFromUnitVectors(up, delta.normalize());
        stream.visible = weight > 0.99 && squeeze > 0.51;
      });
    } else if (collect) {
      eggs.forEach((egg, i) => {
        const tuck = ease(t, 0.73 + i * 0.36, 1.4 + i * 0.36);
        const pos = egg.position.clone().lerp(
          p
            .clone()
            .addScaledVector(dir, 0.29)
            .addScaledVector(right, i ? 0.2 : -0.2)
            .addScaledVector(up, 0.87),
          tuck,
        );
        const palm = hand(i ? "r" : "l", pos, 0.64 * tuck);
        if (t > 0.73 + i * 0.36) egg.position.copy(palm);
        egg.visible = t < 1.93 + i * 0.21;
      });
    } else {
      const swing = ease(t, 0.48, 0.91),
        height = low ? 0.65 : 1.13;
      const palm = hand(
        "r",
        p
          .clone()
          .addScaledVector(up, height + 0.14 * Math.sin(swing * 3.14))
          .addScaledVector(dir, 0.18 + 0.5 * swing)
          .addScaledVector(right, 0.26 - 0.24 * swing),
        1 - swing,
      );
      hand(
        "l",
        p
          .clone()
          .addScaledVector(dir, 0.29)
          .addScaledVector(up, height - 0.09)
          .addScaledVector(right, -0.21),
        0.48,
      );
      if (!j.release && t > 0.76) j.release = palm;
      if (j.release) {
        grain.visible = true;
        for (let i = 0; i < grain.count; i++) {
          const u = T.MathUtils.clamp((t - 0.76 - i * 0.009) / 0.59, 0, 1);
          const v = j.release
            .clone()
            .lerp(target, u)
            .addScaledVector(right, 0.24 * u * Math.sin(i * 7));
          v.y += 0.04 + 0.85 * u * (1 - u);
          v.addScaledVector(dir, -u * (a.radius * 0.65 + 0.1 * Math.cos(i)));
          grain.setMatrixAt(i, new T.Matrix4().makeTranslation(v.x, v.y, v.z));
        }
        grain.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { begin, update, cancel };
}
