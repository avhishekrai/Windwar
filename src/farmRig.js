import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBuffer } from "./modelBuffer.js";
const { smoothstep: s, damp } = T.MathUtils;
export async function loadFarm() {
  const groups = await Promise.all(
    ["/farm-cow.glb", "/farm-goat.glb", "/farm-chickens.glb"].map(
      async (url) => {
        const gltf = await new GLTFLoader().parseAsync(
          await modelBuffer(await fetch(url)),
          "",
        );
        return gltf.scene.children;
      },
    ),
  );
  return groups.flat().map((m, i) => {
    const geo = m.geometry.clone();
    if (!i) geo.rotateX(-Math.PI / 2);
    else if (i > 1) geo.rotateY(Math.PI);
    geo.computeBoundingBox();
    const box = geo.boundingBox,
      c = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3());
    geo.translate(-c.x, -box.min.y, -c.z);
    const k = 1 / size.y;
    geo.scale(k, k, k);
    geo.computeVertexNormals();
    m.material.map.anisotropy = 4;
    return { geo, mat: m.material, length: size.z * k };
  });
}
// Bone pivots in fractions of standing height and nose-to-tail length.
export function farmRig(bank, type, height) {
  const { geo, mat, length: L } = bank[type],
    cow = type === 0,
    bird = type >= 2;
  const g = geo.clone(),
    mesh = new T.SkinnedMesh(g, mat),
    bones = [];
  const make = (name, y, z, parent, x = 0) => {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z * L);
    b.userData.p = b.position.clone();
    b.userData.id = bones.length;
    if (parent) b.position.sub(parent.userData.p);
    (parent || mesh).add(b);
    bones.push(b);
    return b;
  };
  const torso = make("body", 0, 0),
    neck = make(
      "neck",
      bird ? 0.58 : cow ? 0.73 : 0.62,
      bird ? 0.07 : cow ? 0.17 : 0.14,
      torso,
    ),
    head = make(
      "head",
      bird ? 0.82 : cow ? 0.78 : 0.82,
      bird ? 0.29 : cow ? 0.34 : 0.32,
      neck,
    ),
    tail = make(
      "tail",
      bird ? 0.63 : cow ? 0.89 : 0.72,
      bird ? -0.19 : cow ? -0.29 : -0.29,
      torso,
    );
  const legs = [];
  for (const side of [-1, 1])
    for (const front of bird ? [true] : [true, false]) {
      const z = bird
        ? -0.03
        : front
          ? cow
            ? 0.14
            : 0.18
          : cow
            ? -0.32
            : -0.36;
      const hip = make(
        "hip" + legs.length,
        bird ? 0.32 : cow ? 0.43 : 0.45,
        z,
        torso,
        side * (bird ? 0.073 : 0.104),
      );
      const knee = make(
        "knee" + legs.length,
        bird ? 0.14 : 0.22,
        z,
        hip,
        hip.position.x,
      );
      legs.push({ hip, knee, side, front });
    }
  const a = g.attributes.position,
    ids = [],
    weights = [];
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i) / L + 0.5;
    let n = bird
      ? s(z, 0.53, 0.81) * s(y, 0.5, 0.69)
      : cow
        ? s(z, 0.65, 0.79) * s(y, 0.43, 0.59)
        : s(z, 0.61, 0.81) * s(y, 0.38, 0.61);
    const h = s(z, bird ? 0.76 : 0.8, bird ? 0.87 : 0.91);
    let t = bird
      ? (1 - s(z, 0.19, 0.37)) * s(y, 0.5, 0.68)
      : cow
        ? (1 - s(z, 0.103, 0.16)) * s(y, 0.37, 0.53)
        : (1 - s(z, 0.14, 0.25)) * s(y, 0.49, 0.69);
    const f = bird || z > 0.51,
      leg = legs.find((b) => b.side === (x >= 0 ? 1 : -1) && b.front === f);
    const w =
      (1 - s(y, bird ? 0.22 : 0.245, bird ? 0.39 : 0.51)) *
      (bird ? 1 : Math.max(s(z, 0.54, 0.61), 1 - s(z, 0.32, 0.43))) *
      (1 - t);
    const k = 1 - s(y, bird ? 0.1 : 0.16, bird ? 0.18 : 0.29);
    const factors = [
      [torso, Math.max(0, 1 - w - n - t)],
      [neck, n * (1 - h)],
      [head, n * h],
      [tail, t],
      [leg.hip, w * (1 - k)],
      [leg.knee, w * k],
    ].sort((a, b) => b[1] - a[1]);
    for (const [bone, weight] of factors.slice(0, 4)) {
      ids.push(bone.userData.id);
      weights.push(weight);
    }
  }
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  mesh.bind(new T.Skeleton(bones));
  mesh.normalizeSkinWeights();
  mesh.scale.setScalar(height);
  mesh.frustumCulled = true;
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 1.65);
  mesh.castShadow = mesh.receiveShadow = true;
  let phase = 0,
    lower = 0,
    pace = 0,
    settled = 0;
  return {
    mesh,
    pose(dt, time, speed, action, sleeping = false) {
      settled = T.MathUtils.clamp(
        settled + (sleeping ? dt : -dt) / (bird ? 0.98 : 1.87),
        0,
        1,
      );
      const fold = T.MathUtils.smoothstep(settled, 0, 0.79),
        tuck = T.MathUtils.smoothstep(settled, 0.42, 1);
      mesh.userData.settled = settled;
      const walk = Math.min(1, speed / (bird ? 0.52 : cow ? 0.8 : 0.72));
      pace = damp(pace, walk, 10, dt);
      phase +=
        (dt * speed * 6.28) / (height * (bird ? 1.25 : cow ? 1.02 : 1.35));
      const eating = ["graze", "feed", "drink"].includes(action),
        rest = action === "rest";
      const peck = Math.pow(0.5 + 0.5 * Math.cos(time * 10), 1.7);
      const dip = eating
        ? bird
          ? action === "drink"
            ? 0.39 + 0.52 * Math.sin(time * 3)
            : 0.61 + 0.54 * peck
          : (action === "graze" ? 1 : cow ? 0.64 : 0.57) -
            0.044 * Math.cos(time * 3)
        : rest
          ? 0.38
          : 0;
      lower = damp(lower, dip, bird ? 17 : 4, dt);
      neck.rotation.x =
        lower * (bird ? 1.34 : cow ? 1.12 : 1.7) +
        0.046 * Math.cos(time * 1.4) +
        pace * (bird ? 0.18 : 0.055) * Math.cos(phase * 2);
      neck.rotation.y =
        (1 - lower) *
        (0.14 * Math.sin(time * 0.79) + 0.05 * Math.sin(time * 2.14));
      head.rotation.x =
        lower * (bird ? 0.38 : cow ? 0.045 : 0.2) +
        0.042 * Math.sin(time * (eating ? 6 : 1.6));
      neck.rotation.y += (bird ? 1.66 : 0.55) * tuck;
      neck.rotation.x += (bird ? 0.35 : 0.12) * tuck;
      head.rotation.x += 0.24 * tuck;
      tail.rotation.y =
        (bird ? 0.12 : 0.57) *
        Math.sin(time * (cow ? 3 : 6)) *
        (0.22 + 0.78 * Math.max(0, Math.cos(time * 1.21)));
      tail.rotation.x = 0.08 * Math.sin(time * 3.7);
      tail.rotation.y *= 1 - tuck * 0.98;
      torso.position.y =
        -(bird ? 0.112 : cow ? 0.282 : 0.287) * fold +
        0.004 * Math.sin(time * 2.3) +
        pace * 0.015 * Math.abs(Math.cos(phase * 2));
      for (const { hip, knee, side, front } of legs) {
        const r = phase + (side > 0 ? Math.PI : 0) + (front ? 0 : 1.57);
        const bend = Math.max(0, Math.cos(r)) * pace * (bird ? 0.79 : 0.53);
        knee.rotation.x = bend * (front ? 1 : -1);
        hip.rotation.x =
          -Math.sin(r) * pace * (bird ? 0.66 : 0.39) - knee.rotation.x * 0.47;
        // Fold the forelegs back and the hocks forward as the chest lowers.
        const sign = front ? 1 : -1;
        hip.rotation.x -= sign * fold * (bird ? 1.16 : 1.45);
        knee.rotation.x += sign * fold * (bird ? 2.42 : 2.94);
        hip.rotation.z = side * fold * 0.17;
      }
    },
  };
}
