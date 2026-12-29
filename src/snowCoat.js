import { jacketPowder } from "./powder.js";
import * as T from "three";
import { solve } from "./guideClimb.js";
const V = T.Vector3,
  point = (b) => b.getWorldPosition(new V()),
  smooth = T.MathUtils.smoothstep;
export function snowCoat(
  scene,
  root,
  arms,
  rate = 1,
  mesh,
  shoulders = arms.map((a) => a[0]),
) {
  const snow = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ color: 0xf3fbff, roughness: 1 }),
    48,
  );
  snow.name = "Powder on shoulders";
  snow.frustumCulled = false;
  snow.visible = false;
  scene.add(snow);
  const m = new T.Object3D(),
    levels = [0, 0];
  jacketPowder(mesh, shoulders, levels);
  let timer = -1,
    saved = [];
  function undo() {
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    saved = [];
  }
  function update(dt, fall, allow) {
    undo();
    snow.visible = false;
    if (!root.visible || !arms[0][0]) return;
    if (!allow) timer = -1;
    for (let i = 0; i < 2; i++)
      levels[i] = T.MathUtils.clamp(
        levels[i] + dt * (fall > 0.04 ? fall * 0.045 * rate : -0.012),
        0,
        1,
      );
    if (timer < 0 && allow && Math.max(...levels) > 0.94) timer = 0;
    if (timer >= 0) timer += dt;
    if (timer >= 2.45) timer = -1;
    if (!Math.max(...levels) && timer < 0) return;
    const q = root.getWorldQuaternion(new T.Quaternion());

    const center = arms.map(([a]) => point(a));
    const side = timer < 1.22 ? 0 : 1,
      beat = timer - 1.22 * side;
    if (timer >= 0) {
      const [a, b, c] = arms[1 - side],
        w = smooth(beat, 0, 0.32) * (1 - smooth(beat, 0.84, 1.2));
      const dir = center[side]
        .clone()
        .sub(center[1 - side])
        .normalize();
      const target = center[side]
        .clone()
        .addScaledVector(dir, -0.11 + 0.21 * smooth(beat, 0.35, 0.79));
      target.y += 0.085;
      target.add(new V(0, 0, 0.105).applyQuaternion(q));
      saved = [a, b, c].map((bone) => [bone, bone.quaternion.clone()]);
      solve(a, b, c, target, new V(0, -1, 0.63).applyQuaternion(q));
      for (const [bone, rot] of saved) bone.quaternion.slerp(rot, 1 - w);
      levels[side] = Math.min(
        levels[side],
        1 - 0.97 * smooth(beat, 0.36, 0.83),
      );
    }
    snow.count = 0;
    for (let i = 0; i < 2; i++) {
      const dir = center[i]
        .clone()
        .sub(center[1 - i])
        .normalize();
      for (let j = 0; j < 24; j++) {
        const f = (j % 6) / 5,
          k = ((j / 6) | 0) / 3;
        const shed =
          i === side && timer >= 0 && beat > 0.4 && beat < 1.1 && j % 2;
        if (!shed) continue;
        m.position.copy(center[i]).addScaledVector(dir, (f - 0.56) * 0.17);
        m.position.add(
          new V(
            0,
            0.077 + 0.019 * Math.sin(f * Math.PI) + levels[i] * 0.028,
            (k - 0.5) * 0.13,
          ).applyQuaternion(q),
        );
        let size = levels[i];
        if (shed) {
          const t = Math.max(0, beat - 0.4 - 0.16 * f);
          m.position.addScaledVector(dir, t * (0.45 + k));
          m.position.y -= 3 * t * t;
          size = 0.53 * (1 - smooth(t, 0.22, 0.52));
        }
        m.scale.set(0.014, 0.01, 0.014).multiplyScalar(Math.sqrt(size));
        m.rotation.set(0, j * 7, 0.16 * Math.sin(j));
        m.updateMatrix();
        snow.setMatrixAt(snow.count++, m.matrix);
      }
    }
    snow.visible = snow.count > 0;
    snow.instanceMatrix.needsUpdate = true;
  }
  return {
    undo,
    update,
    get brushing() {
      return timer >= 0;
    },
    get depth() {
      return Math.max(...levels);
    },
  };
}
