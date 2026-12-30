import { rockMaterial } from "./textures.js";
import {prepareMaskTexture,grassMask} from "./alphaMask.js";
import { treeModel } from "./trees.js";
import { realisticTree } from "./realisticTrees.js";
import * as T from "three";
import { random, noise, trail, hash } from "./land.js";
import { sway, grain } from "./material.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const rand = random(777);
function crown(type) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const c = canvas.getContext("2d");
  function line(x, y, u, v, w, color) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = w;
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  const bark = type === 2 ? "#c4bbab" : "#483328";
  for (let y = 1024; y > 38; y -= 4) {
    let x = 256 + Math.sin(y * 0.01) * 4;
    line(x, y, x, y - 5, 2 + y * 0.022, bark);
  }
  function branch(x, y, dx, dy, r, d) {
    let u = x + dx,
      v = y + dy;
    line(x, y, u, v, r, bark);
    if (d > 0)
      for (let k = -1; k <= 1; k++) {
        const a = Math.atan2(dy, dx) + k * (0.35 + rand() * 0.56),
          len = Math.hypot(dx, dy) * (0.52 + rand() * 0.37);
        branch(u, v, Math.cos(a) * len, Math.sin(a) * len, r * 0.68, d - 1);
      }
    else if (type !== 4)
      for (let j = 0; j < 68; j++) {
        const a = rand() * 6.28,
          f = rand() * 47;
        c.fillStyle =
          "hsl(" +
          (type === 2 ? 76 : 95) +
          ",38%," +
          (19 + rand() * 32 - v * 0.012) +
          "%)";
        c.beginPath();
        c.ellipse(
          u + f * Math.cos(a),
          v + f * Math.sin(a),
          3,
          6,
          rand() * 3,
          0,
          6.29,
        );
        c.fill();
      }
  }
  if (type >= 2) {
    c.translate(66, 88);
    c.scale(0.74, 0.85);
    for (let j = 0; j < 16; j++) {
      let y = 781 - j * 29;
      branch(
        256,
        y,
        (j % 2 ? 1 : -1) * (39 + rand() * 56),
        -49 - rand() * 51,
        8,
        3,
      );
    }
  } else
    for (let j = 0; j < 152; j++) {
      let y = 886 - j * 5.6,
        side = rand() < 0.5 ? -1 : 1,
        len = (0.22 + rand() * 0.88) * (y * 0.212 + 10) * side,
        tilt = rand() * 0.42 - 0.09;
      line(256, y, 256 + len, y + Math.abs(len) * tilt, 2, bark);
      for (let k = 0; k < Math.abs(len); k += 2) {
        let x = 256 + k * side,
          b = y + k * tilt + Math.sin(k * 0.09) * 4;
        let shade = 11 + rand() * 16 + (900 - y) * 0.009;
        for (let f = 0; f < 12; f++) {
          let t = rand() * 27 * (1 - k / (Math.abs(len) + 18));
          line(
            x,
            b,
            x + side * (rand() * 15 - 4),
            b + t * (type === 0 ? 1.2 : 0.62) - rand() * 12,
            2 + rand() * 2,
            "hsl(" +
              (type === 0 ? 109 : 130) +
              ",29%," +
              (shade + rand() * 9) +
              "%)",
          );
        }
      }
    }
  let t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const plane = new T.PlaneGeometry(0.57, 1, 1, 2).translate(0, 0.5, 0);
const crossed = mergeGeometries([plane, plane.clone().rotateY(Math.PI / 2)]);
const leaves = Array.from({ length: 5 }, (_, i) =>
  sway(
    new T.MeshLambertMaterial({
      map: prepareMaskTexture(crown(i),.39),
      alphaTest: 0.39,
      side: T.DoubleSide,
      emissive: 0x080902,
    }),
  ),
);
const bark = grain();
bark.repeat.set(5, 1);
const wood = new T.MeshStandardMaterial({
  color: 0x594130,
  roughness: 1,
  bumpMap: bark,
  bumpScale: 0.14,
});
const limb = new T.CylinderGeometry(0.019, 0.075, 1.7, 5)
  .translate(0, 0.8, 0)
  .rotateZ(1.78);
const twig = limb.clone().scale(0.68, 0.42, 0.6).translate(0, 0.096, 0);
const cap = new T.SphereGeometry(0.093, 8, 4, 0, 6.283, 0, 1.72).translate(
  0,
  0.14,
  0,
);
const stem = new T.CylinderGeometry(0.024, 0.033, 0.15, 5).translate(
  0,
  0.075,
  0,
);
const forestMat = new T.MeshLambertMaterial({ side: T.DoubleSide });
const fernParts = [];
for (let i = 0; i < 7; i++)
  for (let j = 0; j < 8; j++) {
    const t = j / 8;
    fernParts.push(
      new T.PlaneGeometry(0.15 * (1 - t * 0.69), 0.055)
        .rotateX(-1.17 + t * 0.79)
        .translate(0, 0.39 * Math.sin(t * 2.57) + 0.05, t * 0.49)
        .rotateY(i * 0.898),
    );
  }
const fern = mergeGeometries(fernParts);
function rockGeometry(detail, smoothSurface=false){
  const geometry=new T.IcosahedronGeometry(1,detail), p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const s=1+.25*noise(x+z,y,.61)+.1*noise(x,y+z,.19);
    p.setXYZ(i,x*s,Math.min(.69,y*s*.86),z*s*.82);
  }
  geometry.computeVertexNormals();
  if(smoothSurface){
    // Duplicated triangle/UV vertices must displace in the same direction.
    // Average their normals by spatial position without welding texture seams.
    const normals=geometry.attributes.normal, shared=new Map(), keys=[];
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(",");
      keys.push(key);
      if(!shared.has(key))shared.set(key,new T.Vector3());
      shared.get(key).add(new T.Vector3().fromBufferAttribute(normals,i));
    }
    for(const v of shared.values())v.normalize();
    keys.forEach((key,i)=>{const v=shared.get(key);normals.setXYZ(i,v.x,v.y,v.z);});
  }
  return geometry;
}
const rock=rockGeometry(2), detailedRock=rockGeometry(5,true);
export const granite=rockMaterial(0xe8ddd1), detailedGranite=rockMaterial(0xe8ddd1,.14);
const tint = new T.Color();
export function batch(parent, g, mat, rows, shadow = true) {
  if (!rows.length) return;
  if(rows[0][8]!=null){
    g=g.clone();
    g.setAttribute("meadowReach",new T.InstancedBufferAttribute(Float32Array.from(rows,row=>row[8]),1));
    g.userData.meadowPatch=true;
  }
  let obj = new T.InstancedMesh(g, mat, rows.length);
  obj.matrixAutoUpdate=false;obj.updateMatrix();
  // All vegetation instances use Y-axis rotation and independent scale.
  // Write their column-major transforms directly, without an Object3D or quaternion per blade.
  const matrix=obj.instanceMatrix.array;
  rows.forEach(([x,y,z,h,a,sx=h,sz=h,color=0xffffff],i)=>{
    const k=i*16,c=Math.cos(a||0),s=Math.sin(a||0);
    matrix[k]=c*sx;matrix[k+2]=-s*sx;matrix[k+5]=h;
    matrix[k+8]=s*sz;matrix[k+10]=c*sz;
    matrix[k+12]=x;matrix[k+13]=y;matrix[k+14]=z;matrix[k+15]=1;
    obj.setColorAt(i,tint.set(color));
  });
  obj.instanceMatrix.needsUpdate=true;
  if(mat.userData.windDepth)obj.customDepthMaterial=mat.userData.windDepth;
  obj.castShadow = shadow;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
export function grove(parent, { trees, rocks, l }, quality) {
  const solid = [],
    rows = [];
  for (const [x, y, z, h, a, type, frame] of trees) {
    if (
      !frame &&
      hash(Math.floor(x * 10), Math.floor(z * 10)) >
        [0.46, 0.7, 0.82, 0.92][quality]
    )
      continue;
    const tone = hash(Math.floor(x), Math.floor(z));
    // Both imported broadleaf variants are visible near the starting trail.
    const species = frame && type===1 && Math.abs(x)>10 ? (x<0?2:3) : type;
    rows.push({ x, y, z, h, a, type: l >= 2 ? 0 : species, tone });
    if (l <= 1) solid.push([x, y, z, h * (species===2||species===3?.031:.018), h]);
  }
  const reliefDetail=quality>=2&&l===0;
  batch(parent, reliefDetail?detailedRock:rock, reliefDetail?detailedGranite:granite, rocks, l < 2);
  for (let [x, y, z, h] of rocks)
    if (h > 0.36) solid.push([x, y - h * 0.4, z, h * 0.85, h * 1.1]);
  let last = "",
    previous;
  function refresh(px, pz) {
    const near = [],
      far = leaves.map(() => []),
      radius = [27, 38, 44, 52][quality],
      detailedRadius = [16, 20, 24, 28][quality];
    for (let i = 0; i < rows.length; i++) {
      const { x, y, z, h, a, type, tone } = rows[i];
      const d2=(x-px)**2+(z-pz)**2;
      if (l === 0 && d2 < radius * radius) {
        const imported=(type===2||type===3) && tone<.68 && d2<detailedRadius*detailedRadius && realisticTree(type);
        near.push([i, imported || null]);
      }
      else
        far[type].push([
          x,
          y - 0.22,
          z,
          h,
          a,
          h * (0.89 + tone * 0.27),
          h,
          new T.Color().setScalar(0.7 + tone * 0.64),
        ]);
    }
    const signature = near.map(([i,model])=>i+(model?"r":"p")).join(",");
    if (previous && last === signature) return;
    last = signature;
    if (previous) remove(previous);
    previous = new T.Group();previous.matrixAutoUpdate=false;previous.updateMatrix();
    parent.add(previous);
    far.forEach((list, i) =>
      batch(previous, crossed, leaves[i], list, l === 0),
    );
    const groups = new Map();
    for (const [i, imported] of near) {
      const { x, y, z, h, a, type, tone } = rows[i],
        model = imported || treeModel(type, Math.floor(tone * 3),quality);
      if (!groups.has(model)) groups.set(model, []);
      const width = h * 0.1 * (0.9 + tone * 0.24) * (imported?.67:1);
      groups
        .get(model)
        .push([
          x,
          y,
          z,
          h * 0.1,
          a,
          width,
          width,
          new T.Color().setScalar(imported?.86+tone*.22:0.75 + tone * 0.54),
        ]);
    }
    for (let [model, list] of groups) {
      batch(previous, model.stem, model.wood, list);
      if (model.canopy) batch(previous, model.canopy, model.foliage, list);
    }
  }
  return { solid, refresh: l === 0 ? refresh : null, init: refresh };
}
const blades = [], bladeUV=[],
  colors = [];
for (let k = 0; k < 10; k++) {
  let a = rand() * 6.28,
    x = rand() * 0.27 - 0.13,
    z = rand() * 0.27 - 0.13,
    h = 0.39 + rand() * 0.64,
    u = 0.022 * Math.cos(a),
    v = 0.022 * Math.sin(a);
  blades.push(x - u, 0, z - v, x + u, 0, z + v, x + v * 6, h, z - u * 6);
  colors.push(0.25, 0.29, 0.12, 0.39, 0.39, 0.19, 1, 0.98, 0.57);
  bladeUV.push(0,0,1,0,.5,1);
}
const tuft = new T.BufferGeometry();
tuft.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
tuft.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
tuft.setAttribute("uv",new T.Float32BufferAttribute(bladeUV,2));
tuft.computeVertexNormals();
const green = sway(
  new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    emissive: 0x121302,
    map: grassMask(), alphaTest:.4, transparent:false, depthWrite:true,
  }),
  true,
);
const petals = mergeGeometries(
  Array.from({ length: 6 }, (_, k) =>
    new T.SphereGeometry(0.057, 5, 3)
      .scale(0.6, 0.3, 1)
      .translate(0, 1, 0.064)
      .rotateY(k * 1.047),
  ),
);
const stalk = new T.CylinderGeometry(0.006, 0.008, 1, 3).translate(0, 0.5, 0);
const stems = sway(new T.MeshLambertMaterial({ color: 0x647631 }), true);
const bloom = sway(new T.MeshLambertMaterial({ side: T.DoubleSide }), true);
const newCap = new T.MeshLambertMaterial({ color: 0xaa5536 });
// Generate one row per yield so traversal never rebuilds tens of thousands of blades in one frame.
export function* meadowWork(scene, X, Z, ground, q, exclude = ()=>false) {
  let group = new T.Group(),
    grass = [],
    flowers = [],
    stones = [],
    fungi = [],
    fronds = [],
    sticks = [],
    shrubs = [];
  const count = [9, 17, 23, 28][q];
  for (let row = Z - 26; row < Z + 26; row += 2) {
    for (let colX = X - 26; colX < X + 26; colX += 2) {
      const r = random((hash(row, colX) * 1e8) | 0);
      const d = Math.hypot(row - Z, colX - X);
      if (d > 27) continue;
      const density = count * (d < 15 ? 5 : d < 20 ? 2 : 1);
      for (let i = 0; i < density; i++) {
        let a = r() * 6.28,
          x = colX + r() * 2,
          z = row + r() * 2;
        if (exclude(x,z,.42)) continue;
        let { h, slope } = ground(x, z);
        if (h < 1 || slope > 0.83 || h > 380) continue;
        let f = noise(x, z, 3),
          b = Math.abs(x - trail(z)) + f * 0.73;
        if (Math.abs(z+82)<1.65 && Math.abs(x-49)<35) continue;
        if (b < 0.99) {
          if (i % 19 === 0)
            stones.push([x, h, z, 0.012 + r() * 0.033, a, 0.053, 0.049]);
          continue;
        }
        if (!(x>-10 && x<24 && z< -7 && z> -39) && i === 0 && b > 2.1 && noise(x, z, 124) > 0.09) {
          if (f > 0.17 && !exclude(x,z,.57))
            fronds.push([x, h - 0.03, z, 0.6 + r(), a, 0.9, 0.9, 0x508336]);
          if (f < -0.24 && !exclude(x,z,.74)) sticks.push([x, h, z, 1, a]);
          if (f > 0.29) fungi.push([x, h, z, 0.7 + r() * 0.52, a]);
          if (f > 0.09 && r() < 0.29 && !exclude(x,z,.96))
            shrubs.push([x, h - 0.31, z, 1 + r() * 1.4, a, 2.86, 2.86]);
        }
        let size =
          (0.13 + r() * 0.32) * (0.92 + f) * Math.min(1, (b - 0.94) * 2.3);
        const col = new T.Color().setHSL(
          0.194 + noise(x, z, 9) * 0.084 + r() * 0.037,
          0.45,
          0.31 + r() * 0.19,
        );
        const reach=(i<count?18:i<count*2?12:7)-Math.abs(Math.sin(a))*1.2;
        grass.push([x, h - 0.033, z, size, a, 1, 1, col,reach]);
        if (r() < 0.048 && f > 0.01)
          flowers.push([
            x,
            h,
            z,
            size * 0.99,
            a,
            0.55,
            0.55,
            f > 0.25 ? 0xb89aff : r() < 0.46 ? 0xffbf2b : 0xfff8db,reach,
          ]);
      }
    }
    yield;
  }
  batch(group, twig, wood, sticks, false);
  batch(group, cap, newCap, fungi, false);
  batch(group, stem, forestMat, fungi, false);
  batch(group, fern, forestMat, fronds, false);
  batch(group, crossed, leaves[3], shrubs, false);
  batch(
    group,
    stalk,
    stems,
    flowers.map(t=>[...t.slice(0,7),0xffffff,t[8]]),
    false,
  );
  yield;
  batch(group, tuft, green, grass, false);
  yield;
  batch(group, petals, bloom, flowers, false);
  batch(group, rock, granite, stones, false);
  group.matrixAutoUpdate=false;group.updateMatrix();
  // Keep tiny decorative vegetation out of the separate mirror render.
  group.traverse(o=>{if(o.isMesh)o.layers.set(1);});
  scene.add(group);
  return group;
}
export function meadow(scene,X,Z,ground,q,exclude){
  const work=meadowWork(scene,X,Z,ground,q,exclude);
  let next;do{next=work.next()}while(!next.done);return next.value;
}
export function remove(group) {
  group.removeFromParent();
  group.traverse((o) => {
    if (o.isInstancedMesh) {if(o.geometry.userData.meadowPatch)o.geometry.dispose();o.dispose();}
    else if (o.geometry) o.geometry.dispose();
  });
}
