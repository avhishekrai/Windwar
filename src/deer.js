import * as T from "three";
import { modelBuffer } from "./modelBuffer.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const V = T.Vector3;
const Q = T.Quaternion;
const ease = T.MathUtils.smoothstep;
const idle = "Deer|Deer_Idle";
const walk = "Deer|Deer_WalkFast_F";

export async function loadDeer() {
  const loader = new GLTFLoader();
  // Preserve the texture and gloss information from the supplied Sketchfab export.
  const extension = "KHR_materials_pbrSpecularGlossiness";
  loader.register(parser => ({ name: extension, beforeRoot() {
    for (const m of parser.json.materials) {
      const spec = m.extensions?.[extension];
      if (!spec) continue;
      m.pbrMetallicRoughness = {
        baseColorTexture: spec.diffuseTexture, baseColorFactor: spec.diffuseFactor,
        metallicFactor: 0, roughnessFactor: T.MathUtils.clamp(1 - (spec.glossinessFactor ?? .15), .45, .95),
      };
      delete m.extensions[extension];
    }
  }}));
  const response = await fetch("/deer.glb");
  if (!response.ok) throw Error("Deer model failed to load");
  const asset = await loader.parseAsync(await modelBuffer(response), "");
  const clips = new Map(asset.animations.map(c => [c.name, c]));
  for (const name of [idle, walk]) if (!clips.has(name)) throw Error("Deer animation missing: " + name);
  return { asset, clips };
}

function surface(mesh, face) {
  const a = new V(), b = new V(), c = new V(), matrix = new T.Matrix4();
  function refresh() {
    mesh.getVertexPosition(face.a, a).applyMatrix4(mesh.matrixWorld);
    mesh.getVertexPosition(face.b, b).applyMatrix4(mesh.matrixWorld);
    mesh.getVertexPosition(face.c, c).applyMatrix4(mesh.matrixWorld);
    b.sub(a).normalize();
    c.sub(a).crossVectors(b, c).normalize();
    matrix.makeBasis(b, new V().crossVectors(c, b), c).setPosition(a);
  }
  refresh();
  return { matrix, refresh };
}

export function createDeer(bank, a, scene) {
  const root = new T.Group(), pose = new T.Group(), model = clone(bank.asset.scene);
  root.name = a.kind === 0 ? "Stag" : "Deer";
  root.scale.setScalar(.9 * a.scale);
  pose.add(model);
  root.add(pose);
  scene.add(root);
  const meshes = [], skeletons = new Set(), rig = a.rig;
  model.traverse(m => {
    if (!m.isMesh) return;
    // Only the stag has antlers; the smaller deer share the same original skin.
    if (a.kind === 1 && /antler/i.test(m.name)) { m.visible = false; return; }
    meshes.push(m);
    m.castShadow = m.receiveShadow = true;
    if (m.isSkinnedMesh) {
      skeletons.add(m.skeleton);
      m.frustumCulled = false;
      m.boundingSphere = new T.Sphere(new V(), 1e5);
    }
  });
  const chest = model.getObjectByName("Chest_04"), hips = model.getObjectByName("Pelvis_02"),
    neck = model.getObjectByName("Neck1_05"), mixer = new T.AnimationMixer(model),
    center = new T.Matrix4(), neckBase = new Q();
  rig.parts = [{ matrix: center, rotation: new T.Euler(), length: 1 }];
  rig.intersect = ray => {
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit) return { animal: a, part: surface(hit.object, hit.face), point: hit.point, distance: hit.distance };
  };
  let active, neckAdjusted = false, dip = 0;
  function play(name, dt, rate = 1) {
    const action = mixer.clipAction(bank.clips.get(name));
    if (active !== action) {
      if (active) active.fadeOut(.22);
      action.reset().setEffectiveWeight(1).fadeIn(.22).play();
      if (!active && name === idle) action.time = (a.phase || 0) % action.getClip().duration;
      active = action;
    }
    action.timeScale = rate;
    mixer.update(dt);
  }
  function update(dt, world) {
    root.visible = rig.visible;
    if (!root.visible) return;
    const ground = (x, z) => world.sample(x, z).h;
    const h = ground(a.x, a.z);
    const normal = new V(ground(a.x - .5, a.z) - ground(a.x + .5, a.z), 1,
      ground(a.x, a.z - .5) - ground(a.x, a.z + .5)).normalize();
    const forward = new V(Math.cos(a.yaw), 0, Math.sin(a.yaw)).projectOnPlane(normal).normalize();
    root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
      new V().crossVectors(normal, forward), normal, forward));
    root.position.set(a.x, h + .018, a.z);
    pose.rotation.set(0, 0, 0);
    pose.position.set(0, 0, 0);
    const speed = dt ? (a.moved || 0) / dt : 0;
    if (!a.hp) {
      if (!active) play(idle, 0);
      if (neckAdjusted) { neck.quaternion.copy(neckBase); neckAdjusted = false; }
      const roll = ease(rig.age, .1, .9);
      pose.rotation.z = rig.side * Math.PI / 2 * roll;
      pose.position.y = .44 * roll;
      rig.floor = { normal, origin: root.position.clone(), roll };
    } else if (dt || !active) {
      if (neckAdjusted) { neck.quaternion.copy(neckBase); neckAdjusted = false; }
      const moving = speed > .12;
      play(moving ? walk : idle, dt, moving ? T.MathUtils.clamp(speed / (2.1 * a.scale), .4, 3.2) : 1);
      dip = T.MathUtils.damp(dip, !moving && (a.action === "graze" || a.mode === "graze") ? 1 : 0, 3, dt);
      if (dip > .001) {
        neckBase.copy(neck.quaternion);
        const axis = new V(1, 0, 0).applyQuaternion(root.quaternion);
        const turn = new Q().setFromAxisAngle(axis, .9 * dip);
        const parent = neck.parent.getWorldQuaternion(new Q());
        neck.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
        neckAdjusted = true;
      }
      if (rig.age < .5) {
        pose.rotation.z = .13 * rig.side * Math.sin(Math.PI * ease(rig.age, 0, .5));
        pose.position.y = .04 * Math.sin(Math.PI * ease(rig.age, 0, .5));
      }
    }
    if(a.hp&&a.fireRoll)root.rotateZ(a.fireRoll);
    root.updateMatrixWorld(true);
    center.makeTranslation(chest.getWorldPosition(new V()).lerp(hips.getWorldPosition(new V()), .35));
    for (const shaft of rig.shafts) shaft.part.refresh();
  }
  return { root, update, dispose() {
    root.removeFromParent();
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    for (const skeleton of skeletons) skeleton.dispose();
  }};
}
