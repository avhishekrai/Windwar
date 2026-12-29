import {modelBuffer} from "./modelBuffer.js";
import { swimmingClips } from "./swimming.js";
import {naturalJumpClips} from "./jumpMotion.js";
import {importedJumpClips} from "./suppliedJump.js";
import {loadMainVisual} from "./mainCharacter.js";
import {installRowingCurl} from "./rowingGrip.js";
import { hikerMaps, refineHikerGeometry, attachReferenceGear } from "./hikerAppearance.js";
const BACKPACK_TEXTURES = {
  baseColor: "/BACKPACK-baseColor.jpeg",
  normal: "/BACKPACK-normal.jpeg",
  orm: "/BACKPACK-orm.jpeg",
};
const BODY_TEXTURES = {
  baseColor: "/BODY-baseColor.jpeg",
  normal: "/BODY-normal.jpeg",
};
const EYE_TEXTURES = {
  baseColor: "/EYE-baseColor.jpeg",
  normal: "/EYE-normal.jpeg",
  ao: "/EYE-ao.jpeg",
};
const BROW_TEXTURES = {
  baseColor: "/BROW-baseColor.jpeg",
  opacity: "/BROW-opacity.jpeg",
  normal: "/BROW-normal.jpeg",
};
const GLOVES_TEXTURES = {
  baseColor: "/GLOVES-baseColor.jpeg",
  normal: "/GLOVES-normal.jpeg",
  orm: "/GLOVES-orm.jpeg",
};
const HAIR_TEXTURES = {
  baseColor: "/HAIR-baseColor.jpeg",
  alpha: "/HAIR-alpha.jpeg",
  normal: "/HAIR-normal.jpeg",
};
const JACKET_TEXTURES = {
  baseColor: "/JACKET-baseColor.jpeg",
  normal: "/JACKET-normal.jpeg",
  orm: "/JACKET-orm.jpeg",
};
const JEANS_TEXTURES = {
  baseColor: "/JEANS-baseColor.jpeg",
  normal: "/JEANS-normal.jpeg",
  orm: "/JEANS-orm.jpeg",
};
const MOUTH_TEXTURES = {
  baseColor: "/MOUTH-baseColor.jpeg",
  normal: "/MOUTH-normal.jpeg",
  orm: "/MOUTH-orm.jpeg",
};
const SHOES_TEXTURES = {
  baseColor: "/SHOES-baseColor.jpeg",
  normal: "/SHOES-normal.jpeg",
  orm: "/SHOES-orm.jpeg",
};
import * as THREE from "three";
async function readAsset(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error(url + " " + response.status);
  return modelBuffer(response);
}
function buildMaterialForPart(partName) {
  const loader = new THREE.TextureLoader();
  const colorMap = url => { const map = loader.load(hikerMaps[url] || url); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy=8; return map; };
  const makePBR = function (tex, opts) {
    const baseMap = colorMap(tex.baseColor),
      normalMap = loader.load(tex.normal),
      ormMap = loader.load(tex.orm);
    baseMap.anisotropy = 8;
    normalMap.anisotropy = 4;
    ormMap.anisotropy = 4;
    return new THREE.MeshPhysicalMaterial({
      color: opts.tint ?? 0xffffff,
      map: baseMap,
      sheen: opts.sheen || 0,
      sheenColor: new THREE.Color(opts.sheenColor ?? 0xb6b0a1),
      sheenRoughness: .9,
      clearcoat: opts.coat || 0,
      clearcoatRoughness: .62,
      normalMap: normalMap,
      normalScale: new THREE.Vector2(opts.nScale || 1.0, opts.nScale || 1.0),
      aoMap: ormMap,
      aoMapIntensity: opts.ao || 0.85,
      roughnessMap: ormMap,
      roughness: opts.rough !== undefined ? opts.rough : 1.0,
      metalnessMap: ormMap,
      metalness: opts.metal !== undefined ? opts.metal : 0.08,
      side: THREE.DoubleSide,
    });
  };
  if (partName === "Backpack" && BACKPACK_TEXTURES)
    return makePBR(BACKPACK_TEXTURES, { tint:0xffffff,nScale:1.05,ao:.95,sheen:.34,sheenColor:0x777957 });
  if (partName === "Gloves" && GLOVES_TEXTURES)
    return makePBR(GLOVES_TEXTURES, { tint:0xb6b4a8,nScale:1.15,metal:.025,coat:.07 });
  if (partName === "Jacket" && JACKET_TEXTURES)
    return makePBR(JACKET_TEXTURES, { tint:0xffffff,nScale:.85,rough:.98,metal:.015,sheen:.30,sheenColor:0x505052 });
  if (partName === "Jeans" && JEANS_TEXTURES)
    return makePBR(JEANS_TEXTURES, { tint:0xffffff,nScale:.88,metal:.015,sheen:.24,sheenColor:0x48484a });
  if (partName === "Shoes" && SHOES_TEXTURES)
    return makePBR(SHOES_TEXTURES, { tint:0xffffff,nScale:1.04,metal:.035,coat:.05 });
  if (partName === "Mouth1" && MOUTH_TEXTURES)
    return makePBR(MOUTH_TEXTURES, {
      nScale: 0.8,
      ao: 0.75,
      rough: 0.85,
      metal: 0.05,
    });
  if (partName === "Body3" && BODY_TEXTURES) {
    return new THREE.MeshStandardMaterial({
      color: 0xe9ded4,
      map: colorMap(BODY_TEXTURES.baseColor),
      normalMap: loader.load(BODY_TEXTURES.normal),
      normalScale: new THREE.Vector2(.82, .82),
      roughness: 0.56,
      metalness: 0,
      side: THREE.DoubleSide,
    });
  }
  if (partName === "Eye" && EYE_TEXTURES) {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap(EYE_TEXTURES.baseColor),
      normalMap: loader.load(EYE_TEXTURES.normal),
      normalScale: new THREE.Vector2(0.7, 0.7),
      aoMap: loader.load(EYE_TEXTURES.ao),
      aoMapIntensity: 0.65,
      roughness: 0.10,
      metalness: 0,
      side: THREE.DoubleSide,
    });
  }
  if ((partName === "Eyebrows" || partName === "Eyeleash") && BROW_TEXTURES) {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap(BROW_TEXTURES.baseColor),
      alphaMap: loader.load(BROW_TEXTURES.opacity),
      normalMap: loader.load(BROW_TEXTURES.normal),
      normalScale: new THREE.Vector2(0.8, 0.8),
      transparent: true,
      alphaTest: 0.28,
      depthWrite: true,
      roughness: 0.65,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
  }
  if (partName === "Hair" && HAIR_TEXTURES) {
    return new THREE.MeshStandardMaterial({
      color: 0x534d47,
      map: colorMap(HAIR_TEXTURES.baseColor),
      alphaMap: loader.load(HAIR_TEXTURES.alpha),
      normalMap: loader.load(HAIR_TEXTURES.normal),
      normalScale: new THREE.Vector2(1.0, 1.0),
      transparent: true,
      alphaTest: 0.25,
      depthWrite: true,
      roughness: 0.58,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xcccccc,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
}
export async function loadHero(options={}) {
  const characterSlot = new THREE.Group(),
    clips = {};
  const ab = await readAsset("/rig.bin");
  const dv = new DataView(ab);
  const headerLen = dv.getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(ab, 4, headerLen)),
  );
  const vmin = header.min,
    span = header.span;
  let offset = 4 + headerLen;

  const characterModel = new THREE.Group();
  const bones = [],
    boneByName = {};
  for (let i = 0; i < header.bones.length; i++) {
    const bm = header.bones[i],
      bone = new THREE.Bone();
    bone.name = bm.n;
    bone.position.set(bm.t[0], bm.t[1], bm.t[2]);
    bone.quaternion.set(bm.q[0], bm.q[1], bm.q[2], bm.q[3]);
    bones.push(bone);
    boneByName[bm.n] = bone;
  }
  for (let i = 0; i < header.bones.length; i++) {
    const pidx = header.bones[i].p;
    if (pidx >= 0) bones[pidx].add(bones[i]);
    else characterModel.add(bones[i]);
  }
  // Bind skeleton strictly at Identity world transform so boneInverses have zero offset/rotation distortion
  const savedSlotPos = characterSlot.position.clone();
  const savedSlotRotY = characterSlot.rotation.y;
  characterSlot.position.set(0, 0, 0);
  characterSlot.rotation.set(0, 0, 0);
  characterSlot.add(characterModel);
  characterSlot.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(bones);
  let rowingSkin=null;

  for (let i = 0; i < header.parts.length; i++) {
    const part = header.parts[i],
      nv = part.nv,
      nt = part.nt;
    const qVerts = new Uint16Array(ab.slice(offset, offset + nv * 6));
    offset += nv * 6;
    const positions = new Float32Array(nv * 3);
    for (let k = 0; k < nv; k++) {
      const j = k * 3;
      positions[j] = vmin[0] + (qVerts[j] / 65535) * span[0];
      positions[j + 1] = vmin[1] + (qVerts[j + 1] / 65535) * span[1];
      positions[j + 2] = vmin[2] + (qVerts[j + 2] / 65535) * span[2];
    }
    const indices = new Uint16Array(ab.slice(offset, offset + nt * 6));
    offset += nt * 6;
    const qUvs = new Uint16Array(ab.slice(offset, offset + nv * 4));
    offset += nv * 4;
    const uvs = new Float32Array(nv * 2);
    for (let k = 0; k < nv * 2; k++) uvs[k] = qUvs[k] / 65535;
    const skinIndices = new Uint8Array(ab.slice(offset, offset + nv * 4));
    offset += nv * 4;
    const qSW = new Uint8Array(ab.slice(offset, offset + nv * 4));
    offset += nv * 4;
    const skinWeights = new Float32Array(nv * 4);
    for (let k = 0; k < nv * 4; k++) skinWeights[k] = qSW[k] / 255;

    refineHikerGeometry(part.n,positions);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute("uv2", new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute(
      "skinIndex",
      new THREE.Uint8BufferAttribute(skinIndices, 4),
    );
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeights, 4));
    geo.computeVertexNormals();
    if(part.n==="Body3")installRowingCurl(geo,bones,boneByName);

    // Legacy mesh is only used for invisible rig/morph calculations.
    const partMat = new THREE.MeshBasicMaterial({visible:false});

    const mesh = new THREE.SkinnedMesh(geo, partMat);
    mesh.name = part.n;
    if(part.n==="Body3")rowingSkin=mesh;
    // Skin geometry already includes the hands; use bare hands as in the reference.
    // The old meshes remain as hidden rig/morph helpers only.
    mesh.visible=false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    characterModel.add(mesh);
    mesh.updateMatrixWorld(true);
    mesh.bind(skeleton);
  }

  const visual=await loadMainVisual(boneByName,characterModel,options);

  // Restore characterSlot world position & rotation after clean Identity bind
  characterSlot.position.copy(savedSlotPos);
  characterSlot.rotation.y = savedSlotRotY;
  characterSlot.updateMatrixWorld(true);

  {
    const animAb = await readAsset("/motion.bin");
    const animDv = new DataView(animAb);
    const animHeaderLen = animDv.getUint32(0, true);
    const animHeader = JSON.parse(
      new TextDecoder().decode(new Uint8Array(animAb, 4, animHeaderLen)),
    );
    let aOff = 4 + animHeaderLen;
    const numBones = bones.length;
    for (let ci = 0; ci < animHeader.clips.length; ci++) {
      const cm = animHeader.clips[ci],
        nf = cm.nf,
        dur = cm.dur;
      const ppos = new Float32Array(animAb.slice(aOff, aOff + nf * 12));
      aOff += nf * 12;
      const qAll = new Int16Array(animAb.slice(aOff, aOff + nf * numBones * 8));
      aOff += nf * numBones * 8;
      const quats = [];
      for (let bi = 0; bi < numBones; bi++) {
        const qVals = new Float32Array(nf * 4);
        for (let f = 0; f < nf; f++) {
          const sb = (f * numBones + bi) * 4,
            db = f * 4;
          const x = qAll[sb] / 32767,
            y = qAll[sb + 1] / 32767,
            z = qAll[sb + 2] / 32767,
            w = qAll[sb + 3] / 32767;
          const len = Math.hypot(x, y, z, w) || 1;
          qVals[db] = x / len;
          qVals[db + 1] = y / len;
          qVals[db + 2] = z / len;
          qVals[db + 3] = w / len;
        }
        quats.push(qVals);
      }
      registerClip(cm.n, cm.n, dur, nf, ppos, quats);
    }
  }
  function registerClip(key, label, duration, n, positions, rotations) {
    const times = Array.from({ length: n }, (_, i) => (duration * i) / (n - 1));
    clips[key] = new THREE.AnimationClip(label, duration, [
      new THREE.VectorKeyframeTrack("pelvis.position", times, positions),
      ...bones.map(
        (bone, i) =>
          new THREE.QuaternionKeyframeTrack(
            bone.name + ".quaternion",
            times,
            rotations[i],
          ),
      ),
    ]);
  }
  Object.assign(clips, swimmingClips(bones),naturalJumpClips(bones,clips.idle));
  Object.assign(clips,importedJumpClips(bones,clips.idle,visual,clips));
  const mixer = new THREE.AnimationMixer(characterModel);
  let current, glanceRest=null;
  const glanceBones=[boneByName.neck_01,boneByName.head];
  function restoreLook(){ if(glanceRest){glanceBones.forEach((b,i)=>b.quaternion.copy(glanceRest[i]));glanceRest=null;} }
  function applyLook(yaw,pitch){
    restoreLook();
    if(Math.abs(yaw)+Math.abs(pitch)<.001)return;
    glanceRest=glanceBones.map(b=>b.quaternion.clone());
    const right=new THREE.Vector3(1,0,0).applyQuaternion(characterSlot.quaternion);
    for(let i=0;i<glanceBones.length;i++){
      const b=glanceBones[i],weight=i?.38:.62,parent=b.parent.getWorldQuaternion(new THREE.Quaternion());
      const glance=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw*weight).multiply(new THREE.Quaternion().setFromAxisAngle(right,pitch*weight));
      b.quaternion.premultiply(parent.clone().invert().multiply(glance).multiply(parent));
    }
  }
  function animate(name, dt, speed = 1) {
    restoreLook();
    const action = mixer.clipAction(clips[name]);
    if (action !== current) {
      const jumping=name.startsWith("jump_");
      const fade = jumping ? .055 : current?.getClip().name.startsWith("jump_")?.085:["crawl", "tread", "submerged"].includes(name) ? .32 : .105;
      const gaitNames=["walk","run","crouch_fwd_l"];
      const phase=current&&gaitNames.includes(current.getClip().name)&&gaitNames.includes(name)
        ?(current.time/current.getClip().duration)%1:null;
      current?.fadeOut(fade);
      action.reset();if(jumping){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;}action.fadeIn(fade).play();
      // All three cyclic clips begin with the same leading foot. Match phase
      // when shifting between them instead of restarting mid-step.
      if(phase!==null)action.time=phase*action.getClip().duration;
      current = action;
    }
    action.timeScale = speed;
    mixer.update(dt);
    visual.setJumpFinger?.(name,action.time/clips[name].duration);
  }
  animate("idle", 0);
  function setRowGrip(active){if(rowingSkin)rowingSkin.morphTargetInfluences[0]=active?1:0;visual.setRowGrip(active);}
  visual.sync();
  return { root: characterSlot, animate, applyLook, restoreLook, boneByName, clips,setRowGrip,visual,syncVisual:visual.sync,setVisualGrip:visual.setGrip };
}
