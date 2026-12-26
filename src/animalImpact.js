import { waterLevel } from "./land.js";
import * as T from "three";
import {addHitMark,updateHitMarks,stainArrow} from "./hitEffects.js";
const V = T.Vector3,
  Q = T.Quaternion,
  ease = T.MathUtils.smoothstep,
  mix = T.MathUtils.lerp;
const Z = new V(0, 0, 1);

// Each animal shares instanced meshes with its herd. Retain its own joint
// transforms because instance indices can change as other animals move away.
export function createImpactRig() {
  return { parts: [], shafts: [], visible: false, age: Infinity, side: 1 };
}
export function recordPart(rig, index, mesh, matrix, local) {
  const part = (rig.parts[index] ??= {
    mesh,
    matrix: new T.Matrix4(),
    rotation: new T.Euler(),
  });
  part.matrix.copy(matrix);
  part.rotation.copy(local.rotation);
  part.length = local.scale.y;
}

const probe = new T.Mesh(),
  ray = new T.Raycaster(),
  hits = [],
  center = new V();
// Capture the exact surface selected by imported model raycasts without a
// second expensive skinned-mesh intersection or changing their hit contract.
let rawSurfaceHit;
ray.intersectObjects=function(objects,recursive,optionalTarget){const hits=T.Raycaster.prototype.intersectObjects.call(this,objects,recursive,optionalTarget);rawSurfaceHit=hits[0];return hits;};
export function intersectAnimals(animals, origin, dir, range) {
  ray.set(origin, dir);
  ray.far = range;
  let best;
  for (const a of animals) {
    if (!a.hp || !a.rig.visible) continue;
    center.setFromMatrixPosition(a.rig.parts[0].matrix);
    const radius = a.scale * 2.12;
    if (
      ray.ray.distanceSqToPoint(center) > radius * radius ||
      origin.distanceTo(center) > ray.far + radius
    )
      continue;
    if (a.rig.intersect) {
      rawSurfaceHit=undefined;
      const hit = a.rig.intersect(ray);
      if (hit) {
        if(rawSurfaceHit?.face&&rawSurfaceHit.point.distanceToSquared(hit.point)<1e-7)hit.surface={mesh:rawSurfaceHit.object,face:rawSurfaceHit.face,model:true,skinned:!!rawSurfaceHit.object.isSkinnedMesh};
        best = hit;
        ray.far = hit.distance;
      }
      continue;
    }
    for (const part of a.rig.parts) {
      probe.geometry = part.mesh.geometry;
      probe.material = part.mesh.material;
      probe.matrixWorld.copy(part.matrix);
      hits.length = 0;
      probe.raycast(ray, hits);
      for (const hit of hits)
        if (hit.distance <= ray.far) {
          ray.far = hit.distance;
          best = { animal: a, part, point: hit.point, distance: hit.distance, normal:hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(part.matrix)), surface:{mesh:part.mesh,face:hit.face,skinned:false} };
        }
    }
  }
  return best;
}

export function impact(a, damage, dir, mesh, contact) {
  const rig = a.rig;
  a.hp = Math.max(0, a.hp - damage);
  rig.age = 0;
  rig.side = dir.z * Math.cos(a.yaw) - dir.x * Math.sin(a.yaw) > 0 ? 1 : -1;
  rig.speed = a.speed;
  rig.start = rig.parts.map((p) => ({
    z: p.rotation.z,
    y: p.rotation.y,
    length: p.length,
  }));
  rig.height = (rig.parts[0].matrix.elements[13] - a.y) / a.scale;
  if (mesh) {
    const part = contact.part;
    const entry = contact.point
      .clone()
      .applyMatrix4(part.matrix.clone().invert());
    const normal=(contact.normal??new V(0,0,1).transformDirection(part.matrix)).clone();
    if(normal.dot(dir)>0)normal.negate();
    addHitMark(rig,part,contact.point,normal,entry,mesh.parent,a.scale,contact.surface);
    const jointRotation = new Q();
    part.matrix.decompose(new V(), jointRotation, new V());
    const rotation = jointRotation.invert().multiply(mesh.quaternion);
    stainArrow(mesh);
    mesh.name = "Embedded arrow";
    rig.shafts.push({
      mesh,
      part,
      entry,
      rotation,
      age: 0,
      depth: Math.min(0.115, 0.092 * a.scale),
    });
    followShafts(rig, 0);
  }
}
export function followShafts(rig, dt) {
  updateHitMarks(rig,dt);
  for (const shaft of rig.shafts) {
    const { part, mesh, entry, rotation } = shaft;
    shaft.age += dt;
    mesh.visible = rig.visible;
    if (!rig.visible) continue;
    part.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.scale.setScalar(1);
    mesh.quaternion.multiply(rotation);
    // A brief, damped deflection pivots around the contact point.
    const t = shaft.age;
    if (t < 0.38) mesh.rotateX(0.052 * Math.sin(t * 88) * Math.exp(-t * 13));
    mesh.position.copy(entry).applyMatrix4(part.matrix);
    const axis = Z.clone().applyQuaternion(mesh.quaternion);
    // Keep the nock above the ground as the animal rolls onto an earlier hit.
    if (rig.floor) {
      const { normal, origin, roll } = rig.floor;
      const height = mesh.position.clone().sub(origin).dot(normal);
      const min = T.MathUtils.clamp(
        (0.145 - height) / (0.79 - shaft.depth),
        -0.98,
        0.6,
      );
      const dot = axis.dot(normal);
      if (dot < min) {
        const flat = axis.clone().addScaledVector(normal, -dot);
        if (flat.lengthSq() < 0.00001) flat.set(1, 0, 0).projectOnPlane(normal);
        const clear = flat
          .setLength(Math.sqrt(1 - min * min))
          .addScaledVector(normal, min);
        const delta = new Q().slerp(
          new Q().setFromUnitVectors(axis, clear),
          ease(roll, 0.35, 0.94),
        );
        mesh.quaternion.premultiply(delta);
        axis.applyQuaternion(delta);
      }
    }
    mesh.position.addScaledVector(axis, 0.405 - shaft.depth);
  }
}

// Initial startle, forelegs folding, hips giving way, then a small rebound.
// The animal's local X axis points toward its muzzle.
export function collapse(a, world, root, m, draw, dt) {
  const r = a.rig,
    s = a.scale,
    fox = a.kind === 2 || a.kind === 3,
    t = Math.min(1.55, r.age / (fox ? 0.78 : 1));
  const vx = Math.cos(a.yaw),
    vz = Math.sin(a.yaw);
  const flinch = Math.sin(Math.PI * ease(t, 0, 0.28));
  const front = ease(t, 0.105, 0.57),
    rear = ease(t, 0.245, 0.73);
  const roll = ease(t, 0.225, 0.84),
    settle = ease(t, 0.77, 1.23);
  const bounce =
    t > 0.84
      ? Math.sin((t - 0.84) * 24) *
        Math.exp(-(t - 0.84) * 9) *
        (1 - ease(t, 1.18, 1.46))
      : 0;
  if (t < 0.85) {
    const travel = (r.speed * (1 - ease(t, 0, 0.38)) + 0.53 * s * flinch) * dt;
    const lateral =
      r.side * s * dt * (0.39 * flinch + 1.15 * Math.sin(roll * Math.PI));
    const x = a.x + vx * travel - vz * lateral,
      z = a.z + vz * travel + vx * lateral;
    const { h, slope } = world.sample(x, z);
    if (
      h > waterLevel(x, z) + 0.12 &&
      slope < 0.8 &&
      !world.blocked(x, h + 0.09, z, 0.37 * s, 0.7 * s)
    ) {
      a.x = x;
      a.z = z;
    }
  }
  const h = (x, z) => world.sample(x, z).h;
  const ground = h(a.x, a.z);
  const span = 0.54 * s;
  const slope =
    (h(a.x + vx * span, a.z + vz * span) -
      h(a.x - vx * span, a.z - vz * span)) /
    (2 * span);
  const cross =
    (h(a.x - vz * span, a.z + vx * span) -
      h(a.x + vz * span, a.z - vx * span)) /
    (2 * span);
  const along = new V(vx, slope, vz).normalize();
  const normal = new V(-vz, cross, vx).cross(along).normalize();
  r.floor = { normal, origin: new V(a.x, ground, a.z), roll };
  const side = along.clone().cross(normal);
  const terrain = new Q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(along, normal, side),
  );
  root.quaternion
    .setFromEuler(new T.Euler(0, -a.yaw, Math.atan(slope), "YXZ"))
    .slerp(terrain, roll);
  root.rotateZ(0.109 * flinch - 0.31 * (front - rear) + 0.029 * bounce);
  root.rotateX(
    r.side * (0.14 * flinch + roll * 1.606 - 0.036 * settle + 0.087 * bounce),
  );
  const landing = (m.width ?? 0.231) / Math.max(0.65, normal.y);
  const height =
    mix(r.height, landing, 0.38 * front + 0.24 * rear + 0.38 * roll) -
    0.075 * Math.sin(roll * Math.PI) +
    0.045 * flinch +
    0.046 * bounce;
  root.position.set(a.x, ground + s * height, a.z);
  root.scale.setScalar(s);
  root.updateMatrix();
  draw(m.body, 0, 0, 0);
  const start = r.start;
  const neck =
    mix(start[1].z, 0.08, ease(t, 0.14, 0.94)) +
    0.21 * flinch -
    0.27 * (front - roll) +
    0.078 * bounce;
  draw(m.neck, 0.414, 0.043, 0, neck);
  draw(
    m.head,
    0.414 + m.n * Math.cos(neck),
    0.043 + m.n * Math.sin(neck),
    0,
    mix(start[2].z, -0.24, ease(t, 0.2, 1.14)) + 0.17 * flinch + 0.053 * bounce,
    mix(start[2].y, r.side * -0.22, ease(t, 0.08, 0.89)),
  );
  draw(
    m.tail,
    -0.625,
    0.151,
    0,
    mix(start[3].z, fox ? 0.14 : 0.65, ease(t, 0.07, 0.86)) - 0.28 * flinch,
    mix(start[3].y, 0, roll),
  );
  for (let j = 0; j < 4; j++) {
    const back = j >= 2,
      leg = m.legs[+back],
      x = back ? -0.437 : 0.424,
      z = (j % 2 ? 1 : -1) * (m.stance ?? 0.14);
    const fold = ease(
      t,
      (back ? 0.205 : 0.07) + 0.045 * (j % 2),
      back ? 0.67 : 0.51,
    );
    const relax = ease(t, 0.64 + j * 0.035, 1.18 + j * 0.045);
    const knee =
      mix(start[4 + 2 * j].z, back ? -1.07 : 1.12, fold) +
      relax * (back ? 0.65 : -0.71) +
      z * 0.87 * fold;
    const ankle =
      mix(start[5 + 2 * j].z, back ? 0.98 : -1.32, fold) +
      relax * (back ? -0.68 : 0.8) -
      z * fold;
    const tuck = -r.side * (z * r.side < 0 ? 0.34 : 0.035) * relax;
    draw(leg.thigh, x, 0, z, knee, 0, 1, tuck);
    const hx =
      x + leg.hock * Math.cos(knee) + (m.upper ?? 0.59) * Math.sin(knee);
    const hy = leg.hock * Math.sin(knee) - (m.upper ?? 0.59) * Math.cos(knee);
    draw(
      leg.foot,
      hx,
      hy * Math.cos(tuck),
      z + hy * Math.sin(tuck),
      ankle,
      0,
      mix(start[5 + 2 * j].length, 1, fold),
      tuck,
    );
  }
}
