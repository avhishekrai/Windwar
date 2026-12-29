import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const V = T.Vector3,
  Q = T.Quaternion;
const X = new V(1, 0, 0),
  Y = new V(0, 1, 0),
  Z = new V(0, 0, 1);
const ease = T.MathUtils.smoothstep;
export const pickup = 0.405,
  ready = 1.12;

// The original hand has a single bone. Bend the glove and exposed fingertips
// together in bind space so the grip follows the wrist at every arm angle.
function gripMorph(hero, side) {
  const hand = hero.boneByName["hand_" + side],
    sign = side === "r" ? 1 : -1;
  const channel = side === "r" ? 0 : 1;
  const parts = ["Body3", "Gloves"].map((name) =>
    hero.root.getObjectByName(name),
  );
  for (const mesh of parts) {
    const g = mesh.geometry,
      handIndex = mesh.skeleton.bones.indexOf(hand);
    const toHand = mesh.skeleton.boneInverses[handIndex]
      .clone()
      .multiply(mesh.bindMatrix);
    const fromHand = toHand.clone().invert(),
      p = new V();
    const curled = g.attributes.position.clone();
    for (let i = 0; i < curled.count; i++) {
      p.fromBufferAttribute(curled, i).applyMatrix4(toHand);
      p.multiplyScalar(sign);
      const d = -p.x - 0.09;
      if (d <= 0 || d > 0.105 || Math.abs(p.y) > 0.082 || Math.abs(p.z) > 0.082)
        continue;
      if (p.z > 0.045 && p.y < -0.032) {
        p.z -= 0.016 * ease(d, 0, 0.028);
      } else {
        const angle = d * 29,
          r = 0.034 + p.y + d * 0.38;
        p.x = -0.09 - r * Math.sin(angle);
        p.y = -0.034 + r * Math.cos(angle);
      }
      p.multiplyScalar(sign).applyMatrix4(fromHand);
      curled.setXYZ(i, p.x, p.y, p.z);
    }
    const bent = new T.BufferGeometry();
    bent.setAttribute("position", curled);
    bent.setIndex(g.index);
    bent.computeVertexNormals();
    (g.morphAttributes.position ??= [])[channel] = curled;
    (g.morphAttributes.normal ??= [])[channel] = bent.attributes.normal;
    mesh.updateMorphTargets();
  }
  return (amount) => {
    hero.setVisualGrip?.(side,amount);
    for (const mesh of parts) mesh.morphTargetInfluences[channel] = amount;
  };
}

// A tapered leather tube with a short closed boot and an outward-facing draw slot.
export function makeQuiver(hero, arrow, wrap, metal) {
  const curl = gripMorph(hero, "r"),
    grip = gripMorph(hero, "l");
  const mount = new T.Group();
  mount.name = "Back quiver";
  hero.boneByName.spine_05.add(mount);
  mount.position.set(-0.407, 0.27, 0.191);
  const axis = new V(0.934, -0.196, 0.3).normalize();
  const across = axis
    .clone()
    .cross(new V(0, 0.14, 1))
    .normalize();
  mount.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(across, axis, across.clone().cross(axis)),
  );
  const dark = new T.MeshStandardMaterial({
    color: 0x321e16,
    roughness: 0.83,
    side: T.DoubleSide,
  });
  const leather = wrap.clone();
  leather.side = T.DoubleSide;
  leather.color.setHex(0xa95228);
  const sets = new Map();
  function add(g, m) {
    if (!sets.has(m)) sets.set(m, []);
    sets.get(m).push(g);
  }
  function ring(y, r, h, m, closed = false) {
    add(
      new T.CylinderGeometry(
        r,
        r,
        h,
        32,
        1,
        !closed,
        closed ? 0 : 0.245,
        closed ? Math.PI * 2 : Math.PI * 2 - 0.49,
      ).translate(0, y, 0),
      m,
    );
  }
  ring(0.046, 0.072, 0.092, dark, true);
  ring(0.015, 0.074, 0.017, metal, true);
  ring(0.082, 0.074, 0.022, metal, true);
  add(
    new T.CylinderGeometry(
      0.093,
      0.071,
      0.422,
      32,
      1,
      true,
      0.245,
      Math.PI * 2 - 0.49,
    ).translate(0, 0.3, 0),
    leather,
  );
  ring(0.505, 0.096, 0.045, dark);
  ring(0.52, 0.097, 0.009, metal);
  ring(0.479, 0.094, 0.008, metal);
  for (const h of [0.149, 0.397]) {
    const r = 0.071 + 0.052 * (h - 0.09);
    ring(h, r + 0.003, 0.041, dark);
    ring(h + 0.015, r + 0.004, 0.004, metal);
    add(
      new T.BoxGeometry(0.146, 0.04, 0.14).translate(-0.022, h, -0.079),
      dark,
    );
    for (let i = 0; i < 6; i++) {
      const t = 0.54 + i * 0.98;
      add(
        new T.SphereGeometry(0.008, 8, 6).translate(
          Math.sin(t) * (r + 0.004),
          h,
          Math.cos(t) * (r + 0.004),
        ),
        metal,
      );
    }
  }
  for (const m of [-1, 1]) {
    const strip = new T.CylinderGeometry(0.005, 0.004, 0.426, 8);
    strip
      .rotateZ(-m * 0.013)
      .rotateX(0.051)
      .translate(m * 0.02, 0.3, 0.079);
    add(strip, dark);
  }
  for (const [mat, parts] of sets) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mount.add(mesh);
    parts.forEach((g) => g.dispose());
  }
  const slots = [];
  // Keep the leading arrow at the outer edge and fan the other nocks behind it.
  for (let i = 0; i < 12; i++) {
    const t = i * 2.39996,
      r = i === 0 ? 0.066 : 0.065 * Math.sqrt(i / 11);
    const bottom = new V(r * Math.sin(t) * 0.58, 0.064, r * Math.cos(t) * 0.59);
    const dir = new V(
      r * Math.sin(t) * 1.21,
      1,
      r * Math.cos(t) * 1.25,
    ).normalize();
    const q = new Q()
      .setFromUnitVectors(Z, dir)
      .multiply(new Q().setFromAxisAngle(Z, i * 0.89));
    slots.push(
      new T.Matrix4().compose(
        bottom.addScaledVector(dir, 0.405),
        q,
        new V(1, 1, 1),
      ),
    );
  }
  const batches = arrow.children.map((part) => {
    part.updateMatrix();
    const mesh = new T.InstancedMesh(part.geometry, part.material, 12);
    mesh.name = "Stored shafts";
    mesh.castShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mount.add(mesh);
    for (let i = 0; i < 12; i++)
      mesh.setMatrixAt(i, slots[i].clone().multiply(part.matrix));
    return mesh;
  });
  const source = new T.Object3D();
  slots[0].decompose(source.position, source.quaternion, source.scale);
  mount.add(source);
  return {
    mount,
    source,
    grip,
    curl,
    slot(count) {
      const matrix = mount.matrixWorld;
      mount.updateWorldMatrix(true, false);
      const pos = new V(),
        rot = new Q();
      matrix
        .clone()
        .multiply(slots[Math.min(count, 11)])
        .decompose(pos, rot, new V());
      return {
        pos,
        rot,
        axis: Z.clone().applyQuaternion(rot),
        out: Z.clone().applyQuaternion(mount.getWorldQuaternion(new Q())),
      };
    },
    show(count, taken, time) {
      curl(ease(time, 0.325, 0.428));
      // Slot zero is the arrow the hand actually takes; never display a
      // duplicate of it on the back while that same prop is in the hand.
      const size = Math.min(taken ? 11 : 12, Math.max(0, count));
      batches.forEach((batch, i) => {
        const slot = taken ? size : 0;
        batch.count = size;
        if (size && batch.userData.slot !== slot) {
          batch.setMatrixAt(
            0,
            slots[slot % 12].clone().multiply(arrow.children[i].matrix),
          );
          batch.instanceMatrix.needsUpdate = true;
          batch.userData.slot = slot;
        }
      });
    },
    // Positions are recomputed from the posed torso so the hand stays on the moving quiver.
    path(t, rig, shoulder, right, forward) {
      const q = source.getWorldQuaternion(new Q());
      const nock = source.localToWorld(new V(0, 0, 0.385));
      const outward = Z.clone().applyQuaternion(
        mount.getWorldQuaternion(new Q()),
      );
      const along = Z.clone().applyQuaternion(q);
      const target = rig.localToWorld(new V(0.025, 0, 0.213));
      const extract = ease(t, pickup, 0.595);
      const clear = ease(t, 0.48, 0.71),
        swing = ease(t, 0.58, 0.91),
        settle = ease(t, 0.82, ready);
      const sweep = shoulder
        .clone()
        .addScaledVector(right, 0.36)
        .addScaledVector(Y, 0.215)
        .addScaledVector(forward, 0.21);
      const hold = nock
        .clone()
        .addScaledVector(along, 0.114 * extract)
        .addScaledVector(outward, 0.107 * clear);
      hold.lerp(sweep, swing).lerp(target, settle);
      // Swing the point outside the upper arm before rotating the shaft onto the rest.
      const tipOut = right
        .clone()
        .multiplyScalar(0.81)
        .addScaledVector(Y, -0.58)
        .normalize();
      const turn = new Q()
        .setFromUnitVectors(along.clone().negate(), tipOut)
        .multiply(q);
      const rot = q
        .clone()
        .slerp(turn, ease(t, 0.54, 0.76))
        .slerp(rig.quaternion, ease(t, 0.73, 1.075));
      const approach = shoulder
        .clone()
        .addScaledVector(right, 0.265)
        .addScaledVector(Y, 0.273)
        .addScaledVector(forward, 0.07);
      const finger = hold.clone();
      if (t < pickup) finger.lerp(approach, 1 - ease(t, 0.165, pickup));
      return { finger, rot, reach: ease(t, 0, 0.14), settle, hold };
    },
  };
}
