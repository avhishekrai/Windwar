import { sculpt, faceMaterial } from "./portraits.js";
import {installSpeechMorph} from "./facialExpressions.js";
import { prayerGesture } from "./shrine.js";
import { joinedHands } from "./prayerPose.js";
import { dress, identity, blouse } from "./wardrobe.js";
import * as T from "three";
import { applyRailGrip } from "./bridgeBalance.js";
const V = T.Vector3,
  Q = T.Quaternion;

const maps = {};
function texture(path, color = true) {
  if (!maps[path]) {
    const t = (maps[path] = new T.TextureLoader().load(path));
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
  }
  return maps[path];
}
const fabric = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.94 });
const sphere = new T.SphereGeometry(1, 20, 14),
  rod = new T.CylinderGeometry(1, 1, 1, 12);
function mesh(parent, g, m, x, y, z, a, b, c) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(a, b, c);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function materials(color, light, elder) {
  const shirt = new T.MeshStandardMaterial({
    color,
    map: texture("/JACKET-baseColor.jpeg"),
    normalMap: texture("/JACKET-normal.jpeg", false),
    roughness: 0.91,
  });
  const skin = new T.MeshStandardMaterial({
    map: texture("/BODY-baseColor.jpeg"),
    normalMap: texture("/BODY-normal.jpeg", false),
    roughness: 0.76,
    color: light ? 0xffe1ca : 0xe2bb9e,
    side: T.DoubleSide,
  });
  return {
    Jacket: shirt,
    Body3: skin,
    Hair: new T.MeshStandardMaterial({
      map: texture("/HAIR-baseColor.jpeg"),
      alphaMap: texture("/HAIR-alpha.jpeg", false),
      alphaTest: 0.34,
      side: T.DoubleSide,
      color: elder ? 0xcdc4b8 : 0x594337,
      roughness: 0.89,
    }),
    Jeans: new T.MeshStandardMaterial({
      map: texture("/JEANS-baseColor.jpeg"),
      color: elder ? 0x88776b : 0xc5beb4,
      roughness: 0.95,
    }),
    Shoes: new T.MeshStandardMaterial({
      map: texture("/SHOES-baseColor.jpeg"),
      color: 0x997963,
    }),
    Eye: new T.MeshStandardMaterial({
      map: texture("/EYE-baseColor.jpeg"),
      roughness: 0.25,
    }),
    Eyebrows: new T.MeshStandardMaterial({
      map: texture("/BROW-baseColor.jpeg"),
      alphaMap: texture("/BROW-opacity.jpeg", false),
      alphaTest: 0.35,
      side: T.DoubleSide,
    }),
    Mouth1: new T.MeshStandardMaterial({
      map: texture("/MOUTH-baseColor.jpeg"),
    }),
  };
}
const hands = new WeakMap();
function workSkin(source) {
  if (!hands.has(source)) {
    const geo = source.clone();
    // The player's quiver replaces the curling channels with absolute poses.
    // Keep the shared bind pose intact and blend only hand-weighted vertices.
    for (const k of ["position", "normal"]) {
      const a = geo.attributes[k].array;
      for (const { array: b } of geo.morphAttributes[k]) {
        const absolute = geo.morphAttributes.position.length === 2;
        for (let i = 0; i < a.length; i++)
          a[i] +=
            0.52 * (absolute ? b[i] - source.attributes[k].array[i] : b[i]);
      }
    }
    geo.morphAttributes = {};
    geo.morphTargetsRelative = false;
    hands.set(source, geo);
  }
  return hands.get(source);
}
export function villagerRig(hero, root, index, role) {
  const profile = identity(index),
    { woman, elder, tint, id, age } = profile;
  const model = new T.Group();
  root.add(model);
  const size =
    (elder ? 0.87 : woman ? 0.9 : 0.96) + Math.sin(id * 3.71) * 0.028;
  model.scale.set(size * (woman ? 0.92 : 1.02), size, size);
  const mats = materials(tint, index % 3 !== 1, elder);
  if (!profile.spirit)
    faceMaterial(mats.Body3, texture("/kirat-faces.jpg"), profile);
  blouse(mats.Jacket, woman);
  mats.Jeans.map = null;
  mats.Jeans.color.setHex(woman ? 0x272033 : 0x383239);
  model.userData.villager = { role, id, age, woman };
  const src = hero.boneByName.pelvis.parent,
    skin = src.getObjectByName("Body3").skeleton;
  const bones = skin.bones.map((b) => b.clone(false)),
    b = {};
  bones.forEach((bone, i) => {
    const j = skin.bones.indexOf(skin.bones[i].parent);
    (j < 0 ? model : bones[j]).add(bone);
    b[bone.name] = bone;
  });
  const rig = new T.Skeleton(
    bones,
    skin.boneInverses.map((v) => v.clone()),
  );
  const details = [],speechParts=[];
  for (const [name, mat] of Object.entries(mats)) {
    const source = src.getObjectByName(name);
    const part = new T.SkinnedMesh(
      sculpt(
        name === "Body3" ? workSkin(source.geometry) : source.geometry,
        name,
        profile,
      ),
      mat,
    );
    part.name = name;
    if(!profile.spirit&&role!=="Dancer"&&["Body3","Mouth1"].includes(name)){installSpeechMorph(part.geometry,1.662,.055);part.updateMorphTargets();speechParts.push(part);}
    part.bind(rig, source.bindMatrix);
    part.frustumCulled = false;
    part.castShadow = part.receiveShadow = true;

    if (["Hair", "Eyebrows", "Eye", "Mouth1"].includes(name))
      details.push(part);
    model.add(part);
  }
  const mixer = new T.AnimationMixer(model),
    idle = mixer.clipAction(hero.clips.idle).play(),
    walk = mixer.clipAction(hero.clips.walk).play();
  idle.time = (index * 0.73) % 4;
  walk.setEffectiveWeight(0);
  mixer.update(0.001);
  const base = new Q(),
    inv = new Q(),
    axis = new V(),
    current = new V(),
    target = new V(),
    p = new V();
  const frame = (bone) => {
    const group = new T.Group();
    bone.add(group);
    group.quaternion.copy(
      bone
        .getWorldQuaternion(new Q())
        .invert()
        .multiply(model.getWorldQuaternion(new Q())),
    );
    return group;
  };
  const head = frame(b.head),
    neck = frame(b.neck_01);
  const hair = fabric(elder ? 0x665b50 : 0x201b19);
  b.head.scale.set(
    woman ? 0.96 : 1.055,
    1 + (index % 4) * 0.017,
    1 + (index % 3) * 0.032,
  );
  mesh(head, sphere, hair, 0, 0.145, 0.031, 0.105, 0.091, 0.127);
  mesh(head, sphere, hair, 0, 0.082, -0.032, 0.103, 0.104, 0.068);
  if (woman) {
    mesh(head, sphere, hair, 0, 0.08, -0.115, 0.079, 0.079, 0.07);
    for (const side of [-1, 1]) {
      mesh(head, sphere, hair, side * 0.088, 0.092, 0.003, 0.023, 0.079, 0.065);
      details.push(
        mesh(
          head,
          new T.TorusGeometry(0.016, 0.003, 6, 14),
          fabric(0xd6a44b),
          side * 0.099,
          0.017,
          0.049,
          1,
          1,
          1,
        ),
      );
    }
  }
  dress(profile, rig, model, head, neck, mesh, details);

  const basket = new T.Group();
  model.add(basket);
  const wicker = fabric(0xaa7139),
    wood = fabric(0x61351e);
  mesh(
    basket,
    new T.CylinderGeometry(0.208, 0.14, 0.28, 20),
    wicker,
    0,
    0,
    0,
    1,
    1,
    1,
  );
  for (let j = 0; j < 6; j++)
    mesh(
      basket,
      new T.TorusGeometry(0.143 + j * 0.013, 0.008, 5, 20),
      wood,
      0,
      -0.13 + j * 0.053,
      0,
      1,
      1,
      1,
    ).rotation.x = Math.PI / 2;
  for (let j = 0; j < 10; j++)
    mesh(
      basket,
      sphere,
      j % 2 ? fabric(0x8d3e20) : fabric(0x8c903a),
      Math.sin(j * 2.4) * 0.12,
      0.136 + (j % 3) * 0.03,
      Math.cos(j * 2.4) * 0.12,
      0.063,
      0.058,
      0.065,
    );
  const tool = new T.Group();
  model.add(tool);
  const stick = mesh(tool, rod, wood, 0, 0, 0, 0.015, 1.46, 0.015),
    bristles = mesh(
      tool,
      new T.CylinderGeometry(0.038, 0.123, 0.33, 12),
      wicker,
      0,
      -0.74,
      0,
      1,
      1,
      1,
    );
  const up = new V(0, 1, 0),
    right = new V(1, 0, 0),
    left = new V(),
    hand = new V();
  function point(bone, end, x, y, z, w) {
    bone.getWorldPosition(p);
    current.copy(end.getWorldPosition(current)).sub(p).normalize();
    target.set(x, y, z).normalize().applyQuaternion(base);
    inv.copy(bone.parent.getWorldQuaternion(inv)).invert();
    bone.quaternion.premultiply(
      new Q()
        .identity()
        .slerp(
          new Q().setFromUnitVectors(
            current.applyQuaternion(inv),
            target.applyQuaternion(inv),
          ),
          w,
        ),
    );
  }
  function rotate(bone, dir, amount) {
    inv.copy(bone.parent.getWorldQuaternion(inv)).invert();
    axis.copy(dir).applyQuaternion(base).applyQuaternion(inv);
    bone.quaternion.premultiply(new Q().setFromAxisAngle(axis, amount));
  }
  const line =
    role === "Tara" || role === "Bir"
      ? mesh(
          model,
          new T.CylinderGeometry(0.024, 0.024, 1, 8),
          wicker,
          0,
          0,
          0,
          1,
          1,
          1,
        )
      : null;
  const blended = new Map();
  let gait = 0,
    effort = 0,
    prayerTime = 0,
    previous = "idle",
    lastPose = [];
  return function animate(dt, t, speed, work, distance, pot, bridge,speech=0) {
    for(const part of speechParts){const i=part.morphTargetDictionary.speech;part.morphTargetInfluences[i]=T.MathUtils.damp(part.morphTargetInfluences[i]||0,speech,20,dt);}
    for (const [bone, q] of lastPose) bone.quaternion.copy(q);
    lastPose.length = 0;
    gait = T.MathUtils.damp(gait, Math.min(1, speed / 1.05), 10, dt);
    walk.setEffectiveWeight(gait);
    idle.setEffectiveWeight(1 - gait);
    walk.timeScale = Math.max(0.65, speed / (1.48 * size));
    mixer.update(dt);
    for (const bone of [
      b.spine_02,
      b.head,
      b.upperarm_l,
      b.upperarm_r,
      b.lowerarm_l,
      b.lowerarm_r,
      b.hand_l,
      b.hand_r,
    ])
      lastPose.push([bone, bone.quaternion.clone()]);
    for (const d of details)
      d.visible = distance < (d.name === "Hair" ? 10 : 14);
    model.getWorldQuaternion(base);
    if (previous !== work) {
      effort = 0;
      prayerTime = 0;
      previous = work;
    }
    effort = T.MathUtils.damp(effort, 1, 6, dt);
    if(work==="prayer") prayerTime+=dt;
    const prayer=work==="prayer", gesture=prayerGesture(prayerTime);
    const swing = Math.sin(t * 2.9),
      wave = Math.sin(t * 1.8),
      talk = work === "talk",
      sweep = work === "sweep",
      cook = work === "cook",
      haul = work === "haul",
      feeding = work === "feed",
      carry = work === "carry" || feeding,
      dance = work === "dance",
      hurt = work === "injured",
      bracing = work === "bridge" && !!bridge;
    const lean =
      (haul
        ? 0.32 + 0.21 * swing
        : sweep
          ? 0.24 + 0.08 * wave
          : feeding
            ? 0.31 + 0.075 * wave
            : cook
              ? 0.17
              : hurt
                ? 0.38
                : carry
                  ? 0.09
                  : 0) * effort;
    rotate(b.spine_02, right, lean + (elder ? 0.07 : 0));
    if (bracing) {
      const stagger=bridge.phase==="stumble"?Math.sin(Math.PI*Math.min(1,bridge.time/.29)):0;
      const localSide=new V(1,0,0).applyQuaternion(base).z*bridge.side;
      rotate(b.spine_02,new V(0,0,1),localSide*(.16*bridge.amount+.23*stagger));
      rotate(b.spine_02,right,.16*stagger+.10*bridge.amount);
      for(const [side,k] of [["l",1],["r",-1]]) {
        point(b["upperarm_"+side],b["lowerarm_"+side],k*.95,-.33+.35*stagger,.21,effort);
        point(b["lowerarm_"+side],b["hand_"+side],k*.82,-.14,.50,effort);
      }
    }
    rotate(b.head, up, prayer ? 0.018 * wave : talk ? 0.045 * wave : 0.19 * Math.sin(0.88 * t));
    rotate(b.head, right, talk ? 0.055 * Math.sin(t * 4) : lean * 0.38);
    if(prayer){
      rotate(b.spine_02,right,.33*gesture.bow);
      rotate(b.head,right,.22*gesture.bow);
      joinedHands(b,model,prayerTime,effort);
    } else if (haul) {
      for (const side of [-1, 1]) {
        const l = side > 0,
          elbow = l ? b.lowerarm_l : b.lowerarm_r;
        point(
          l ? b.upperarm_l : b.upperarm_r,
          elbow,
          side * 0.25,
          -0.72,
          0.35 + 0.6 * swing,
          effort,
        );
        point(
          elbow,
          l ? b.hand_l : b.hand_r,
          -side * 0.23,
          0.36 - 0.34 * swing,
          1,
          effort,
        );
      }
    } else if (talk || sweep || cook || carry || dance || hurt) {
      for (const side of [-1, 1]) {
        const l = side === 1,
          upper = l ? b.upperarm_l : b.upperarm_r,
          lower = l ? b.lowerarm_l : b.lowerarm_r,
          end = l ? b.hand_l : b.hand_r;
        if (!l || sweep || carry || dance || hurt) {
          point(
            upper,
            lower,
            side * (dance ? 0.87 : 0.17),
            dance ? -0.35 + 0.22 * swing : -1,
            carry
              ? 0.48
              : sweep
                ? 0.5 + 0.26 * swing
                : cook
                  ? 0.63
                  : talk
                    ? 0.31 + 0.28 * wave
                    : 0.11,
            effort,
          );
          point(
            lower,
            end,
            side * (dance ? 0.79 : carry ? -0.17 : sweep ? -0.48 : -0.21),
            dance
              ? 0.45 + 0.17 * wave
              : sweep
                ? l
                  ? 0.1
                  : -0.65
                : cook
                  ? -0.27
                  : talk
                    ? 0.15 + 0.45 * swing
                    : hurt
                      ? 0.25
                      : 0.15,
            1,
            effort,
          );
        }
      }
    }
    for (const [bone] of lastPose) {
      if (!blended.has(bone)) blended.set(bone, bone.quaternion.clone());
      const q = blended.get(bone);
      q.slerp(bone.quaternion, 1 - Math.exp(-15 * dt));
      bone.quaternion.copy(q);
    }
    if(bracing&&bridge.sample){
      bridge.contact=applyRailGrip(b,model,bridge,bridge.sample,()=>{});
      root.userData.bridgePose={phase:bridge.phase,weight:bridge.contact?.weight??0,error:bridge.contact?.contact.distanceTo(bridge.contact.target)??null};
    }else if(root.userData.bridgePose){delete root.userData.bridgePose;}
    if (line) {
      line.visible = haul;
      if (haul) {
        const handPoint = model.worldToLocal(b.hand_r.getWorldPosition(hand));
        const anchor = model.worldToLocal(
          new V(38.6, root.position.y + 1.48, role === "Bir" ? -83.28 : -80.72),
        );
        line.position.lerpVectors(handPoint, anchor, 0.5);
        axis.subVectors(anchor, handPoint);
        line.scale.y = axis.length();
        line.quaternion.setFromUnitVectors(up, axis.normalize());
      }
    }
    basket.visible = carry || bracing;
    tool.visible = sweep || cook;
    if (carry || bracing || tool.visible) {
      model.worldToLocal(b.hand_r.getWorldPosition(hand));
      model.worldToLocal(b.hand_l.getWorldPosition(left));
      if (carry || bracing) {
        basket.position.lerpVectors(hand, left, bracing ? (bridge.contact?.hand==="l"?0:1) : 0.5);
        basket.position.y += bracing ? -0.14 : 0.016;
        basket.rotation.x = feeding ? 0.94 + 0.18 * swing : 0;
      } else {
        tool.position.copy(hand);
        if (sweep) {
          axis.subVectors(left, hand).normalize();
          axis.y = Math.max(0.85, axis.y);
          axis.normalize();
          tool.position.addScaledVector(axis, -0.24);
        } else {
          const bowl = model.worldToLocal(pot.clone());
          bowl.x += 0.095 * Math.cos(2.9 * t);
          bowl.z += 0.095 * swing;
          axis.subVectors(hand, bowl);
          stick.scale.y = axis.length() + 0.19;
          axis.normalize();
        }
        tool.quaternion.setFromUnitVectors(up, axis);
        bristles.visible = sweep;
        if (sweep) stick.scale.y = 1.46;
        if (cook)
          tool.position.addScaledVector(axis, 0.19 - stick.scale.y * 0.5);
      }
    }
  };
}
