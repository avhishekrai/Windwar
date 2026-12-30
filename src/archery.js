import { bowSling, equipSeconds, startNock, gripAt } from "./bowSling.js";
import { makeQuiver, pickup, ready } from "./quiver.js";
import { bowPose } from "./bowPose.js";
import { bowSurfaces } from "./surfaceDetail.js";
import * as T from "three";
const V = T.Vector3;
export function archery(
  world,
  hero,
  camera,
  canvas,
  ui,
  store,
  save,
  say,
  fauna,
) {
  const rig = new T.Group(),
    bow = new T.Group(),
    arrows = [];
  const pose = bowPose(hero, ui);
  const support = new T.Group(),
    limbs = [];
  world.scene.add(rig);
  rig.name = "Held bow";
  support.name = "First person glove";
  bow.add(support);
  rig.add(bow);
  rig.visible = false;
  const { wood, wrap, glove, sleeve } = bowSurfaces(),
    metal = new T.MeshStandardMaterial({
      color: 0xf4c779,
      metalness: 0.54,
      roughness: 0.31,
    });
  function rod(group, a, b, r, mat, r2 = r) {
    const start = new V(...a),
      end = new V(...b),
      axis = end.clone().sub(start);
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r2, r, axis.length(), 10),
      mat,
    );
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.normalize());
    group.add(mesh);
    return mesh;
  }
  const string = new T.Line(
    new T.BufferGeometry().setFromPoints([new V(), new V(), new V()]),
    new T.LineBasicMaterial({ color: 0xe4dfbf }),
  );
  string.frustumCulled = false;
  bow.add(string);
  rod(bow, [0, -0.19, 0], [0, 0.16, 0], 0.021, wrap);
  for (const side of [-1, 1]) {
    const limb = new T.Group();
    bow.add(limb);
    limbs.push(limb);
    let prev = [0, 0.14 * side, 0];
    for (let i = 1; i <= 18; i++) {
      const f = i / 18,
        tip = [
          0,
          side * (0.14 + 0.61 * f),
          0.255 * f * f - 0.056 * Math.max(0, (f - 0.8) * 5),
        ];
      const segment = rod(
        limb,
        prev,
        tip,
        0.021 - f * 0.014,
        i % 14 === 1 || i === 18 ? metal : wood,
        0.02 - f * 0.014,
      );
      const uv = segment.geometry.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setY(j, (i - 1 + uv.getY(j)) / 18);
      segment.updateMatrix();
      segment.geometry.applyMatrix4(segment.matrix);
      segment.position.setScalar(0);
      segment.quaternion.identity();
      segment.userData.rest =
        segment.geometry.attributes.position.array.slice();
      prev = tip;
    }
  }

  // Keep the support arm and grip in bow space throughout the draw.
  rod(
    support,
    [-0.22, -0.18, 0.38],
    [-0.051, -0.081, 0.063],
    0.078,
    sleeve,
    0.049,
  );
  rod(
    support,
    [-0.076, -0.096, 0.106],
    [-0.048, -0.08, 0.051],
    0.055,
    glove,
    0.05,
  );
  rod(support, [-0.066, -0.087, 0.086], [-0.061, -0.085, 0.078], 0.056, sleeve);
  function pad(x, y, z, w, h, d, tilt) {
    const m = new T.Mesh(new T.SphereGeometry(1, 14, 10), glove);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.rotation.z = tilt;
    support.add(m);
  }
  pad(-0.032, -0.067, 0.018, 0.036, 0.058, 0.052, 0.3);
  for (let i = 0; i < 4; i++) {
    pad(-0.004, -0.031 - i * 0.022, -0.024, 0.046, 0.013, 0.018, -0.12);
    pad(0.026, -0.035 - i * 0.022, -0.006, 0.014, 0.012, 0.026, -0.15);
  }
  pad(-0.004, -0.042, 0.029, 0.045, 0.017, 0.02, 0.25);
  const arrow = new T.Group();
  rod(arrow, [0, 0, 0.385], [0, 0, -0.34], 0.004, wood);
  rod(arrow, [0, 0, -0.34], [0, 0, -0.405], 0.012, metal, 0);
  const cream = new T.MeshStandardMaterial({
      color: 0xffecc0,
      side: T.DoubleSide,
    }),
    rust = new T.MeshStandardMaterial({ color: 0xad3820, side: T.DoubleSide });
  const vane = new T.Shape();
  vane.moveTo(-0.06, 0);
  vane.lineTo(0.052, 0.021);
  vane.lineTo(0.063, 0.002);
  vane.lineTo(0.063, 0);
  vane.closePath();
  const plume = new T.ShapeGeometry(vane).rotateY(-Math.PI / 2);
  rod(arrow, [0, 0, 0.364], [0, 0, 0.385], 0.006, cream);
  for (let j = 0; j < 3; j++) {
    const feather = new T.Mesh(plume, j === 0 ? rust : cream);
    feather.position
      .set(0, 0.003, 0.304)
      .applyAxisAngle(new V(0, 0, 1), j * 2.094);
    feather.rotation.z = j * 2.094;
    arrow.add(feather);
  }
  const socket = bowSling(hero, wrap, metal);
  const quiver = makeQuiver(hero, arrow, wrap, metal);
  socket.visible = quiver.mount.visible = store.bow > 0;
  let loading = 0,
    empty = true;
  rig.add(arrow);
  arrow.name = "Nocked arrow";
  rig.traverse((m) => {
    if (m.isMesh) m.castShadow = true;
  });
  let lift = 0,
    elapsed = 1,
    lastDraw = 0,
    queued = false;
  const sight = new V(),
    forward = new V(0, 0, -1);
  // Converge the shoulder camera and physical arrow at the first visible target.
  function aimPoint() {
    camera.getWorldDirection(forward);
    let range = Math.min(45, fauna.sightDistance(camera.position, forward));
    for (
      let d = camera.position.distanceTo(hero.root.position) * 0.78;
      d < range;
      d += 0.23
    ) {
      sight.copy(camera.position).addScaledVector(forward, d);
      if (
        sight.y < world.sample(sight.x, sight.z).h ||
        world.blocked(sight.x, sight.y, sight.z, 0.012, 0.02)
      ) {
        range = d;
        break;
      }
    }
    return sight.copy(camera.position).addScaledVector(forward, range);
  }
  let drawing = false,
    charge = 0;
  const reticle = document.getElementById("reticle");
  function toggle(allow) {
    if (allow && (!store.bow||ui.alpineGear)) return;
    if (!allow && !ui.aim) return;
    ui.aim = allow && !ui.aim;
    // A second toggle reverses the same animation instead of teleporting
    // the held arrow back into the quiver. Only start fresh from the sling.
    if (ui.aim && lift === 0) {
      loading = 0;
      elapsed = 1;
      lastDraw = charge = 0;
    }
    empty = !store.arrows;
    drawing = false;
    queued = false;
    reticle.hidden = !ui.aim;
  }
  const bowLooking = () => !!(ui.aim && (ui.bowFreeLook || ui.freeLookRequested?.()));
  function start() {
    if (!ui.aim || ui.paused || ui.photo || ui.cinematic || bowLooking() || drawing || queued) return;
    if (!store.arrows) return say("C   Craft 6 arrows · 2 wood");
    drawing = true;
  }
  function release() {
    if (!drawing) return;
    drawing = false;
    if (ui.paused || ui.photo || ui.cinematic || !ui.aim || bowLooking()) return;
    queued = true;
  }
  function fire() {
    queued = false;
    const mesh = arrow.clone();
    mesh.name = "Flying arrow";
    mesh.visible = true;
    const tip = arrow.localToWorld(new V(0, 0, -0.405));
    const dir = aimPoint().clone().sub(tip);
    if (dir.dot(forward) < 0.4) dir.copy(forward);
    dir.normalize();
    mesh.position.copy(tip).addScaledVector(dir, -0.405);
    mesh.quaternion.setFromUnitVectors(new V(0, 0, -1), dir);
    world.scene.add(mesh);
    arrow.visible = false;
    elapsed = 0;
    loading = -0.165;
    lastDraw = charge;
    arrows.push({
      mesh,
      tip,
      v: dir.multiplyScalar((16 + store.bow * 12) * (0.47 + 0.53 * charge)),
      life: 6,
      damage: charge >= [0, 0.96, 0.68, 0.54][store.bow] ? 2 : 1,
    });
    store.arrows--;
    charge = 0;
    save();
  }
  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0 && ui.aim) {
      e.preventDefault();
      start();
    }
  });
  addEventListener("mouseup", (e) => {
    if (e.button === 0) release();
  });
  addEventListener("blur", () => toggle(false));
  canvas.addEventListener("pointercancel", () => toggle(false));
  function flex(bend, raised) {
      // Flex increases from the rigid riser to the tips. The string follows both tips.
      for (const limb of limbs)
        if (limb.userData.bend !== bend) {
          limb.userData.bend = bend;
          for (const section of limb.children) {
            const a = section.geometry.attributes.position,
              base = section.userData.rest;
            for (let i = 0; i < a.count; i++) {
              const y = base[i * 3 + 1],
                f = T.MathUtils.clamp((Math.abs(y) - 0.14) / 0.61, 0, 1);
              a.setY(i, y - Math.sign(y) * 0.057 * f * f * f * bend);
              a.setZ(i, base[i * 3 + 2] + 0.117 * f * f * bend);
            }
            a.needsUpdate = true;
            section.geometry.computeVertexNormals();
          }
        }
      const pos = string.geometry.attributes.position;
      const depth = 0.213 + 0.407 * bend;
      pos.setXYZ(0, 0, 0.75 - 0.057 * bend, 0.199 + 0.117 * bend);
      pos.setXYZ(1, 0.025 * raised, 0, depth);
      pos.setXYZ(2, 0, -(0.75 - 0.057 * bend), 0.199 + 0.117 * bend);
      pos.needsUpdate = true;
    return depth;
  }
  function update(dt, carry) {
    elapsed += dt;
    if(ui.alpineGear){ui.aim=false;drawing=queued=false;lift=loading=charge=0;ui.equip=0;ui.equipping=ui.nocking=false;reticle.hidden=true;socket.visible=quiver.mount.visible=rig.visible=false;return;}
    const looking = bowLooking();
    if (looking) {
      drawing = queued = false;
      charge = Math.max(0, charge - dt * 5.8);
    }
    reticle.hidden = !ui.aim || looking;
    if (ui.aim && store.arrows && empty) loading = 0;
    empty = !store.arrows;
    if (!carry && !ui.aim) {
      // Swimming, boarding and other incompatible full-body actions still
      // clear the pose immediately so the normal animation can take over.
      lift = loading = charge = 0;
    }
    if (!ui.aim) charge = Math.max(0, charge - dt * 5.8);
    const previous = lift;
    const returningArrow = !ui.aim && carry && !empty && loading > 0;
    if (returningArrow) {
      // Keep the bow raised while the free hand returns the arrow.
      // Ease out of a charged pose first, then run the hand path backwards.
      if (charge === 0) loading = Math.max(0, loading - dt * 1.2);
    } else {
      lift = T.MathUtils.clamp(
        lift + ((ui.aim ? 1 : -1) * dt) / equipSeconds,
        0, 1,
      );
    }
    ui.equip = lift;
    ui.equipping = ui.aim && lift < startNock;
    if (ui.aim && !empty && lift >= startNock)
      loading = Math.min(
        ready,
        loading +
          Math.max(0, dt - Math.max(0, startNock - previous) * equipSeconds),
      );
    const time = lift > 0 && !empty ? loading : -1;
    const taken = time >= pickup;
    quiver.show(store.arrows - Number(taken), taken, time);
    ui.nocking = ui.aim && !empty && time < ready;

    const raised = T.MathUtils.smoothstep(lift, 0.55, 1);
    const first = ui.first || !hero.root.visible;
    socket.visible = quiver.mount.visible = store.bow > 0;
    rig.visible = store.bow > 0 && (!first || lift > 0);
    quiver.grip(T.MathUtils.smoothstep(lift, gripAt - 0.095, gripAt + 0.01));
    if (rig.visible && !ui.chore?.rack?.active) {
      const parent = first ? camera : lift === 0 ? socket : world.scene;
      if (rig.parent !== parent) parent.add(rig);
      support.visible = first;
      let path;
      if (drawing && time >= ready)
        charge = Math.min(1, charge + dt * (1.12 + 0.2 * store.bow));
      const draw = T.MathUtils.smoothstep(charge, 0, 1);
      wood.color.set([0, 0xd28a50, 0xa85631, 0x59646a][store.bow]);
      if (!lift) {
        rig.position.setScalar(0);
        rig.quaternion.identity();
      } else if (first) {
        rig.position.set(
          -0.09 - 0.46 * (1 - raised),
          -0.056 - 0.56 * (1 - raised),
          -0.62 - 0.09 * draw,
        );
        rig.rotation.set(0, 0, 0.14 + 0.72 * (1 - raised));
      } else {
        const target = looking
          ? hero.boneByName.head.getWorldPosition(new V()).addScaledVector(forward.set(0, 0, -1).applyEuler(new T.Euler(-(ui.aimPitch || 0), ui.aimYaw || 0, 0, "YXZ")), 30)
          : ui.aim
          ? aimPoint()
          : camera
              .getWorldDirection(forward)
              .multiplyScalar(30)
              .add(camera.position);
        const axis = target
          .clone()
          .sub(hero.boneByName.head.getWorldPosition(new V()));
        if (looking) forward.normalize();
        if (axis.dot(forward) < 1) axis.copy(forward);
        path = pose(
          rig,
          camera,
          raised,
          draw,
          elapsed,
          lastDraw,
          axis.normalize(),
          quiver,
          time,
          socket,
          lift,
        );
      }
      const spring =
        elapsed < 0.225
          ? lastDraw * Math.exp(-elapsed * 22) * Math.cos(elapsed * 65)
          : 0;
      const bend = draw + spring;
      const depth=flex(bend,raised);
      arrow.visible = taken && (!first || time > 0.79);
      arrow.rotation.set(0, 0, 0);
      arrow.position.set(0.025, 0, depth);
      if (taken && time < ready) {
        if (!first && path) {
          const hand = hero.boneByName.hand_r.localToWorld(
            new V(-0.091, -0.024, 0),
          );
          arrow.position.copy(
            rig.worldToLocal(hand.lerp(path.hold, path.settle)),
          );
          arrow.quaternion.copy(rig.quaternion).invert().multiply(path.rot);
        } else if (first) {
          const blend = 1 - T.MathUtils.smoothstep(time, 0.79, ready);
          arrow.position.add(new V(0.31, -0.31, 0.08).multiplyScalar(blend));
          arrow.rotation.x = -0.5 * blend;
        }
      }
      arrow.position.add(new V(0, 0, -0.385).applyQuaternion(arrow.quaternion));
      reticle.style.setProperty("--draw", charge * 360 + "deg");
      if (ui.aim && !looking && queued && time >= ready && (first || lift >= 0.98)) fire();
    }
    for (let j = arrows.length - 1; j >= 0; j--) {
      const a = arrows[j],
        p = a.tip;
      a.life -= dt;
      if (!a.stuck) {
        const steps = Math.max(1, Math.ceil((dt * a.v.length()) / 0.09));
        for (let k = 0; k < steps; k++) {
          a.v.y -= (9.81 * dt) / steps;
          const previous = p.clone();
          p.addScaledVector(a.v, dt / steps);
          a.mesh.quaternion.setFromUnitVectors(
            new V(0, 0, -1),
            a.v.clone().normalize(),
          );
          a.mesh.position
            .copy(p)
            .addScaledVector(a.v.clone().normalize(), -0.405);
          const hit = fauna.hit(
            previous,
            a.v.clone().normalize(),
            previous.distanceTo(p),
            a.damage,
            a.mesh,
          );
          if (hit) {
            say(
              hit.fatal
                ? hit.species + " down · Approach to recover arrows and harvest"
                : ["Gray wolf", "Brown bear"].includes(hit.species)
                  ? "Hit · " + hit.species + " alerted"
                  : "Hit · animal fleeing",
            );
            a.embedded = true;
            a.life = 0;
            break;
          }
          if (
            p.y <= Math.max(0, world.sample(p.x, p.z).h) ||
            world.blocked(p.x, p.y, p.z, 0.02, 0.02)
          ) {
            a.stuck = true;
            a.life = 2;
            a.mesh.position.addScaledVector(a.v.clone().normalize(), 0.07);
            break;
          }
        }
      }
      if (a.life <= 0) {
        if (!a.embedded) world.scene.remove(a.mesh);
        arrows.splice(j, 1);
      }
    }
  }
  return { toggle, update, quiver, rig, arrow, string, wood, socket, flex };
}
