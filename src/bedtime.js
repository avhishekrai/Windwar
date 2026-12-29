import * as T from "three";
import { solveOarGrip } from "./rowingGrip.js";
const V = T.Vector3,
  Q = T.Quaternion,
  { smoothstep: ease, lerp } = T.MathUtils;
const at = (b) => b.getWorldPosition(new V());
const bell = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
export const sleepDuration = 6.35;
export function recline(t) {
  return ease(t, 3.52, 5.87);
}
const sides = ["r", "l"];
let weave;
function woven() {
  if (weave) return weave;
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      y = Math.floor(i / size),
      stitch = (x % 3 === 0 ? 16 : 0) + (y % 3 === 1 ? 10 : 0);
    const v = 213 + stitch + Math.sin(x * 42 + y * 3.8) * 16;
    data.set([v, v, v, 255], i * 4);
  }
  weave = new T.DataTexture(data, size, size);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(3, 4);
  weave.minFilter = T.LinearMipmapLinearFilter;
  weave.magFilter = T.LinearFilter;
  weave.generateMipmaps = true;
  weave.needsUpdate = true;
  return weave;
}
// Fold the same strip of woven cloth into three layers. Its bottom edge stays at the footboard.
export function makeQuilt(room, x, y, z, wide = false, green = false) {
  const nx = 32,
    nz = 54,
    g = new T.PlaneGeometry(1, 1, nx, nz);
  const p = g.attributes.position,
    colors = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const edge = Math.min(j, nz - j);
      const diamond = Math.abs((i % 6) - 3) + Math.abs(edge - 4);
      const c =
        edge === 1 || edge === 7 || i === 1 || i === nx - 1
          ? 0xeab465
          : diamond <= 1
            ? 0xf3dab2
            : edge > 1 && edge < 7
              ? 0x42262a
              : green
                ? 0x27645d
                : 0xa33833;
      colors.push(...new T.Color(c).toArray());
    }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map: woven(),
      vertexColors: true,
      roughness: 0.99,
      side: T.DoubleSide,
    }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = "Woven sleeping quilt";
  mesh.position.set(x, y, z);
  room.add(mesh);
  const half = wide ? 0.566 : 0.499;
  let last = -1;
  // Sample the actual sleeping pose once, then relax the cloth over clothing
  // and limbs. This keeps the woven surface clear of both skirts and trousers.
  let surface = null;
  function fit(actor) {
    actor.updateWorldMatrix(true, true);
    mesh.updateWorldMatrix(true, false);
    const inverse = mesh.matrixWorld.clone().invert(),
      v = new V(),
      row = nx + 1;
    surface = new Float32Array(row * (nz + 1));
    actor.traverseVisible((part) => {
      if (!part.isSkinnedMesh) return;
      const toBed = new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld);
      const count = part.geometry.attributes.position.count;
      for (let n = 0; n < count; n += Math.max(1, Math.floor(count / 5000))) {
        part.getVertexPosition(n, v).applyMatrix4(toBed);
        if (
          v.z < -0.46 ||
          v.z > 1.01 ||
          v.y < 0.04 ||
          v.y > 0.64 ||
          Math.abs(v.x) > half - 0.022
        )
          continue;
        const i = Math.round(((1 + v.x / (half + 0.09)) * nx) / 2),
          j = Math.round(((0.99 - v.z) * nz) / 1.45);
        const id = j * row + i;
        surface[id] = Math.max(surface[id], v.y + 0.087);
      }
    });
    for (let pass = 0; pass < 10; pass++) {
      const before = surface.slice();
      for (let j = 0; j <= nz; j++)
        for (let i = 1; i < nx; i++) {
          const n = j * row + i;
          surface[n] = Math.max(
            before[n],
            Math.max(
              before[n - 1],
              before[n + 1],
              before[n - row] || 0,
              before[n + row] || 0,
            ) - 0.034,
          );
        }
    }
    for (let pass = 0; pass < 4; pass++) {
      const before = surface.slice();
      for (let j = 0; j <= nz; j++)
        for (let i = 1; i < nx; i++) {
          const n = j * row + i;
          surface[n] =
            (before[n] * 2 +
              before[n - 1] +
              before[n + 1] +
              (before[n - row] ?? before[n]) +
              (before[n + row] ?? before[n])) /
            6;
        }
    }
  }
  function shape(t, clock = 0, actor) {
    if (!t) surface = null;
    if (actor && !surface && t >= sleepDuration && last === 1) fit(actor);
    const cover = ease(t, 3.72, 5.92),
      loft = Math.sin(cover * Math.PI);
    if (!cover && last === 0) return;
    last = cover;
    mesh.userData.cover = cover;
    for (let j = 0; j <= nz; j++) {
      const u = j / nz,
        layer = u * 3,
        crease = layer < 1 ? layer : layer < 2 ? 2 - layer : layer - 2;
      const foldZ = 0.95 - 0.49 * crease;
      const progress = ease(cover, 0, 0.94);
      const z = lerp(foldZ, 0.99 - u * 1.45, progress);
      for (let i = 0; i <= nx; i++) {
        const a = (i / nx) * 2 - 1,
          edge = Math.abs(a);
        const ribs =
          0.013 * Math.sin(a * 17 + u * 4) + 0.009 * Math.sin(a * 36 - u * 8);
        const drape = ease(edge, 0.47, 1);
        const rise =
          0.289 +
          0.078 * Math.sin(u * Math.PI) +
          (wide ? 0.084 : 0) * bell(u, 0.02, 0.11, 0.4, 0.65) -
          0.085 * ease(u, 0.83, 1) +
          0.066 * ease(u, 0.55, 0.9) +
          0.044 * Math.cos(u * 13) +
          0.01 * Math.sin(clock * 1.8) * u;
        const folded = 0.025 + 0.088 * u + 0.009 * Math.cos(a * 15 + u);
        const height =
          lerp(
            folded,
            0.034 + rise * (1 - drape) + ribs - 0.145 * ease(edge, 0.86, 1),
            cover,
          ) +
          loft * (0.21 + 0.27 * u) * (0.93 + 0.07 * Math.cos(a * 9)) +
          0.043 * Math.sin(3 * Math.PI * u) * loft;
        const width = half + 0.09 * cover - 0.084 * ease(edge, 0.84, 1) * cover;
        p.setXYZ(
          j * (nx + 1) + i,
          a * width,
          Math.max(
            height,
            (surface?.[j * (nx + 1) + i] || 0) * ease(cover, 0.62, 1) +
              ribs * 0.46 +
              0.005 * Math.sin(clock * 1.8) * u,
          ),
          z + 0.027 * Math.sin(a * 5) * cover - 0.07 * edge * loft,
        );
      }
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  }
  shape(0);
  return {
    mesh,
    shape,
    // Constrain the upper hem at each palm when the target is beyond arm reach.
    pin(k, hand, weight) {
      const col = k > 0 ? 26 : 6,
        row = nx + 1;
      const delta = mesh
        .worldToLocal(hand)
        .sub(new V().fromBufferAttribute(p, nz * row + col))
        .clampLength(0, 0.29);
      for (let j = nz - 16; j <= nz; j++)
        for (let i = Math.max(0, col - 10); i <= Math.min(nx, col + 10); i++) {
          const n = j * row + i;
          const w =
            weight *
            ease(j, nz - 16, nz) *
            (1 - ease(Math.abs(i - col), 0, 10));
          p.setXYZ(
            n,
            p.getX(n) + delta.x * w,
            p.getY(n) + delta.y * w,
            p.getZ(n) + delta.z * w,
          );
        }
      p.needsUpdate = true;
    },
    corner: (k) =>
      mesh.localToWorld(
        new V().fromBufferAttribute(p, nz * (nx + 1) + (k > 0 ? 26 : 6)),
      ),
  };
}

// Keep the original skin and morph attributes. Only the index buffers change at shoe release.
function footwear(mesh, player) {
  const src = mesh.geometry,
    idx = src.index,
    attr = src.attributes;
  const sets = src.groups.length
    ? src.groups
    : [{ start: 0, count: idx.count, materialIndex: 0 }];
  const bare = [new T.BufferGeometry(), new T.BufferGeometry()],
    out = [[], []],
    feet = [[], []];
  for (const g of bare) {
    g.attributes = src.attributes;
    g.morphAttributes = src.morphAttributes;
    g.morphTargetsRelative = src.morphTargetsRelative;
    g.boundingSphere = src.boundingSphere;
    g.boundingBox = src.boundingBox;
  }
  let mat = mesh.material;
  for (const group of sets) {
    const offsets = out.map((a) => a.length);
    for (let i = group.start; i < group.start + group.count; i += 3) {
      const a = idx.getX(i),
        b = idx.getX(i + 1),
        c = idx.getX(i + 2),
        v = attr.position;
      const y = (v.getY(a) + v.getY(b) + v.getY(c)) / 3,
        z = (v.getZ(a) + v.getZ(b) + v.getZ(c)) / 3;
      const shoe = !player || y < 0.082 + ease(z, 0.023, 0.09) * 0.024;
      const side = v.getX(a) < 0 ? 0 : 1;
      if (shoe) {
        feet[side].push(a, b, c);
        if (player) mat = mesh.material[group.materialIndex];
      }
      if (!shoe || side === 1) out[0].push(a, b, c);
      if (!shoe) out[1].push(a, b, c);
    }
    for (let j = 0; j < 2; j++)
      if (out[j].length > offsets[j])
        bare[j].addGroup(
          offsets[j],
          out[j].length - offsets[j],
          group.materialIndex,
        );
  }
  bare.forEach((g, i) => g.setIndex(out[i]));
  const shoes = feet.map((list) => {
    const g = new T.BufferGeometry();
    for (const key of ["position", "normal", "uv"]) {
      const a = attr[key];
      if (!a) continue;
      const values = new Float32Array(list.length * a.itemSize);
      for (let i = 0; i < list.length; i++)
        for (let k = 0; k < a.itemSize; k++)
          values[i * a.itemSize + k] = a.array[list[i] * a.itemSize + k];
      g.setAttribute(key, new T.BufferAttribute(values, a.itemSize));
    }
    g.computeBoundingBox();
    const center = g.boundingBox.getCenter(new V());
    g.translate(-center.x, -g.boundingBox.min.y, -center.z);
    return new T.Mesh(g, mat);
  });
  function release(n) {
    mesh.geometry = n ? bare[n - 1] : src;
    if (!player) mesh.visible = n < 2;
  }
  return { shoes, release };
}

const sockMat = new T.MeshStandardMaterial({ color: 0x574841, roughness: 1 });
const sphere = new T.SphereGeometry(1, 14, 10);
function twist(bone, axis, angle) {
  const parent = bone.parent.getWorldQuaternion(new Q());
  bone.quaternion.premultiply(
    parent
      .clone()
      .invert()
      .multiply(new Q().setFromAxisAngle(axis, angle))
      .multiply(parent),
  );
}
function reach(b, root, side, goal, weight) {
  if (!weight) return;
  const arm = ["upperarm_", "lowerarm_", "hand_"].map((n) => b[n + side]),
    before = arm.map((s) => s.quaternion.clone());
  const hand = solveOarGrip(b, side, goal, new V(1, 0, 0), root);
  arm.forEach((s, i) => s.quaternion.slerp(before[i], 1 - weight));
  return hand;
}
export function bedRoutine(root, b, mesh, player = false, grip = () => {}) {
  let kit, quilt;
  const items = new T.Group();
  items.name = "Bedside shoes and socks";
  root.add(items);
  const socks = sides.map(() => [
    new T.Mesh(sphere, sockMat),
    new T.Mesh(sphere, sockMat),
  ]);
  for (const pair of socks) items.add(...pair);
  items.visible = false;
  function clear() {
    if (!items.visible) return;
    items.visible = false;
    kit.release(0);
    quilt.shape(0);
    quilt = null;
    for (const s of sides) grip(s, 0);
  }
  function update(t, time, cover) {
    if (!cover || t <= 0) {
      clear();
      return;
    }
    if (!kit) {
      kit = footwear(mesh, player);
      for (const shoe of kit.shoes) {
        items.add(shoe);
        shoe.castShadow = true;
        shoe.name = "Removed shoe";
      }
    }
    quilt = cover;
    items.visible = true;
    quilt.shape(t, time, root);
    const base = at(quilt.mesh),
      rot = root.getWorldQuaternion(new Q()),
      right = new V(1, 0, 0).applyQuaternion(rot);
    const yaw = player
      ? 0
      : -Math.sign(root.userData.bedOffset || 0) *
        Math.PI *
        0.5 *
        (1 - ease(t, 3.28, 4.47));
    right.applyAxisAngle(new V(0, 1, 0), yaw);
    const lean =
      bell(t, 0.91, 1.52, 1.95, 2.33) +
      bell(t, 2.22, 2.77, 3.15, 3.56) +
      bell(t, 3.41, 3.92, 4.22, 4.95);
    const bendAxis = right
      .clone()
      .lerp(new V(1, 0, 0), ease(t, 3.35, 4.1))
      .normalize();
    twist(b.spine_02, bendAxis, lean * 0.45);
    twist(b.head, right, lean * 0.22);
    let removed = 0;
    for (let i = 0; i < 2; i++) {
      const side = sides[i],
        k = i ? 1 : -1,
        s = t - i * 1.24;
      const lift = bell(s, 0.95, 1.46, 1.94, 2.34),
        strip = ease(s, 1.54, 2.21);
      const ankle = b["foot_" + side],
        toe = b["ball_" + side];
      twist(b["thigh_" + side], right, -lift * 0.48);
      twist(b["calf_" + side], right, lift * 0.26);
      const heel = at(ankle),
        tip = at(toe),
        dir = tip.clone().sub(heel).normalize();
      const pair = socks[i],
        shoe = kit.shoes[i];
      const off = s >= 1.54;
      if (off) removed++;
      shoe.visible = pair[0].visible = pair[1].visible = off;
      const landing = new V(
        base.x + (player ? 0.95 : 0.9) * (root.userData.bedOffset > 0 ? -1 : 1),
        root.position.y + 0.008,
        base.z + 0.24 - k * 0.105,
      );
      const center = heel.clone().addScaledVector(dir, 0.048);
      center.y -= 0.078;
      center.lerp(landing, strip);
      center.y += Math.sin(Math.PI * strip) * 0.076;
      if (off) {
        shoe.position.copy(items.worldToLocal(center.clone()));
        shoe.rotation.y =
          (player
            ? 0
            : -Math.sign(root.userData.bedOffset || 0) * Math.PI * 0.5) +
          k * 0.07;
        shoe.rotation.x = -0.26 * Math.sin(strip * Math.PI);
        shoe.scale.setScalar(player ? 1 : 0.91);
        const a = items.worldToLocal(heel.clone()),
          end = items.worldToLocal(tip.clone());
        const forward = end.clone().sub(a).normalize();
        pair[0].position.copy(a).addScaledVector(forward, 0.053);
        pair[0].scale.set(0.051, 0.052, 0.137);
        pair[0].quaternion.setFromUnitVectors(new V(0, 0, 1), forward);
        const up = items
          .worldToLocal(at(b["calf_" + side]))
          .sub(a)
          .normalize();
        pair[1].position.copy(a).addScaledVector(up, 0.044);
        pair[1].scale.set(0.052, 0.102, 0.053);
        pair[1].quaternion.setFromUnitVectors(new V(0, 1, 0), up);
      }
      const take = bell(s, 1, 1.47, 1.91, 2.27);
      const pull = bell(t, 3.33, 3.92, 5.73, 6.29);
      if (take)
        reach(b, root, side, center.clone().add(new V(0, 0.097, 0)), take);
      if (pull)
        quilt.pin(k, reach(b, root, side, quilt.corner(k), pull), pull * pull);
      grip(side, Math.max(take * 0.7, pull * 0.62));
    }
    kit.release(removed);
  }
  return { clear, update };
}
