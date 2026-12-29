import * as T from "three";
export function snowShovel(parent) {
  const shovel = new T.Group();
  const shaft = new T.Mesh(
    new T.CylinderGeometry(0.018, 0.018, 1, 10),
    new T.MeshStandardMaterial({ color: 0x26303a, metalness: 0.5 }),
  );
  const blade = new T.Mesh(
    new T.BoxGeometry(0.25, 0.29, 0.045),
    new T.MeshStandardMaterial({ color: 0xff771c, metalness: 0.42 }),
  );
  const handle = new T.Mesh(
    new T.CylinderGeometry(0.024, 0.024, 0.18, 8),
    shaft.material,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.y = 0.51;
  blade.position.y = -0.57;
  blade.rotation.x = -0.15;
  shovel.add(shaft, blade, handle);
  shovel.name = "Rescue shovel";
  shovel.visible = false;
  parent.add(shovel);
  return shovel;
}
export function digPose(e, shovel, legs, hips, back, neck, actor, solve) {
  const s = T.MathUtils.smoothstep,
    V = T.Vector3;
  const beat = e.swing,
    weight = s(e.dig, 0, 0.05) * (1 - s(e.dig, 0.94, 1));
  const push = s(beat, 0.04, 0.34) * (1 - s(beat, 0.4, 0.65)),
    lift = s(beat, 0.35, 0.67) * (1 - s(beat, 0.74, 0.99));
  const toss = s(beat, 0.51, 0.72) * (1 - s(beat, 0.74, 1));
  const local = (x, y, z) =>
    new V(x, y, z).applyQuaternion(actor.quaternion).add(actor.position);
  hips.position.y -= weight * (23 + push * 10 - lift * 6);
  back.rotation.x += weight * (0.24 + push * 0.33);
  back.rotation.y += weight * e.side*(0.55 * toss - 0.19 * push);
  neck.rotation.x += 0.16;
  const tip = local(
    e.side*(.31+.68*toss),
    0.19 + 0.43 * e.cover - 0.1 * push + 0.58 * lift,
    0.52 + 0.22 * push - 0.28 * toss,
  );
  const handle = local(e.side*.21, 1.06 - 0.14 * push + 0.26 * lift, 0.16);
  const axis = handle.sub(tip).normalize();
  shovel.visible = true;
  shovel.position.copy(tip).addScaledVector(axis, 0.68);
  shovel.quaternion
    .setFromUnitVectors(new V(0, 1, 0), axis)
    .multiply(
      new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), actor.rotation.y),
    );
  for (const [i, [thigh, knee, foot, arm, elbow, hand]] of legs.entries()) {
    const side = i ? 1 : -1;
    const ankle = local(side * 0.175, 0.115, i ? -0.18 : 0.16);
    solve(
      thigh,
      knee,
      foot,
      ankle,
      local(side * 0.4, 0, 1).sub(actor.position),
    );
    solve(
      arm,
      elbow,
      hand,
      tip.clone().addScaledVector(axis, i ? 1.08 : 0.61),
      local(side, -0.5, -0.2).sub(actor.position),
    );
  }
}
