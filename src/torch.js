import { groundTorches } from "./groundTorches.js";
import * as T from "three";
import { makeFlames } from "./campFlames.js";
import { motion } from "./torchMotion.js";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";

export const torchCost = 2;
export function craftTorch(store) {
  if (store.torch) return true;
  if (store.wood < torchCost) return false;
  store.wood -= torchCost;
  store.torch = true;
  return true;
}

export function makeTorch(
  scene,
  hero,
  camera,
  ui,
  wood,
  ownsTorch,
  world,
  onRelease,
  hasWood = () => false,
) {
  const stick = new T.Group(),
    fire = new T.Group();
  stick.name = "Hand torch";
  fire.name = "Torch flame";
  scene.add(stick, fire);
  const shaft = wood.clone();
  shaft.vertexColors = false;
  shaft.color.setHex(0xb88766);
  const char = new T.MeshStandardMaterial({ color: 0x35221a, roughness: 1 });
  const cord = new T.MeshStandardMaterial({ color: 0xab7848, roughness: 1 });
  const wickPixels=new Uint8Array(48*48*4);
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){
    const n=.45+.26*Math.sin(x*1.61+y*.23)+.17*Math.cos(y*2.18-x*.83)+.12*Math.sin(x*4.17-y*3.37);
    const v=Math.max(0,Math.min(1,(n-.52)*2.3))*(.42+.58*y/47),i=(y*48+x)*4;
    wickPixels.set([v*231,v*210,v*184,255],i);
  }
  const wickMap=new T.DataTexture(wickPixels,48,48);wickMap.colorSpace=T.SRGBColorSpace;wickMap.wrapS=T.RepeatWrapping;wickMap.magFilter=T.LinearFilter;wickMap.needsUpdate=true;
  const hot = new T.MeshStandardMaterial({
    color: 0x35231a,
    emissive: 0xff5b15,
    emissiveMap:wickMap,
    roughness:1,
    emissiveIntensity: 0,
  });
  function part(top, bottom, height, y, mat) {
    const m = new T.Mesh(new T.CylinderGeometry(top, bottom, height, 10), mat);
    m.position.y = y;
    stick.add(m);
    return m;
  }
  part(0.026, 0.017, 0.66, 0.145, shaft);
  part(0.063, 0.036, 0.157, 0.432, char);
  part(0.055, 0.059, 0.044, 0.51, hot);
  for (let i = 0; i < 6; i++)
    part(0.033, 0.033, 0.009, 0.289 + i * 0.012, cord).rotation.z = 0.073;
  for (let i = 0; i < 5; i++)
    part(
      0.046 + i * 0.005,
      0.046 + i * 0.005,
      0.017,
      0.38 + i * 0.029,
      i > 2 ? char : cord,
    ).rotation.z = i % 2 ? 0.14 : -0.16;
  const spare = stick.children[0].clone();
  spare.name = "Belt firewood";
  spare.visible = false;
  scene.add(spare);
  const dropped = groundTorches(world, stick, hot);
  const flames = makeFlames(fire,"torch");
  fire.scale.setScalar(0.26);
  const light = new T.PointLight(0xffa862, 0, 5.2, 2);
  light.name = "Torch glow";
  scene.add(light);
  stick.visible = fire.visible = false;
  const striker = new T.Group();
  const steel = new T.Mesh(
    new T.CylinderGeometry(0.015, 0.018, 0.14, 8),
    new T.MeshStandardMaterial({
      color: 0x6f6355,
      roughness: 0.48,
      metalness: 0.32,
    }),
  );
  striker.add(steel);
  const ember = new T.Mesh(
    new T.SphereGeometry(0.018, 8, 5),
    new T.MeshBasicMaterial({ color: 0xffad44 }),
  );
  ember.position.y = 0.074;
  striker.add(ember);
  striker.visible = false;
  scene.add(striker);
  const bones = hero.boneByName,
    hand = bones.hand_r;
  const joints = hero.visual.maps.flatMap(({ src, target, offset }) => {
    const k = motion.names.indexOf(target.name.replace(/^mixamorig/, ""));
    return k < 0
      ? []
      : [
          {
            src,
            k: k * 4,
            offset: offset.clone().invert(),
            saved: new T.Quaternion(),
          },
        ];
  });
  const restore = ui.restorePose;
  let posed = false,
    active = false,
    t = 0,
    stage = "away",
    age = 0,
    queued = false,
    snuff = false,
    released = false;
  const enter = (name) => {
    stage = name;
    age = 0;
  };
  const up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(),
    target = new T.Vector3();
  const q = new T.Quaternion(),
    next = new T.Quaternion(),
    parent = new T.Quaternion();
  const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
  const grip = (side) => bones["hand_" + side].localToWorld(palmInHand(side));
  ui.restorePose = () => {
    if (posed) {
      joints.forEach(({ src, saved }) => src.quaternion.copy(saved));
      hero.setVisualGrip("r", 0);
      hero.setVisualGrip("l", 0);
      posed = false;
    }
    restore?.();
  };
  function playTake(time, weight) {
    const f =
      T.MathUtils.clamp(time / motion.duration, 0, 1) *
      (motion.frames.length - 1);
    const i = Math.floor(f),
      a = motion.frames[i],
      b = motion.frames[Math.min(i + 1, motion.frames.length - 1)];
    for (const { src, k, offset } of joints) {
      q.fromArray(a, k)
        .normalize()
        .slerp(next.fromArray(b, k).normalize(), f - i);
      src.parent.getWorldQuaternion(parent).invert();
      q.multiply(offset).premultiply(hero.root.quaternion).premultiply(parent);
      src.quaternion.slerp(q, weight);
      src.updateWorldMatrix(false, false);
    }
  }
  const upLocal = new T.Vector3(),
    hip = new T.Vector3(),
    high = new T.Vector3();
  const forward = new T.Vector3();
  function toss(first) {
    const pull = ease(age, 0, 0.31),
      swing = ease(age, 0.31, 0.61),
      recover = ease(age, 0.62, 0.99);
    const rot = hero.root.quaternion;
    if (first) {
      stick.position
        .set(
          0.46 + 0.14 * pull - 0.32 * swing,
          -0.61 + 0.21 * pull - 0.32 * swing,
          -0.86 + 0.25 * pull - 0.45 * swing,
        )
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      axis
        .set(0.09, 1, 0.46 * pull - 0.94 * swing - 0.18)
        .normalize()
        .applyQuaternion(camera.quaternion);
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      forward.y = 0;
      forward.normalize();
    } else {
      joints.forEach(({ src, saved }) => saved.copy(src.quaternion));
      posed = true;
      const twist = (pull - 0.99 * swing) * (1 - recover);
      bones.spine_02.rotateY(-0.21 * twist);
      bones.spine_02.rotateX(0.14 * swing * (1 - recover));
      axis
        .set(-0.14, 1, 0.13 - 0.59 * pull + 1.09 * swing)
        .normalize()
        .applyQuaternion(rot);
      target
        .set(
          -0.28 - 0.12 * pull + 0.29 * swing,
          -0.11 + 0.28 * pull - 0.5 * swing,
          0.43 - 0.62 * pull + 0.76 * swing,
        )
        .applyQuaternion(rot)
        .add(bones.upperarm_r.getWorldPosition(new T.Vector3()));
      solveOarGrip(bones, "r", target, axis, hero.root);
      if (recover > 0)
        for (const { src, saved } of joints)
          src.quaternion.slerp(saved, recover);
      hero.setVisualGrip("r", 1 - ease(age, 0.455, 0.525));
      stick.position.copy(grip("r"));
      forward.set(0, 0, 1).applyQuaternion(rot);
    }
    stick.quaternion.setFromUnitVectors(up, axis);
    if (!released && age >= 0.51) {
      dropped.launch(forward, snuff);
      released = true;
      active = false;
      queued = false;
      onRelease(snuff);
      dropped.update(0, hero.root.position);
    }
  }
  function update(dt, state, busy) {
    t += dt;
    dropped.update(dt, hero.root.position);
    striker.visible = false;
    spare.visible = false;
    if (state.swim) active = queued = false;
    const blocked =
      busy ||
      ui.cinematic ||
      ui.boat.aboard ||
      ui.recovery ||
      ui.aim ||
      ui.equip > 0;
    if (blocked || state.swim) {
      queued = false;
      enter("away");
      stick.visible = fire.visible = false;
      light.intensity = 0;
      return;
    }
    if (active && stage === "away") enter("draw");
    if (queued && stage === "carry" && age >= 0.42) {
      enter(snuff ? "snuff" : "throw");
      released = false;
    }
    age += dt;
    if (stage === "snuff" && age >= 0.8) enter("throw");
    if (stage === "draw" && age >= 0.74) enter("strike");
    if (stage === "strike" && age >= motion.duration) enter("carry");
    const first = ui.first || !hero.root.visible;
    // Leave the spare in its loop through the throw and hand it off at the hip.
    spare.visible = !first && hasWood() && stage !== "away";
    if (spare.visible) {
      spare.position
        .set(-0.29 - 0.045 * liftSpare(), 1.075, -0.135)
        .applyQuaternion(hero.root.quaternion)
        .add(hero.root.position);
      spare.quaternion.setFromUnitVectors(
        up,
        axis
          .set(-0.16, 1, -0.32)
          .normalize()
          .applyQuaternion(hero.root.quaternion),
      );
    }
    function liftSpare() {
      return stage === "throw"
        ? 1 - ease(age, 0.5, 0.99)
        : stage === "draw"
          ? ease(age, 0, 0.5)
          : 1;
    }
    if (stage === "throw") {
      toss(first);
      if (released) {
        stick.visible = fire.visible = false;
        light.intensity = 0;
        if (age >= 0.99) enter("away");
        return;
      }
    }
    const drawing = stage === "draw",
      lighting = stage === "strike";
    const reach = drawing ? ease(age, 0, 0.29) : 1;
    const lift = drawing ? ease(age, 0.29, 0.74) : 1;
    const heat =
      stage === "snuff"
        ? 1 - ease(age, 0.06, 0.53)
        : stage === "throw" && snuff
          ? 0
          : lighting
            ? ease(age, 2.40, 3.13)
            : stage === "carry" || stage === "throw"
              ? 1
              : 0;
    const touch = lighting
      ? ease(age, 1.05, 1.55) * (1 - ease(age, 2.19, 2.57))
      : 0;
    stick.visible = stage !== "away" || (!first && (ownsTorch() || hasWood()));
    fire.visible = heat > 0;
    hot.emissiveIntensity = 0;
    light.intensity = 0;
    if (!stick.visible) return;
    // Keep the next raw shaft tucked at the belt. Bind the wick during the draw.
    const bound =
      stage === "away"
        ? !ownsTorch()
          ? 0
          : 1
        : drawing
          ? ease(age, 0.25, 0.7)
          : 1;
    for (let i = 1; i < stick.children.length; i++)
      stick.children[i].scale.setScalar(Math.max(0.001, bound));
    const sway =
      (state.moving ? 0.035 : 0.009) * Math.sin(t * (state.fast ? 11 : 7));
    hip
      .set(-0.29, 0.94, -0.09)
      .applyQuaternion(hero.root.quaternion)
      .add(hero.root.position);
    const dip = stage === "snuff" ? Math.sin((Math.PI * age) / 0.8) : 0;
    if (stage !== "throw") {
      if (first) {
        target.set(
          0.46 - 0.62 * touch,
          -1.28 - 0.24 * dip + 0.67 * lift + sway + 0.32 * touch,
          -0.86,
        );
        axis
          .set(
            0.09 + 0.82 * touch,
            1 - 0.42 * touch - 0.85 * dip,
            -0.18 - 0.7 * dip,
          )
          .normalize()
          .applyQuaternion(camera.quaternion);
        stick.position
          .copy(target.applyQuaternion(camera.quaternion))
          .add(camera.position);
      } else if (stage === "away") {
        stick.position.copy(hip);
        axis
          .set(-0.16, 1, -0.32)
          .normalize()
          .applyQuaternion(hero.root.quaternion);
      } else {
        joints.forEach(({ src, saved }) => saved.copy(src.quaternion));
        posed = true;
        const rot = hero.root.quaternion;
        upLocal
          .set(-0.16, 1, -0.32)
          .lerp(
            axis.set(
              -0.14 + 0.035 * Math.sin(t * 2.4),
              1 - 0.85 * dip,
              0.13 + sway + 0.9 * dip,
            ),
            lift,
          )
          .normalize()
          .applyQuaternion(rot);
        high
          .set(-0.28, -0.11 + sway - 0.34 * dip, 0.43)
          .applyQuaternion(rot)
          .add(bones.upperarm_r.getWorldPosition(new T.Vector3()));
        target.copy(hip).lerp(high, lift);
        target.addScaledVector(
          new T.Vector3(-1, 0, 0).applyQuaternion(rot),
          0.17 * Math.sin(Math.PI * lift),
        );
        solveOarGrip(bones, "r", target, upLocal, hero.root);
        if (reach < 1)
          for (const { src, saved } of joints)
            src.quaternion.slerp(saved, 1 - reach);
        const weight = drawing
          ? ease(age, 0.46, 0.74)
          : lighting
            ? 1
            : stage === "carry"
              ? 1 - ease(age, 0, 0.42)
              : 0;
        if (weight > 0)
          playTake(lighting ? age : drawing ? 0 : motion.duration, weight);
        hero.setVisualGrip("r", reach);
        hero.setVisualGrip("l", weight * (0.27 + 0.64 * touch));
        stick.position.copy(hip).lerp(grip("r"), ease(reach, 0.87, 1));
        axis.copy(upLocal);
        if (weight > 0) {
          const handAxis = new T.Vector3(0, 0, 1).applyQuaternion(
            hand.getWorldQuaternion(q),
          );
          axis.lerp(handAxis, weight).normalize();
          if (touch > 0)
            axis
              .lerp(grip("l").sub(stick.position).normalize(), touch)
              .normalize();
        }
      }
      // The left palm carries a fire starter. Let the hand withdraw before full ignition.
      if (lighting && age > 0.68 && age < 2.97) {
        striker.visible = true;
        const wick = stick.position.clone().addScaledVector(axis, 0.485);
        const base = first
          ? wick
              .clone()
              .add(
                new T.Vector3(
                  -0.1 - 0.76 * (1 - touch),
                  -0.08 - 0.36 * (1 - touch),
                  0,
                ).applyQuaternion(camera.quaternion),
              )
          : grip("l");
        const direction = wick.sub(base).normalize();
        striker.position.copy(base).addScaledVector(direction, 0.034);
        striker.quaternion.setFromUnitVectors(up, direction);
        ember.visible = age > 1.91 && age < 2.29;
      }
    }
    stick.quaternion.setFromUnitVectors(up, axis);
    fire.position.copy(stick.position).addScaledVector(axis, 0.515);
    light.position.copy(fire.position).addScaledVector(up, 0.12);
    const pulse =
      1 +
      0.08 * Math.sin(t * 11) +
      0.046 * Math.sin(t * 23.7) +
      0.033 * Math.cos(t * 7.6);
    // Smolder briefly as the starter contacts the wick; the full flame appears
    // after the left hand has withdrawn. Keep a handheld flame's photometry local.
    const smolder=lighting?ease(age,1.88,2.15)*(1-ease(age,2.57,3.04)):0;
    light.intensity=2.65*pulse*heat+.13*smolder;
    hot.emissiveIntensity=.84*pulse*heat+.40*smolder;
    fire.scale.setScalar(Math.max(.001,.26*Math.sqrt(heat)));
    flames.update(t,heat>.002);
    if(heat>.002)flames.flames.material.uniforms.level.value*=ease(heat,0,.3);
  }
  return {
    update,
    get active() {
      return active;
    },
    get status() {
      return stage === "snuff"
        ? "Putting out torch…"
        : stage === "strike"
          ? "Lighting torch…"
          : stage === "draw"
            ? "Drawing torch…"
            : stage === "snuff" || stage === "throw" || queued
              ? "Throwing torch…"
              : stage === "carry"
                ? "Torch lit"
                : "Torch";
    },
    get throwing() {
      return stage === "snuff" || stage === "throw" || queued;
    },
    toggle(safe = false) {
      snuff = active && safe;
      if (active) queued = true;
      else active = true;
    },
    stow() {
      active = queued = false;
      enter("away");
    },
  };
}
