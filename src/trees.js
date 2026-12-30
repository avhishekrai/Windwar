import {outdoorPBR} from "./pbrMaterials.js";
import { pine } from "./textures.js";
import * as T from "three";
import { random } from "./land.js";
import { sway } from "./material.js";
import {fractalBranches} from "./fractalBranches.js";
import {prepareMaskTexture} from "./alphaMask.js";
const V = T.Vector3,
  up = new V(0, 1, 0);
function texture(n, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  paint(canvas.getContext("2d"), random(7381));
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const wood = outdoorPBR(new T.MeshStandardMaterial({
  ...pine,
  vertexColors: true,
  normalScale: new T.Vector2(0.88, 0.88),
  aoMapIntensity: 0.72,
  metalness: 0,
  roughness: 1,
}),"bark");
sway(wood,false,true);
function spray(broad) {
  return texture(512, (c, r) => {
    function stroke(x, y, X, Y, width, color) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    }
    function twig(x, y, a, len, depth) {
      const dx = Math.sin(a),
        dy = -Math.cos(a);
      stroke(x, y, x + dx * len, y + dy * len, depth * 1.6 + 1, "#534427");
      const count = depth ? (depth === 2 ? 21 : 10) : broad ? 9 : 36;
      const shade = 19 + r() * 13;
      for (let i = 0; i < count; i++) {
        const t = (i + r()) / count,
          X = x + t * dx * len,
          Y = y + t * dy * len,
          angle = a + (i % 2 ? 1 : -1) * (0.49 + r() * 0.85) * (1 - t * 0.47);
        if (depth)
          twig(
            X,
            Y,
            angle,
            len * (0.24 + r() * 0.19) * (1 - t * 0.66),
            depth - 1,
          );
        else {
          const value = shade + 9 * t + r() * 9;
          const color =
            "hsl(" +
            (broad ? 84 + r() * 17 : 88 + r() * 19) +
            "," +
            (broad ? 39 : 26) +
            "%," +
            value +
            "%)";
          if (broad) {
            c.fillStyle = color;
            c.beginPath();
            c.ellipse(X, Y, 5 + r() * 5, 10 + r() * 8, angle, 0, Math.PI * 2);
            c.fill();
          } else {
            const L = 6 + r() * 14;
            stroke(
              X,
              Y,
              X + Math.sin(angle) * L,
              Y - Math.cos(angle) * L,
              1.6 + r() * 1.6,
              color,
            );
          }
        }
      }
    }
    twig(256, 510, 0, 463, 2);
    if (broad) {
      twig(256, 503, -0.45, 332, 2);
      twig(256, 502, 0.47, 336, 2);
    }
  });
}
const materials = [false, true].map((b) =>
  sway(
    new T.MeshLambertMaterial({
      map: prepareMaskTexture(spray(b),.32),
      alphaTest: 0.32,
      side: T.DoubleSide,
      vertexColors: true,
      emissive: 0x080b04,
    }),
  ),
);
// All dimensions below are for a ten metre tree. Each variant is shared by its instances.
function tree(type, variant, detailed) {
  const r = random(190 + type * 127 + variant * 37),
    broad = type >= 2,
    dead = type === 4;
  const group = () => ({ position: [], uv: [], color: [], indices: [] });
  const trunk = group(),
    leaves = group();
  function vertex(g, v, u, w, light) {
    g.position.push(v.x, v.y, v.z);
    g.uv.push(u, w);
    g.color.push(light, light, light);
  }
  function tube(path, radii, n, light = 1) {
    const base = trunk.position.length / 3;
    let normal = new V(1, 0, 0),
      length = 0;
    for (let i = 0; i < path.length; i++) {
      const axis = path[Math.min(i + 1, path.length - 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      if (Math.abs(axis.dot(normal)) > 0.98) normal = new V(0, 0, 1);
      const side = new V().crossVectors(axis, normal).normalize();
      normal.crossVectors(side, axis).normalize();
      if (i) length += path[i].distanceTo(path[i - 1]);
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * 2 * Math.PI,
          rad = radii[i] * (1 + 0.07 * Math.sin(3 * a + i * 0.71));
        const v = path[i]
          .clone()
          .addScaledVector(normal, Math.cos(a) * rad)
          .addScaledVector(side, Math.sin(a) * rad);
        vertex(
          trunk,
          v,
          (j / n) * Math.min(1, radii[0] * 3.7),
          length * 0.65,
          light,
        );
        const k = base + i * (n + 1) + j;
        if (i && j)
          trunk.indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
  }
  function foliage(start, end, width, tilt, shade) {
    const dir = end.clone().sub(start).normalize();
    const across = new V()
      .crossVectors(dir, up)
      .normalize()
      .applyAxisAngle(dir, tilt)
      .multiplyScalar(width * 0.5);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= width * 0.112;
    const base = leaves.position.length / 3;
    for (let i = 0; i < 3; i++) {
      const v = [start, mid, end][i];
      vertex(
        leaves,
        v.clone().sub(across),
        0,
        i * 0.5,
        shade * (0.59 + i * 0.25),
      );
      vertex(
        leaves,
        v.clone().add(across),
        1,
        i * 0.5,
        shade * (0.59 + i * 0.25),
      );
      if (i) {
        const k = base + i * 2;
        leaves.indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  const bend = (r() - 0.5) * 0.54;
  const center = (y) =>
    new V(
      bend * y * 0.1 + Math.sin(y * 0.88) * 0.047,
      y,
      0.043 * Math.sin(y * 0.92),
    );
  const ys = [-0.55, 0, 0.45, 1.3, 2.5, 4, 6, 8, 9.2, 10];
  tube(
    ys.map(center),
    [0.32, 0.26, 0.194, 0.168, 0.145, 0.12, 0.09, 0.058, 0.033, 0.007],
    10,
    type === 2 ? 2.45 : 1,
  );
  const radial = (angle, len, y) =>
    new V(Math.sin(angle) * len, y, Math.cos(angle) * len);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898 + r() * 0.32;
    tube(
      [
        center(0.48),
        radial(a, 0.27, 0.1),
        radial(a + 0.19, 0.64 + r() * 0.5, -0.29),
      ],
      [0.116, 0.104, 0.02],
      5,
    );
  }
  // Distinct growth habit: irregular conifer whorls and rising broadleaf limbs.
  // The recursion is generated once per cached species/variant, not per frame.
  const count=broad?22:48;
  for(let i=0;i<count;i++){
    const ring=Math.floor(i/4),j=i%4;
    const f=broad?(i+r()*.69)/count:(ring+.25+r()*.6)/12;
    const y=(broad?2.1:1.32)+(broad?7.05:8.25)*f;
    const a=broad?i*2.4+r()*.67:ring*1.07+j*Math.PI*.5+(r()-.5)*.5;
    const len=(broad?(type===2?1.78:2.45)*Math.sin(.53+f*2.32):.25+(type===1?1.82:2.08)*(1-f)**.8)*(.72+.42*r());
    const bare=dead||(!broad&&i<8&&r()<.48);
    const rise=broad?len*(.46+r()*.58):len*(f*.54-(type===1?.34:.19)+r()*.18);
    const from=center(y),mid=from.clone().add(radial(a,len*.48,rise*.48-len*.11)),end=from.clone().add(radial(a+.12*r(),len,rise));
    const radius=(broad?.092:.046)*(1-.74*f);
    tube([from,mid,end],[radius,radius*.66,.004],5);
    const primary={start:from,mid,tip:end,angle:a,radius,order:0};
    const twigs=fractalBranches(primary,broad?(detailed?3:2):(detailed?2:1),broad,r);
    const shade=.72+f*.27+r()*.17;
    // Wood and leaf clusters follow the same recursive branch graph. Use
    // progressively smaller tubes, with two alpha-masked sprays at the tips.
    for(const b of [primary,...twigs]){
      const span=b.start.distanceTo(b.tip);
      if(b.order&&b.radius>.0026)tube([b.start,b.mid,b.tip],[b.radius,b.radius*.62,Math.max(.0015,b.radius*.16)],b.order===1?4:3,.91);
      if(bare)continue;
      const terminal=b.terminal||!twigs.some(t=>t.parent===b);
      if(broad&&!terminal&&b.order!==1)continue;
      const s=broad?b.start.clone().lerp(b.mid,.35):b.start.clone().lerp(b.mid,.2);
      const tip=b.tip.clone().add(radial(b.angle,broad?.24:.13,broad?.19:.08));
      const width=broad?Math.min(1.1,Math.max(.52,span*1.22+.33)):Math.min(1.18,Math.max(.23,span*.75+.16));
      foliage(s,tip,width,.45+r()*.45,shade);
      foliage(s,tip,width*.89,-.85-r()*.38,shade*.98);
      if(broad&&terminal&&detailed)foliage(s,tip,width*.84,1.62+r()*.32,shade);
    }
  }
  function geometry(data) {
    const g = new T.BufferGeometry();
    for (let [key, n] of [
      ["position", 3],
      ["uv", 2],
      ["color", 3],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data[key], n));
    g.setIndex(data.indices);
    g.computeVertexNormals();
    if (data === leaves) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const dir = new V(p.getX(i), 1.25, p.getZ(i)).normalize();
        g.attributes.normal.setXYZ(i, dir.x, dir.y, dir.z);
      }
    }
    return g;
  }
  return {
    wood,
    stem: geometry(trunk),
    canopy: dead ? null : geometry(leaves),
    foliage: materials[+broad],
  };
}
const models = new Map();
export function treeModel(type, v, quality=2) {
  const detailed=quality>=2;
  const key = (type * 3 + v)*2+Number(detailed);
  if (!models.has(key)) models.set(key, tree(type, v, detailed));
  return models.get(key);
}
