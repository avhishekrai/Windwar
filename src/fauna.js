import {ranges,forestSite,wolfHollow} from "./valleyMap.js";
import {inTrekRegion} from "./gokyoRoute.js";
import { createBear } from "./bear.js";
import { createWolf } from "./wolf.js";
import { createDeer } from "./deer.js";
import { createBoar } from "./boar.js";
import { predator } from "./predators.js";
import { hunt, coordinate } from "./hunt.js";
import {initializeNeeds,createFamily,tickFamily,childPosition} from "./ecosystem.js";
import {animalExposure,animalFireVisuals} from "./animalFire.js";
import {fleeFire} from "./fireDanger.js";
import { steer, decide, species } from "./wildlifeAI.js";
import { woodland } from "./woodland.js";
import { stagMaterial, stagUV, rack } from "./stag.js";
import {
  createImpactRig,
  recordPart,
  intersectAnimals,
  impact,
  followShafts,
  collapse,
} from "./animalImpact.js";
import { pelage } from "./surfaceDetail.js";
import {disposeHitMarks} from "./hitEffects.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random, waterLevel, tile, height } from "./land.js";
const V = T.Vector3,
  tau = 2 * Math.PI;
// Build articulated animals in local metres, facing positive X.
function anatomy(kind, mat) {
  const fox = kind === 2,
    coat = fox ? 0xbe5724 : kind ? 0x98643c : 0x93603d,
    dark = fox ? 0x412617 : 0x543622,
    cream = 0xffebce,
    black = 0x1d1513;
  let pieces = [],
    region = "body";
  function part(g, c, shade = false) {
    const a = g.attributes.position,
      colors = [],
      base = new T.Color(c);
    g.computeBoundingBox();
    for (let i = 0; i < a.count; i++) {
      const h =
        (a.getY(i) - g.boundingBox.min.y) /
        (g.boundingBox.max.y - g.boundingBox.min.y);
      const col = base.clone().multiplyScalar(1.12 - 0.42 * h);
      if (shade) col.lerp(new T.Color(cream), Math.max(0, 1 - h * 4) * 0.88);
      const x = a.getX(i),
        y = a.getY(i),
        z = Math.abs(a.getZ(i));
      // Project in joint space so the coat flows continuously over overlapping shapes.
      const scale = region === "head" ? 1.6 : region === "leg" ? 1.25 : 1;
      g.attributes.uv.setXY(
        i,
        0.5 + scale * (x * 0.53 + z * 0.22),
        0.43 + scale * (y * 0.95 + z * 0.16),
      );
      if (c === coat) {
        const back = region === "body" || region === "tail";
        if (back) {
          col.multiplyScalar(
            1.28 - 0.61 * T.MathUtils.smoothstep(y, 0.09, 0.3),
          );
          if (fox)
            col.lerp(
              new T.Color(dark),
              0.42 *
                Math.exp(-((x - 0.35) ** 2) / 0.018) *
                Math.max(0, y + 0.33),
            );
        }
        if (region === "head" && x > 0.12 && y < 0)
          col.lerp(new T.Color(cream), Math.min(0.7, -y * 5));
        if (region === "leg")
          col.multiplyScalar(
            1.25 - 0.7 * T.MathUtils.smoothstep(-y, 0.07, 0.39),
          );
      }
      if (kind < 2) stagUV(g, i, region, x, y, z, h, c === coat, col);
      else col.multiplyScalar(c === black ? 1 : 1.42);
      colors.push(...col.toArray());
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    pieces.push(g);
  }
  function oval(x, y, z, a, b, d, c, angle = 0, shade = false, tilt = 0) {
    part(
      new T.SphereGeometry(1, 16, 10)
        .scale(a, b, d)
        .rotateZ(angle)
        .rotateX(tilt)
        .translate(x, y, z),
      c,
      shade,
    );
  }
  // Smooth anatomical cross sections along the spine, from rump to brisket.
  function profile(rows, color, shade = true) {
    const at = (column) =>
      new T.CatmullRomCurve3(
        rows.map((row) => new V(row[0], row[column], 0)),
        false,
        "catmullrom",
        0.36,
      );
    const mid = at(1),
      height = at(2),
      width = at(3);
    const g = new T.SphereGeometry(1, 24, 36);
    const a = g.attributes.position;
    for (let j = 0; j <= 36; j++) {
      const t = 1 - j / 36,
        center = mid.getPoint(t),
        h = height.getPoint(t).y,
        w = width.getPoint(t).y;
      for (let i = 0; i <= 24; i++) {
        const phi = (i * tau) / 24;
        a.setXYZ(
          j * 25 + i,
          center.x,
          center.y + h * Math.cos(phi),
          w * Math.sin(phi),
        );
      }
    }
    g.computeVertexNormals();
    part(g, color, shade);
  }
  function ear(sign, inside) {
    const g = new T.SphereGeometry(1, 14, 14),
      a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const h = a.getY(i),
        taper = (1 - h * (fox ? 0.78 : 0.46)) * (inside ? 0.73 : 1);
      a.setXYZ(
        i,
        a.getX(i) * 0.052 * taper,
        h * (inside ? 0.124 : 0.164),
        a.getZ(i) * 0.084 * taper,
      );
    }
    g.computeVertexNormals();
    g.rotateZ(fox ? 0.12 : 0.47)
      .rotateX(sign * (fox ? 0.32 : 0.96))
      .translate(
        inside ? 0.006 : -0.034,
        fox ? 0.201 : 0.147,
        sign * (fox ? 0.099 : 0.181),
      );
    part(g, inside ? (fox ? 0xe8c3a4 : 0xc59b80) : fox ? black : coat);
  }
  function stick(a, b, r, s, c) {
    const p = new V(...a),
      q = new V(...b),
      axis = q.clone().sub(p);
    const g = new T.CylinderGeometry(s, r, axis.length(), 9);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), axis.normalize()),
    );
    part(g.translate(...p.lerp(q, 0.5).toArray()), c);
  }
  function joint() {
    const mesh = new T.InstancedMesh(mergeGeometries(pieces), mat, 96);
    pieces.forEach((g) => g.dispose());
    pieces = [];
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    return mesh;
  }
  if (kind >= 5) return predator(kind === 6, oval, stick, profile, joint);
  if (kind >= 3) return woodland(kind === 3, oval, stick, joint);
  profile(
    [
      [-0.726, 0.065, 0, 0],
      [-0.692, 0.047, 0.158, 0.133],
      [-0.59, 0.033, 0.259, 0.204],
      [-0.46, 0.027, 0.295, 0.239],
      [-0.29, 0.039, 0.263, 0.214],
      [-0.14, 0.016, fox ? 0.216 : 0.272, 0.205],
      [0.07, -0.009, fox ? 0.23 : 0.309, 0.234],
      [0.28, -0.008, 0.33, 0.244],
      [0.435, 0.005, 0.337, 0.23],
      [0.559, 0.018, 0.292, 0.189],
      [0.658, 0.02, 0.187, 0.118],
      [0.688, 0.04, 0, 0],
    ],
    coat,
  );
  if (!fox) oval(-0.658, 0.056, 0, 0.079, 0.173, 0.151, cream, -0.24);
  const body = joint();
  region = "neck";
  // Neck and skull have separate pivots so the muzzle stays low while grazing.
  const n = fox ? 0.32 : 0.56;
  profile(
    [
      [-0.09, 0, 0, 0],
      [0, 0, 0.241, 0.19],
      [n * 0.32, -0.018, 0.211, 0.171],
      [n * 0.77, -0.013, 0.15, 0.112],
      [n, 0.005, 0.122, 0.098],
      [n + 0.089, 0.01, 0, 0],
    ],
    coat,
  );
  region = "bib";
  oval(n * 0.46, -0.116, 0, n * 0.63, 0.096, 0.139, fox ? cream : 0xb99370);
  const neck = joint();
  region = "head";
  profile(
    [
      [-0.127, 0.012, 0, 0],
      [-0.08, 0.015, 0.115, 0.104],
      [0.022, 0.008, 0.16, 0.137],
      [0.118, 0.008, 0.147, 0.129],
      [0.186, -0.01, 0.116, 0.101],
      [0.251, -0.042, 0.086, 0.079],
      [0.345, -0.076, fox ? 0.049 : 0.069, fox ? 0.045 : 0.066],
      [0.393, -0.088, 0, 0],
    ],
    coat,
  );
  oval(0.264, -0.116, 0, 0.129, 0.036, 0.066, cream, -0.23);
  region = "nose";
  oval(0.384, -0.086, 0, 0.042, 0.044, 0.067, black, -0.19);
  region = "head";
  for (const s of [-1, 1]) {
    oval(0.155, 0.03, s * 0.101, 0.048, 0.034, 0.019, 0xd8b994, 0.28);
    oval(0.162, 0.031, s * 0.119, 0.032, 0.023, 0.018, black, 0.22);
    oval(0.171, 0.04, s * 0.134, 0.006, 0.006, 0.004, cream);
    region = "ear";
    ear(s, false);
    ear(s, true);
    region = "head";
    oval(0.151, 0.06, s * 0.105, 0.041, 0.008, 0.011, dark, 0.18);
    oval(
      0.158,
      0.03,
      s * 0.131,
      0.019,
      0.017,
      0.007,
      fox ? 0xac651a : 0x654327,
    );
    oval(0.162, 0.03, s * 0.136, 0.014, 0.011, 0.005, black);
    oval(0.168, 0.036, s * 0.142, 0.004, 0.004, 0.003, 0xfff7de);
    oval(0.403, -0.079, s * 0.045, 0.014, 0.009, 0.013, 0x070606, 0.35);
    stick(
      [0.24, -0.104, s * 0.064],
      [0.379, -0.121, s * 0.046],
      0.003,
      0.004,
      dark,
    );
    if (fox) oval(0.071, -0.054, s * 0.105, 0.132, 0.061, 0.041, cream, -0.33);
    if (kind === 0) rack(s, (g) => pieces.push(g));
  }
  const head = joint();
  region = "tail";
  oval(-0.116, -0.05, 0, 0.168, 0.079, 0.072, fox ? coat : cream, 0.55);
  if (fox) {
    oval(-0.427, -0.18, 0, 0.437, 0.149, 0.141, coat, 0.31, true);
    oval(-0.799, -0.265, 0, 0.171, 0.09, 0.09, cream, 0.04);
  }
  const tail = joint();
  region = "leg";
  const legs = [];
  for (const back of [false, true]) {
    const dx = back ? 0.135 : -0.048;
    oval(
      dx * 0.42,
      -0.117,
      0,
      back ? 0.17 : 0.123,
      0.28,
      0.102,
      coat,
      back ? 0.34 : -0.16,
    );
    stick([0, -0.11, 0], [dx, -0.4, 0], 0.106, 0.054, coat);
    const hock = back ? -0.106 : 0.015;
    region = "cannon";
    stick([dx, -0.378, 0], [hock, -0.59, 0], 0.061, 0.043, fox ? black : dark);
    oval(hock, -0.59, 0, 0.051, 0.061, 0.047, dark);
    const thigh = joint();
    region = "cannon";
    stick([0, 0, 0], [0.028, -0.292, 0], 0.039, 0.023, fox ? black : 0x795339);
    region = "leg";
    oval(0.024, -0.294, 0, 0.041, 0.046, 0.039, dark);
    for (const digit of fox ? [-1.5, -0.5, 0.5, 1.5] : [-1, 1])
      oval(
        0.066,
        -0.322,
        digit * (fox ? 0.025 : 0.021),
        fox ? 0.062 : 0.056,
        0.033,
        fox ? 0.017 : 0.02,
        black,
        -0.12,
      );
    if (!fox) oval(-0.004, -0.258, 0, 0.016, 0.024, 0.018, black);
    legs.push({ thigh, foot: joint(), hock });
  }
  return { body, neck, head, tail, legs, n };
}
export function fauna(world, bearBank, wolfBank, deerBank, boarBank) {
  const scene = world.scene,
    groups = new Map(),
    meshes = [];
  const deer = stagMaterial(pelage(false)),
    fox = pelage(true);
  const models = [0, 1, 2, 3, 4, 5].map((k) => anatomy(k, k >= 2 ? fox : deer));
  for (const m of models)
    for (const mesh of [
      m.body,
      m.head,
      m.neck,
      m.tail,
      ...(m.jaw ? [m.jaw] : []),
      ...m.legs.flatMap((l) => [l.thigh, l.foot]),
    ]) {
      meshes.push(mesh);
      scene.add(mesh);
    }
  const root = new T.Object3D(),
    piece = new T.Object3D(),
    point = new V();
  let current, partIndex;
  function draw(mesh, x, y, z, a = 0, yaw = 0, length = 1, roll = 0) {
    piece.position.set(x, y, z);
    piece.rotation.set(roll, yaw, a, "YXZ");
    piece.scale.set(1, length, 1);
    piece.updateMatrix();
    mesh.setMatrixAt(mesh.count++, piece.matrix.premultiply(root.matrix));
    recordPart(current, partIndex++, mesh, piece.matrix, piece);
  }
  function jaw(m, open) {
    if (!m.jaw) return;
    piece.position.set(0.125, -0.085, 0);
    piece.rotation.set(0, 0, -open);
    piece.scale.setScalar(1);
    piece.updateMatrix();
    piece.matrix.premultiply(current.parts[2].matrix);
    m.jaw.setMatrixAt(m.jaw.count++, piece.matrix);
    recordPart(current, partIndex++, m.jaw, piece.matrix, piece);
  }
  function safe(x, z) {
    if(world.wildlifeAllowed?.(x,z)===false)return false;
    const { h, slope } = world.sample(x, z);
    return (
      h > waterLevel(x, z) + 0.34 &&
      h < 306 &&
      slope < 0.69 &&
      !world.blocked(x, h + 0.12, z, 0.52, 1.5)
    );
  }
  let animals = [],time = 0;
  world.npcThreatAt=(p,range)=>{let nearest=null,best=range*range;for(const a of animals){if(a.kind<5||!a.hp||a.young||Math.abs(a.y-p.y)>5)continue;const d=(a.x-p.x)**2+(a.z-p.z)**2;if(d<best){best=d;nearest={x:a.x,z:a.z,kind:a.kind===5?"Wolf nearby":"Bear nearby"}}}return nearest;};
  const sleeping=new Map(),liveGame=!!world.map;
  // Habitat classification uses stable world height, not streaming LOD samples.
  // Cache deterministic availability per ecological cell, including moderate woodland.
  const habitatAnchors=new Map();
  function anchorFor(id,x,z,seed){
    if(habitatAnchors.has(id))return habitatAnchors.get(id);
    let found=null;
    for(let k=0;k<19;k++){
      const radius=k?5.0*Math.sqrt(k):0,angle=seed*.01+k*2.399963;
      const a=x+Math.cos(angle)*radius,b=z+Math.sin(angle)*radius;
      const h=height(a,b);
      if(!forestSite(a,b,h)||h<=waterLevel(a,b)+.6)continue;
      const slope=Math.hypot(height(a+.7,b)-height(a-.7,b),height(a,b+.7)-height(a,b-.7))/1.4;
      if(slope>.53)continue;
      found={x:a,z:b};break;
    }
    if(habitatAnchors.size>420)habitatAnchors.delete(habitatAnchors.keys().next().value);
    habitatAnchors.set(id,found);return found;
  }
  const stoneGeo=new T.IcosahedronGeometry(1,1),stoneMat=new T.MeshStandardMaterial({color:0x56554c,roughness:.97}),
    holeGeo=new T.SphereGeometry(1,14,8),holeMat=new T.MeshBasicMaterial({color:0x161813}),
    foodGeo=new T.IcosahedronGeometry(1,1),foodMat=new T.MeshStandardMaterial({color:0x714637,roughness:.86});
  function habitat(herd) {
    if(!liveGame||![2,3,5,6].includes(herd[0]?.kind))return;
    const f=herd.family,d=f.den,k=herd[0].kind,size=k===3?.32:k===2?.65:k===5?1:1.25;
    const g=new T.Group();g.name=k===3?"Rabbit burrow":k===2?"Fox earth":k===5?"Wolf den":"Bear den";
    g.position.set(d.x,world.sample(d.x,d.z).h+.02,d.z);g.rotation.y=f.seed*.1;g.scale.setScalar(size);
    const hole=new T.Mesh(holeGeo,holeMat);hole.scale.set(.48,.24,.11);hole.position.set(0,.14,.05);g.add(hole);
    for(let i=0;i<5;i++){const rock=new T.Mesh(stoneGeo,stoneMat),a=Math.PI*i/4;rock.position.set(Math.cos(a)*.55,.06+Math.sin(a)*.39,-.03);rock.scale.set(.32,.26,.43);rock.rotation.set(.18*i,.24*i,.31*i);rock.castShadow=rock.receiveShadow=true;g.add(rock);}
    scene.add(g);f.habitat=g;
  }
  function denSite(x,z,seed) {
    for(let i=0;i<18;i++){const a=seed*.91+i*2.4,r=4+.31*i,dx=x+Math.cos(a)*r,dz=z+Math.sin(a)*r;if(safe(dx,dz))return {x:dx,z:dz};}
    return {x,z};
  }
  function newborn(herd,mother,i,age=0){
    if(!mother||herd.length>=8||[...groups.values()].reduce((n,g)=>n+g.length,0)>94)return false;
    const f=herd.family,site=childPosition(herd,i),at= safe(site.x,site.z)?site:f.den;
    if(!safe(at.x,at.z))return false;
    const kind=mother.kind<2?1:mother.kind,scale=mother.adultScale||mother.scale,r=mother.random;
    const a=initializeNeeds({x:at.x,z:at.z,hx:f.den.x,hz:f.den.z,y:world.sample(at.x,at.z).h,
      random:random(Math.floor(r()*1e7)),scan:r()*.25,rest:0,chase:0,kind,scale:scale*(.48+.52*Math.min(1,age/160)),yaw:r()*tau,speed:0,phase:r()*tau,timer:3+r()*3,mode:"watch",turn:r()*tau,alarm:0,dip:0,rig:createImpactRig(),hp:1},r()<.5?"m":"f");
    Object.assign(a,{young:true,mother,sibling:i,ageYoung:age,adultScale:scale,hunger:.2+age*.003});
    herd.push(a);return true;
  }
  function voice(a,p,dt){
    a.voiceIn=(a.voiceIn??7)-dt;
    if(!world.wildlifeSound||!dt||Math.hypot(a.x-p.x,a.z-p.z)>35)return;
    const major=["flee","bite","swipe","warn","court","feed","carry","young"].includes(a.action);
    const event=major&&a.action!==a.lastVoiceAction&&(!a.kind||a.kind!==1);
    a.lastVoiceAction=a.action;
    if(a.voiceIn<=0&&(event||a.kind!==3&&a.kind!==1)){
      world.wildlifeSound(a.kind,event?a.action:"call",a.x,a.y,a.z,a.young===true);
      a.voiceIn=event?4+a.random()*6:18+a.random()*25;
    }
  }
  function visualCare(a){
    if(a.model){if(a.modelBaseScale===undefined){a.modelBaseScale=a.model.root.scale.x/a.scale;}a.model.root.scale.setScalar(a.modelBaseScale*a.scale);}
    if(a.action==="carry"&&a.hp&&a.rig.visible){
      if(!a.carryMesh){a.carryMesh=new T.Mesh(foodGeo,foodMat);a.carryMesh.name="Food carried to family";scene.add(a.carryMesh);}
      const object=a.model?.root.getObjectByName(a.kind===5?"jaw_01":a.kind===6?"RigHead_016":"head");
      if(object)object.getWorldPosition(point);
      else if(a.rig.parts[2]?.matrix)point.setFromMatrixPosition(a.rig.parts[2].matrix);
      else point.set(a.x,a.y+.6*a.scale,a.z);
      const fwd=object?.name==="jaw_01"?.06:.21;
      a.carryMesh.position.copy(point).addScaledVector(new V(Math.cos(a.yaw),-.11,Math.sin(a.yaw)),fwd*a.scale);
      a.carryMesh.scale.set(.16*a.scale,.09*a.scale,.12*a.scale);a.carryMesh.rotation.y=-a.yaw;a.carryMesh.visible=true;
    }else if(a.carryMesh)a.carryMesh.visible=false;
  }
  function sites(p) {
    const keep = new Set(), alpine=inTrekRegion(p.x,p.z);
    function add(id, x, z, type, seed) {
      if(alpine)return;
      const wolf = type === 5,
        bear = type === 6,
        fox = type === true,
        rabbit = type === 3,
        boar = type === 4;
      const existing=groups.get(id);
      if(existing){
        // Prevent herds disappearing as the camera crosses a tile/biome boundary.
        if(existing.length&&(Math.hypot(p.x-existing[0].hx,p.z-existing[0].hz)<112||existing.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<78)))keep.add(id);
        return;
      }
      if(Math.hypot(p.x-x,p.z-z)>105)return;
      if(!world.faunaSites){const a=anchorFor(id,x,z,seed);if(!a)return;x=a.x;z=a.z;}
      if(Math.hypot(p.x-x,p.z-z)>90)return;
      // Preserve territorial separation: nearby random anchors must not create
      // overlapping packs/dens after the habitat-search offsets.
      if(!world.faunaSites&&/^[-0-9]+,/.test(id)&&[...groups.values()].some(g=>{
        const a=g[0];if(!a)return false;
        const d=Math.hypot(a.hx-x,a.hz-z);
        return (type===5||type===6)?a.kind>=5&&d<45:d<12;
      }))return;
      // Limit nearby live populations so extra woodland coverage does not tank FPS.
      if(liveGame&&[...groups.values()].reduce((n,g)=>n+g.length,0)>=64)return;
      keep.add(id);
      const rand = random(seed),
        herd = [];
      const saved=liveGame?sleeping.get(id):null;
      for (let j = 0; j < (fox || bear ? (liveGame?2:1) : rabbit || boar ? 2 : 3); j++) {
        let a = x - j * (bear?8:2.6),
          b = z - j * (bear?5:1.47);
        if (!safe(a, b)) {
          const ax = a,
            bz = b;
          for (let k = 1; k <= 55; k++) {
            a = ax + Math.cos(k * 2.4) * 1.16 * Math.sqrt(k);
            b = bz + Math.sin(k * 2.4) * 1.16 * Math.sqrt(k);
            if (safe(a, b)) break;
          }
          if (!safe(a, b)) continue;
        }
        const animal={
          x: a,
          z: b,
          hx: a,
          hz: b,
          y: world.sample(a, b).h,
          random: random(seed + 17 + j * 1129),
          scan: rand() * 0.25,
          rest: fox ? 0.7 : 0,
          chase: 0,
          kind:
            wolf || bear ? type : rabbit ? 3 : boar ? 4 : fox ? 2 : j ? 1 : 0,
          scale: bear
            ? 1.36
            : wolf
              ? 0.91 - 0.045 * j
              : rabbit
                ? 0.31
                : boar
                  ? j
                    ? 0.75
                    : 0.94
                  : fox
                    ? 0.51
                    : j === 1
                      ? 0.88
                      : j === 2
                        ? 0.77
                        : 1.08,
          yaw: id === "ridge" ? -0.25 + j * 0.44 : rand() * tau,
          speed: 0,
          phase: rand() * tau,
          timer: 2 + rand() * 6,
          mode: j === 0 ? "watch" : "graze",
          turn: 0,
          alarm: 0,
          dip: j ? 1 : 0,
          rig: createImpactRig(),
          hp: bear ? 6 : wolf ? 3 : fox || rabbit ? 1 : 2,
        };
        initializeNeeds(animal,fox||bear?(j?"m":"f"):j?"f":"m");
        if((wolf||rabbit||boar)&&j===1)animal.sex="f";
        if(bear&&j===1)animal.visitor=true;
        animal.adultScale=animal.scale;herd.push(animal);
      }
      if(!herd.length)return;
      const den=denSite(herd[0].x,herd[0].z,seed);
      createFamily(herd,den,seed);
      if(saved){
        herd.length=0;
        for(const [j,b] of saved.members.entries()){const dead=!b.hp&&b.consumed!==0;const a={...b,random:random(seed+17+j*1129),scan:0,rest:0,chase:0,phase:rand()*tau,speed:0,timer:3,turn:b.yaw,alarm:0,dip:0,rig:createImpactRig(),voiceIn:5+rand()*8};if(dead){a.restoreDead=true;a.hp=1;}herd.push(a);}
        for(let j=0;j<herd.length;j++)herd[j].mother=herd[saved.members[j].motherIndex];
        const f=herd.family;f.den=saved.den;f.cooldown=saved.cooldown;f.foodStock=saved.foodStock;
        if(saved.pregnancy&&herd[saved.pregnancy.mother])f.pregnancy={mother:herd[saved.pregnancy.mother],time:saved.pregnancy.time};
        if(saved.court&&saved.court.pair.every(j=>herd[j]))f.court={pair:saved.court.pair.map(j=>herd[j]),time:saved.court.time};
        if(saved.meal&&herd[saved.meal.carrier])f.meal={...saved.meal,carrier:herd[saved.meal.carrier]};
        sleeping.delete(id);
      }else if(liveGame&&(id==="drum-pack"||id==="pine-pack"||id==="warren"||id==="oak"||id==="ridge"||id==="brush"||id==="honey"||rand()>.68)){
        newborn(herd,herd.find(a=>a.sex==="f")||herd[0],0,8+rand()*24);
      }
      habitat(herd);
      groups.set(id, herd);
    }
    for(const site of world.faunaSites??ranges)add(...site);
    if(world.storyPack)add("drum-pack",...wolfHollow,5,933);
    const i = Math.floor(p.x / 46),
      j = Math.floor(p.z / 46);
    for (let a = alpine?i+3:i - 2; a <= i + 2; a++)
      for (let b = j - 2; b <= j + 2; b++) {
        const seed = ((a * 73291) ^ (b * 19243)) + 55211,
          rand = random(seed);
        const x = (a + 0.2 + 0.6 * rand()) * 46,
          z = (b + 0.2 + 0.6 * rand()) * 46;
        if (!world.faunaSites && Math.hypot(x, z) > 26) {
          const key = a + "," + b,
            choice = rand();
          add(
            key,
            x,
            z,
            choice < 0.38 ? true : choice < 0.62 ? 4 : false,
            seed,
          );
          if (Math.hypot(x, z) > 52 && choice > 0.69)
            add(
              key + "hunter",
              x + 8,
              z + 7,
              choice > 0.84 ? 5 : 6,
              seed + 403,
            );
          if (choice < 0.38 || rand() < 0.29)
            add(key + "r", x + 6 + rand() * 5, z - 5, 3, seed + 987);
        }
      }
    for (const [key, herd] of groups)
      if (!keep.has(key)) {
        if(liveGame&&herd.family){
          const state=a=>({kind:a.kind,x:a.x,z:a.z,y:a.y,hx:a.hx,hz:a.hz,hp:a.restoreDead?0:a.hp,young:a.young||false,adultScale:a.adultScale,scale:a.scale,sex:a.sex,ageYoung:a.ageYoung||0,sibling:a.sibling||0,hunger:a.hunger,energy:a.energy,ageLife:a.ageLife||0,yaw:a.yaw,mode:a.mode,visitor:a.visitor||false,harvested:a.harvested||false,consumed:a.consumed,motherIndex:herd.indexOf(a.mother)});
          const f=herd.family;const pregnancy=f.pregnancy?{mother:herd.indexOf(f.pregnancy.mother),time:f.pregnancy.time}:null,court=f.court?{pair:f.court.pair.map(a=>herd.indexOf(a)),time:f.court.time}:null,meal=f.meal?{x:f.meal.x,z:f.meal.z,phase:f.meal.phase,serveAfter:f.meal.serveAfter,carrier:herd.indexOf(f.meal.carrier)}:null;
          sleeping.set(key,{den:f.den,cooldown:f.cooldown,foodStock:f.foodStock,members:herd.map(state),pregnancy,court,meal});
          if(sleeping.size>100)sleeping.delete(sleeping.keys().next().value);
          herd.family.habitat?.removeFromParent();
        }
        for (const a of herd) {
          a.carryMesh?.removeFromParent();
          disposeHitMarks(a.rig);
          a.model?.dispose();
          for (const shaft of a.rig.shafts) scene.remove(shaft.mesh);
        }
        groups.delete(key);
      }
    animals = [...groups.values()].flat();
  }
  const showFire=animalFireVisuals(scene);
  const player = { scale: 1 };
  function update(p, dt, state, quiet, day, combat) {
    Object.assign(player, {
      x: p.x,
      y: p.y,
      z: p.z,
      quiet,
      fast: state.fast && state.moving,
      hp: combat?.active && world.wildlifeAllowed?.(p.x,p.z)!==false ? 1 : 0,
      strike: combat?.strike,
      threat: "",
    });
    time += dt;
    sites(p);
    for (const m of meshes) m.count = 0;
    for (const herd of groups.values()) {
      tickFamily(herd,dt,day,(m,i)=>newborn(herd,m,i));
      if(herd.family.habitat){const d=herd.family.den;herd.family.habitat.visible=Math.hypot(d.x-p.x,d.z-p.z)<48;}
      if (herd[0]?.kind >= 5) coordinate(herd, animals, player, world, dt, day);
      const alert = herd.some(
        (a) =>
          a.hp > 0 &&
          (a.alarm > 2.9 ||
            Math.hypot(a.x - p.x, a.z - p.z) <
              (quiet
                ? 2.6
                : state.fast && state.moving
                  ? 14
                  : state.moving
                    ? 7
                    : 4)),
      );
      for (const a of herd) {
        current = a.rig;
        partIndex = 0;
        current.age += dt;
        const fox = a.kind === 2,
          d = Math.hypot(a.x - p.x, a.z - p.z),
          m = models[a.kind],
          s = a.scale;
        if (a.consumed > 0) a.consumed = Math.max(0, a.consumed - dt);
        current.visible = d <= 65 && a.consumed !== 0;
        if (!current.visible) {
          if (a.model) a.model.root.visible = false;
          if(a.carryMesh)a.carryMesh.visible=false;
          followShafts(current, dt);
          continue;
        }
        if (a.kind === 6 && !a.model) a.model = createBear(bearBank, a, scene);
        if (a.kind === 5 && wolfBank && !a.model) a.model = createWolf(wolfBank, a, scene);
        if (a.kind < 2 && deerBank && !a.model) a.model = createDeer(deerBank, a, scene);
        if (a.kind === 4 && boarBank && !a.model) a.model = createBoar(boarBank, a, scene);
        if (!a.hp) {
          if(a.carryMesh)a.carryMesh.visible=false;
          if (a.model) {
            a.model.update(dt, world);
            followShafts(current, dt);
            continue;
          }
          collapse(a, world, root, m, draw, dt);
          jaw(m, 0.08);
          followShafts(current, dt);
          continue;
        }
        const age = current.age;
        const flinch = Math.sin(Math.PI * T.MathUtils.smoothstep(age, 0, 0.28));
        const stagger =
          T.MathUtils.smoothstep(age, 0.085, 0.27) *
          (1 - T.MathUtils.smoothstep(age, 0.27, 0.57));
        // A tile can finish loading around an animal that was already here.
        if (
          !a.checked &&
          (!world.map ||
            world.map.has(
              Math.floor(a.x / tile) + "," + Math.floor(a.z / tile),
            ))
        ) {
          a.checked = true;
          if (!safe(a.x, a.z)) {
            for (let k = 1; k < 50; k++) {
              const x = a.x + Math.cos(k * 2.4) * 0.68 * Math.sqrt(k),
                z = a.z + Math.sin(k * 2.4) * 0.68 * Math.sqrt(k);
              if (safe(x, z)) {
                a.x = a.hx = x;
                a.z = a.hz = z;
                break;
              }
            }
          }
        }
        const hunter = a.kind >= 5,
          bear = a.kind === 6;
        let escape;
        if(!a.restoreDead){
          const flight=fleeFire(world,a,dt);
          const burning=(a.burn||world.fireSources?.length)&&animalExposure(world,a,dt);
          if(!a.hp)continue;
          escape=burning||flight;
        }
        const { goal, speed } = a.restoreDead?{goal:a.yaw,speed:0}:escape?escape:hunter
          ? hunt(a, herd, player, world, dt,day)
          : decide(a, herd, animals, p, alert, day, dt, world);
        if(!a.hp)continue;
        voice(a,p,dt);
        const load = a.load || 0,
          snap = a.snap || 0,
          rear = a.rear || 0,
          swipe = a.swipe || 0;
        const oldYaw = a.yaw;
        steer(
          world,
          a,
          animals,
          goal,
          speed *
            (bear
              ? T.MathUtils.smoothstep(age, 0.87, 1.18)
              : T.MathUtils.smoothstep(age, 0.18, 0.4)),
          dt,
        );
        if (a.model) {
          a.y = world.sample(a.x, a.z).h;
          if(a.modelBaseScale===undefined)a.modelBaseScale=a.model.root.scale.x/a.scale;
          a.model.root.scale.setScalar(a.modelBaseScale*a.scale);
          a.model.update(dt, world);
          visualCare(a);
          if(a.restoreDead){impact(a,1,{x:0,z:1});a.rig.age=2;a.restoreDead=false;}
          followShafts(current, dt);
          continue;
        }
        const pivot = dt ? (a.yaw - oldYaw) / dt : 0;
        a.bank = T.MathUtils.damp(
          a.bank || 0,
          T.MathUtils.clamp(pivot * 0.035, -0.18, 0.18),
          10,
          dt,
        );
        if (!a.moved) a.phase += Math.abs(pivot) * dt * 2.8;
        const vx = Math.cos(a.yaw),
          vz = Math.sin(a.yaw),
          walking = a.moved > 0,
          fleeing = speed > 3;
        const rabbit = a.kind === 3,
          boar = a.kind === 4,
          stalk = a.action === "stalk";
        const leap =
          a.action === "pounce"
            ? 1
            : rabbit && walking
              ? Math.max(0, Math.sin(a.phase))
              : 0;
        a.spring = T.MathUtils.damp(a.spring || 0, leap, 19, dt);
        a.lower = T.MathUtils.damp(a.lower || 0, stalk ? 0.14 : 0, 6, dt);
        a.y = world.sample(a.x, a.z).h;
        const slope = Math.atan(
          world.sample(a.x + vx * 0.5, a.z + vz * 0.5).h -
            world.sample(a.x - vx * 0.5, a.z - vz * 0.5).h,
        );
        const bob =
          0.025 * Math.sin(a.phase * 2) * Math.min(1, a.speed) +
          0.006 * Math.sin(time * 2.4 + a.hx);
        root.position.set(
          a.x,
          a.y +
            ((m.height ?? 0.93) +
              a.spring * (rabbit ? 0.41 : 0.39) -
              a.lower -
              load * 0.13 +
              rear * 0.224 +
              snap * (bear ? 0.04 : 0.194) +
              bob +
              0.046 * flinch -
              0.15 * stagger) *
              s,
          a.z,
        );
        root.rotation.set(
          0,
          -a.yaw,
          slope +
            rear * 0.51 +
            snap * (bear ? -0.17 : 0.115) -
            load * 0.125 +
            0.105 * flinch -
            0.13 * stagger,
          "YXZ",
        );
        root.rotateX(
          (a.fireRoll||0) -a.bank * 0.46 + current.side * (0.15 * flinch + 0.075 * stagger),
        );
        root.scale.setScalar(s);
        root.updateMatrix();
        draw(m.body, 0, 0, 0);
        const looking =
          d < (quiet ? 4 : 8) && !fleeing && !a.prey && a.action !== "feed";
        a.dip = T.MathUtils.damp(
          a.dip,
          a.action === "feed" || (!walking && !looking && ["graze","forage"].includes(a.action))
            ? 1
            : stalk
              ? 0.37
              : 0,
          3,
          dt,
        );
        const angle =
          (hunter
            ? (bear ? 0.02 : 0.38) + 0.25 * load - 0.24 * snap
            : rabbit
              ? 0.61
              : boar
                ? -0.16
                : fox
                  ? 0.43
                  : 1.03) -
          a.dip *
            (hunter ? 1.13 : rabbit ? 1.63 : boar ? 0.67 : fox ? 1.66 : 2.17) +
          0.045 * Math.sin(time * 3 + a.hx) +
          0.25 * flinch -
          0.18 * stagger;
        draw(m.neck, 0.414, 0.043, 0, angle);
        const glance = looking
          ? T.MathUtils.clamp(
              Math.atan2(
                Math.sin(a.yaw - Math.atan2(p.z - a.z, p.x - a.x)),
                Math.cos(a.yaw - Math.atan2(p.z - a.z, p.x - a.x)),
              ),
              -0.95,
              0.95,
            )
          : 0.24 * Math.sin(time * 1.6 + a.hx);
        draw(
          m.head,
          0.414 + m.n * Math.cos(angle),
          0.043 + m.n * Math.sin(angle),
          0,
          -0.16 +
            snap * 0.21 -
            rear * 0.44 -
            a.dip * (boar ? 0.43 : 1.07) +
            (boar && a.dip > 0.6 ? 0.12 * Math.sin(time * 9 + a.phase) : 0),
          (hunter && a.prey ? 0 : glance) - a.bank,
        );
        draw(
          m.tail,
          -0.625,
          0.151,
          0,
          hunter
            ? fleeing
              ? -0.25
              : 0.52
            : rabbit
              ? -0.15
              : boar
                ? 0.44
                : fox
                  ? 0.15
                  : fleeing
                    ? -0.98
                    : 0.73,
          (fox ? 0.33 : 0.12) * Math.sin(time * 3 + a.hx),
        );
        for (let j = 0; j < 4; j++) {
          const back = j >= 2,
            leg = m.legs[+back],
            x = back ? -0.437 : 0.424,
            z = (j % 2 ? 1 : -1) * (m.stance ?? 0.14);
          const phase =
            a.phase +
            (j % 2 ? (rabbit ? 0.12 : fleeing ? 0.66 : Math.PI) : 0) +
            (back ? Math.PI : 0);
          const stride = Math.min(
              1,
              ((a.moved || 0) / Math.max(dt, 0.001)) * 1.9 +
                Math.abs(pivot) * 0.045,
            ),
            swing =
              stride * Math.sin(phase) * (fleeing ? 0.72 : 0.36) +
              stagger * (back ? -0.38 : 0.68) +
              (!back
                ? (j === 0 ? 1.57 * swipe : 0.52 * rear) + snap * 0.64
                : -snap * 0.57);
          draw(leg.thigh, x, 0, z, swing);
          const hx =
              x +
              leg.hock * Math.cos(swing) +
              (m.upper ?? 0.59) * Math.sin(swing),
            hy =
              leg.hock * Math.sin(swing) - (m.upper ?? 0.59) * Math.cos(swing);
          const bend =
            swing * 0.39 +
            (j === 0 ? swipe * 0.86 : 0) -
            stagger * (back ? -0.55 : 1.1) -
            stride * Math.max(0, Math.cos(phase)) * 0.75;
          point
            .set(hx + 0.32 * Math.sin(bend), hy, z)
            .applyMatrix4(root.matrix);
          const ground = world.sample(point.x, point.z).h;
          const length = T.MathUtils.clamp(
            ((point.y - ground) / s -
              a.spring * 0.48 -
              0.11 * stride * Math.max(0, Math.cos(phase))) /
              ((m.lower ?? 0.353) * Math.max(0.65, Math.cos(bend))),
            0.65,
            1.38,
          );
          draw(
            leg.foot,
            hx,
            hy,
            z,
            bend,
            0,
            hunter && !back
              ? T.MathUtils.lerp(length, 1, Math.max(snap, rear, swipe))
              : length,
          );
        }
        jaw(
          m,
          (a.gape || 0) * 0.62 +
            (fleeing ? 0.13 : 0.024) +
            (a.action === "feed" ? 0.15 + 0.14 * Math.sin(time * 11) : 0),
        );
        visualCare(a);
        if(a.restoreDead){impact(a,1,{x:0,z:1});a.rig.age=2;a.restoreDead=false;}
        followShafts(current, dt);
      }
    }
    showFire(animals,dt);
    if (combat) combat.threat = player.threat;
    for (const m of meshes) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  function hit(origin, dir, range, damage, mesh) {
    const contact = intersectAnimals(animals, origin, dir, range);
    if (!contact) {
      for (const a of animals)
        if (
          a.hp &&
          Math.abs(origin.y - a.y) < 4 &&
          Math.hypot(origin.x - a.x, origin.z - a.z) < 4
        )
          a.alarm = 3.8;
      return;
    }
    const a = contact.animal;
    if([...groups.values()].some(g=>Math.hypot(a.x-g.family.den.x,a.z-g.family.den.z)<9))world.denHit?.();
    impact(a, damage, dir, mesh, contact);
    if (a.kind >= 5) a.provoked = 10;
    for (const other of animals)
      if (Math.hypot(other.x - a.x, other.z - a.z) < 12) other.alarm = 3.8;
    return { fatal: !a.hp, species: a.kind === 2 ? "Fox" : species[a.kind] };
  }
  function sightDistance(origin, dir) {
    return intersectAnimals(animals, origin, dir, 65)?.distance ?? Infinity;
  }
  function fallen(p) {
    let closest,
      range = 2.35;
    for (const a of animals) {
      if (
        a.hp ||
        !a.rig.visible ||
        a.rig.age < 1.55 ||
        (a.harvested && !a.rig.shafts.length)
      )
        continue;
      const center = a.rig.parts[0].matrix.elements;
      const d = Math.hypot(p.x - center[12], p.z - center[14]);
      if (
        d < range &&
        Math.abs(p.y - a.rig.parts[0].matrix.elements[13]) < 1.6
      ) {
        closest = a;
        range = d;
      }
    }
    return closest;
  }
  return { update, hit, sightDistance, fallen, snapshot:()=>[...groups.values()].map(g=>({den:g.family.den,food:g.family.foodStock,animals:g.map(a=>({kind:a.kind,young:!!a.young,action:a.action,hunger:a.hunger,energy:a.energy,scale:a.scale,x:a.x,z:a.z,hp:a.hp,visible:!!a.rig.visible}))})) };
}
