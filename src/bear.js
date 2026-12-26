import * as T from "three";
import { modelBuffer } from "./modelBuffer.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const V = T.Vector3;
const size = 0.94;
export const swipeSeconds = 2.68,
  contactPhase = 0.34;
export async function loadBear() {
  const loader = new GLTFLoader();
  const extension = "KHR_materials_pbrSpecularGlossiness";
  loader.register((parser) => ({
    name: extension,
    beforeRoot() {
      for (const m of parser.json.materials) {
        const spec = m.extensions?.[extension];
        if (!spec) continue;
        m.pbrMetallicRoughness = {
          baseColorTexture: spec.diffuseTexture,
          baseColorFactor: spec.diffuseFactor,
          metallicFactor: 0,
          roughnessFactor: 0.89,
        };
        delete m.extensions[extension];
      }
    },
  }));
  const res = await fetch("/bear.glb");
  if (!res.ok) throw Error("Bear model failed to load");
  const asset = await loader.parseAsync(await modelBuffer(res), "");
  const clips = new Map(),
    rates = {};
  for (const clip of asset.animations) {
    clips.set(clip.name, clip);
    if (["Walk", "Trot", "Run"].includes(clip.name)) {
      // These tracks advance the entire skeleton. The navigation system already
      // supplies the same travel, including turns and obstacle avoidance.
      const root = clip.tracks.find((t) => t.name === "RigRoot_01.position");
      const v = root.values;
      rates[clip.name] = ((v.at(-1) - v[2]) * 0.011 * size) / clip.duration;
      for (let i = 2; i < v.length; i += 3) v[i] = v[2];
    }
  }
  return { asset, clips, rates };
}

// Keep the entry point and arrow angle in a frame built from the actual
// skinned triangle. The surface can move relative to several bones at once.
function surface(mesh, face) {
  const a = new V(),
    b = new V(),
    c = new V(),
    matrix = new T.Matrix4();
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
export function createBear(bank, a, scene) {
  const root = new T.Group(),
    model = clone(bank.asset.scene);
  root.name = "Brown bear";
  root.scale.setScalar(size*a.scale/1.36);
  root.add(model);
  scene.add(root);
  const meshes = [],
    skeletons = new Set();
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    meshes.push(m);
    skeletons.add(m.skeleton);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    // The rest-pose bounds exclude raised paws and the sideways fall.
    m.boundingSphere = new T.Sphere(new V(), 1e5);
  });
  const chest = model.getObjectByName("RigSpine2_012"),
    pelvis = model.getObjectByName("RigPelvis_02");
  const center = new T.Matrix4(),
    rig = a.rig;
  rig.parts = [{ matrix: center, rotation: new T.Euler(), length: 1 }];
  rig.intersect = (ray) => {
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit)
      return {
        animal: a,
        part: surface(hit.object, hit.face),
        point: hit.point,
        distance: hit.distance,
      };
  };
  const mixer = new T.AnimationMixer(model);
  let active,
    lastAge = Infinity,
    hitClip,
    idle = "Stand_Breathing_01",
    idleTime = 0;
  function play(name, dt, speed = 1, once = false, phase = null) {
    const clip = bank.clips.get(name);
    const action = mixer.clipAction(clip);
    if (active !== action || (once && rig.age < lastAge)) {
      const fade = once ? 0.1 : 0.23;
      if (active && active !== action) active.fadeOut(fade);
      action
        .reset()
        .setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
      action.clampWhenFinished = once;
      action.setEffectiveWeight(1);
      if (active && active !== action) action.fadeIn(fade);
      action.play();
      active = action;
    }
    action.timeScale = phase === null ? speed : 0;
    if (phase !== null) action.time = clip.duration * Math.min(1, phase);
    mixer.update(dt);
    lastAge = rig.age;
  }
  function update(dt, world) {
    root.visible = rig.visible;
    if (!root.visible) return;
    const ground = (x, z) => world.sample(x, z).h;
    const h = ground(a.x, a.z);
    const normal = new V(
      ground(a.x - 0.5, a.z) - ground(a.x + 0.5, a.z),
      1,
      ground(a.x, a.z - 0.5) - ground(a.x, a.z + 0.5),
    ).normalize();
    const forward = new V(Math.cos(a.yaw), 0, Math.sin(a.yaw))
      .projectOnPlane(normal)
      .normalize();
    root.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(
        new V().crossVectors(normal, forward),
        normal,
        forward,
      ),
    );
    root.position.set(a.x, h + 0.018, a.z);
    const speed = dt ? a.moved / dt : 0;
    if (!a.hp) {
      const settle = T.MathUtils.smoothstep(rig.age, 0.26, 1.18);
      rig.floor = { normal, origin: root.position.clone(), roll: settle };
      root.position.y += 0.135 * settle;
      play(
        "Death_Stand_R01",
        dt,
        1,
        true,
        rig.age / bank.clips.get("Death_Stand_R01").duration,
      );
    } else if (dt || !active) {
      if (rig.age < lastAge)
        hitClip = rig.speed > 0.4 ? "Hit_Walk_L01" : "Hit_Stand_F01";
      if (rig.age < 1.12) {
        play(hitClip || "Hit_Stand_F01", dt, 1, true, rig.age / 1.12);
      } else if (a.attack || a.action === "swipe") {
        play("Attack_StandAngry_01_High", dt, 1, true, a.attack?.t ?? 1);
      } else if (speed > 0.12) {
        const gait = speed > 3.8 ? "Run" : speed > 1.48 ? "Trot" : "Walk";
        play(gait, dt, T.MathUtils.clamp(speed / bank.rates[gait], 0.42, 1.6));
      } else if (a.action === "warn" || a.prey)
        play("StandAngry_Breathing_01", dt);
      else if (["graze","forage","feed"].includes(a.action)) play("Stand_Eating_01", dt);
      else {
        idleTime -= dt;
        if (idleTime <= 0) {
          idle = ["Stand_Breathing_01", "Stand_Idle_01", "Stand_Idle_02"][
            Math.floor(a.random() * 3)
          ];
          idleTime = bank.clips.get(idle).duration;
        }
        play(idle, dt);
      }
    }
    if(a.hp&&a.fireRoll)root.rotateZ(a.fireRoll);
    root.updateMatrixWorld(true);
    center.makeTranslation(
      chest
        .getWorldPosition(new V())
        .lerp(pelvis.getWorldPosition(new V()), 0.35),
    );
    for (const shaft of rig.shafts) shaft.part.refresh();
  }
  return {
    root,
    update,
    dispose() {
      root.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for (const skeleton of skeletons) skeleton.dispose();
    },
  };
}
