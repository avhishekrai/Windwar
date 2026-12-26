import * as T from "three";
import { modelBuffer } from "./modelBuffer.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const V = T.Vector3;
const ease = T.MathUtils.smoothstep;

export async function loadWolf() {
  const response = await fetch("/wolf-game-animated.glb");
  if (!response.ok) throw Error("Wolf model failed to load");
  const asset = await new GLTFLoader().parseAsync(await modelBuffer(response), "");
  const clips = new Map(asset.animations.map(clip => [clip.name, clip]));
  for (const name of ["dog_idle", "dog_walk", "dog_run"]) {
    if (!clips.has(name)) throw Error("Wolf animation missing: " + name);
  }
  // Navigation supplies world travel; remove horizontal translation on the skeleton root.
  for (const name of ["dog_walk", "dog_run"]) {
    const track = clips.get(name).tracks.find(t => t.name === "root.position");
    if (track) for (let i = 0; i < track.values.length; i += 3) {
      track.values[i] = track.values[0];
      track.values[i + 2] = track.values[2];
    }
  }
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

export function createWolf(bank, a, scene) {
  const root = new T.Group(), pose = new T.Group(), model = clone(bank.asset.scene);
  root.name = "Gray wolf";
  root.scale.setScalar(1.37 * a.scale);
  pose.add(model);
  root.add(pose);
  scene.add(root);
  const meshes = [], skeletons = new Set(), rig = a.rig;
  model.traverse(m => {
    if (!m.isSkinnedMesh) return;
    meshes.push(m);
    skeletons.add(m.skeleton);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.boundingSphere = new T.Sphere(new V(), 1e5);
  });
  const chest = model.getObjectByName("chest"), hips = model.getObjectByName("hips"),
    jaw = model.getObjectByName("jaw_01"), head = model.getObjectByName("head"),
    center = new T.Matrix4(), mixer = new T.AnimationMixer(model);
  rig.parts = [{ matrix: center, rotation: new T.Euler(), length: 1 }];
  rig.intersect = ray => {
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit) return { animal: a, part: surface(hit.object, hit.face),
      point: hit.point, distance: hit.distance };
  };
  let active;
  function play(name, dt, speed = 1) {
    const action = mixer.clipAction(bank.clips.get(name));
    if (active !== action) {
      if (active) active.fadeOut(0.16);
      action.reset().setEffectiveWeight(1).fadeIn(0.16).play();
      active = action;
    }
    action.timeScale = speed;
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
    const speed = dt ? a.moved / dt : 0;
    if (!a.hp) {
      // The supplied asset has no death clip; roll the body onto its side.
      if (!active) play("dog_idle", 0);
      const roll = ease(rig.age, 0.12, 0.88);
      pose.rotation.z = rig.side * Math.PI / 2 * roll;
      pose.position.y = .22 * roll;
      rig.floor = { normal, origin: root.position.clone(), roll };
    } else {
      const gait = speed > 2.5 ? "dog_run" : speed > .12 ? "dog_walk" : "dog_idle";
      play(gait, dt, gait === "dog_idle" ? 1 : T.MathUtils.clamp(speed / (gait === "dog_run" ? 4.5 : 1.35), .4, 1.75));
      // Procedural bite/hit accents supplement the supplied idle/walk/run clips.
      if (a.attack) {
        const snap = a.snap || 0, load = a.load || 0;
        pose.rotation.x = -.13 * load + .18 * snap;
        if (jaw) jaw.rotateX((a.gape || 0) * .28);
      } else if (rig.age < .4) {
        pose.rotation.z = .11 * rig.side * Math.sin(Math.PI * ease(rig.age, 0, .4));
      } else if (a.action === "feed" && head) {
        head.rotateX(.24);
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
