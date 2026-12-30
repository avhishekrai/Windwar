import {validBoatSave} from "./boatSave.js";
import * as T from "three";
import {metalMaterial,outdoorPBR} from "./pbrMaterials.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { noise, random } from "./land.js";
import { aim } from "./footing.js";
import { solveOarGrip, rowingInputs, strokeAngles, palmInHand } from "./rowingGrip.js";
const V = T.Vector3,
  tau = Math.PI * 2;
export function timber() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d"),
    r = random(881),
    pixels = ctx.createImageData(1024, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 1024; x++) {
      const v = y + 9 * noise(x * 0.28, y, 53) + 3 * noise(x * 0.12, y, 17);
      const grain = Math.sin(v * 1.13 + noise(x * 0.075, y, 12) * 5);
      const a =
        185 +
        noise(x * 0.08, v, 7) * 40 +
        grain * 13 +
        r() * 20 +
        noise(x * 0.15, v, 2) * 22;
      pixels.data.set([a, a * 0.66, a * 0.377, 255], 4 * (x + y * 1024));
    }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 180; i++) {
    ctx.strokeStyle = r() < 0.5 ? "#421e0a30" : "#fae2bc33";
    const x = r() * 1024,
      y = r() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 + r() * 142, y + r() * 1.4);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return outdoorPBR(new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.012,
    side: T.DoubleSide,
    roughness: 0.76, metalness:0,
    vertexColors: true,
  }),"timber");
}
function build() {
  const root = new T.Group(),
    wood = timber(),
    r = random(1968);
  const brass = metalMaterial(0xb58a49,{roughness:.84,metalness:.92});
  const rope = new T.MeshStandardMaterial({ color: 0xb9a27f, roughness: 1 });
  const parts = new Map();
  function add(g, mat = wood, color = 0xffffff) {
    if (g.index) g = g.toNonIndexed();
    if (mat === wood) {
      const c = new T.Color(color),
        data = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
      g.setAttribute("color", new T.BufferAttribute(data, 3));
    }
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(g);
  }
  function mesh(parent, g, m) {
    const obj = new T.Mesh(g, m);
    obj.castShadow = obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  function box(x, y, z, w, h, d, color, mat = wood) {
    const g = new RoundedBoxGeometry(w, h, d, 1, 0.009);
    if (d > w) {
      const a = g.attributes.uv;
      for (let i = 0; i < a.count; i++) a.setXY(i, a.getY(i), a.getX(i));
    }
    add(g.translate(x, y, z), mat, color);
  }
  function tube(points, width, mat, color) {
    const curve = new T.CatmullRomCurve3(points);
    add(
      new T.TubeGeometry(curve, Math.max(8, points.length * 2), width, 7),
      mat,
      color,
    );
  }
  // Loft each strake between elliptical sections. The ends rise toward the stems.
  const section = (s, h, side, extra = 0) => {
    const width =
      (0.02 + 0.81 * Math.pow(Math.max(0, 1 - s * s), 0.76)) * (1 + s * 0.075);
    return new V(
      side * (width * Math.sin(h * 1.33) + extra),
      -0.29 + 0.756 * (1 - Math.cos(h * 1.42)) + 0.234 * s ** 4,
      2.18 * s,
    );
  };
  for (let side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      let points = [],
        uv = [],
        index = [];
      for (let i = 0; i <= 48; i++) {
        const s = i / 24 - 1;
        for (let j = 0; j < 3; j++) {
          const h = (k + [0, 0.08, 1.007][j]) / 8;
          points.push(
            ...section(s, h, side, j === 1 ? 0.014 : 0.001).toArray(),
          );
          uv.push(i / 48, (k % 4) * 0.25 + j * 0.115);
          if (i && j) {
            const b = i * 3 + j;
            index.push(b - 4, b - 3, b, b - 4, b, b - 1);
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      add(
        g,
        wood,
        k === 6 ? 0x396c70 : new T.Color().setScalar(0.57 + 0.38 * r()),
      );
    }
    for (const h of [0.82, 1]) {
      const path = Array.from({ length: 25 }, (_, i) =>
        section(i / 12 - 1, h, side, 0.006),
      );
      tube(path, h === 1 ? 0.043 : 0.014, wood, h === 1 ? 0xffe1a5 : 0xffecd0);
    }
    for (let i = -8; i <= 8; i++) {
      const v = section(i / 9, 0.93, side, 0.011);
      add(new T.SphereGeometry(0.013, 7, 5).translate(...v.toArray()), brass);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const s = i / 6;
    const rib = Array.from({ length: 21 }, (_, j) =>
      section(s, Math.abs(j - 10) * 0.098, Math.sign(j - 10), -0.021),
    );
    tube(rib, 0.026, wood, 0xa88465);
  }
  for (let s of [-1, 1]) box(0, 0.238, 2.168 * s, 0.065, 0.62, 0.071, 0x946544);
  for (let i = -3; i <= 3; i++)
    box(
      i * 0.102,
      -0.096,
      0,
      0.098,
      0.038,
      3.23 - 0.12 * Math.abs(i),
      0xbf9477,
    );
  for (const z of [-1.23, 0, 1.24]) {
    const w = 1.53 * (1 - (z / 2.18) ** 2) ** 0.76;
    for (let i = -1; i <= 1; i++) {
      box(0, 0.235, z + i * 0.117, w, 0.05, 0.114, 0xffdda9);
      for (let s of [-1, 1])
        add(
          new T.SphereGeometry(0.012, 8, 5).translate(
            s * (w / 2 - 0.073),
            0.26,
            z + i * 0.117,
          ),
          brass,
        );
    }
  }
  // Bow painter and cleat
  const coil = [];
  for (let i = 0; i < 160; i++) {
    const a = i * 0.29,
      d = 0.045 + i * 0.00086;
    coil.push(
      new V(
        Math.cos(a) * d - 0.16,
        0.284 + i * 0.00012,
        -1.23 + Math.sin(a) * d * 0.69,
      ),
    );
  }
  tube(coil, 0.011, rope);
  tube(
    [
      coil.at(-1),
      new V(-0.27, 0.33, -1.42),
      new V(-0.22, 0.1, -1.7),
      new V(0, 0.49, -2.08),
    ],
    0.012,
    rope,
  );
  box(0, 0.501, -2.08, 0.22, 0.038, 0.065, 0xffffff, brass);
  const oars = [];
  for (let sign of [-1, 1]) {
    const oar = new T.Group();
    oar.position.set(sign * 0.792, 0.392, 0.31);
    root.add(oar);
    oars.push(oar);
    add(
      new T.TorusGeometry(0.054, 0.011, 7, 16)
        .rotateY(Math.PI / 2)
        .translate(...oar.position.toArray()),
      brass,
    );
    add(
      new T.CylinderGeometry(0.014, 0.02, 0.18, 8).translate(
        sign * 0.792,
        0.32,
        0.31,
      ),
      brass,
    );
    const shaft = new T.CylinderGeometry(0.027, 0.036, 1.69, 12)
      .rotateZ(Math.PI / 2)
      .translate(sign * 0.235, 0, 0);
    const blade = new RoundedBoxGeometry(
      0.65,
      0.042,
      0.145,
      3,
      0.018,
    ).translate(sign * 1.352, 0, 0);
    const grip = new T.CylinderGeometry(0.034, 0.034, 0.17, 12)
      .rotateZ(Math.PI / 2)
      .translate(sign * -0.531, 0, 0);
    const pieces = [shaft, blade, grip].map((g, i) => {
      if (g.index) g = g.toNonIndexed();
      const c = new T.Color([0xffe1aa, 0xc38a57, 0x583d29][i]),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let j = 0; j < a.length; j += 3) c.toArray(a, j);
      g.setAttribute("color", new T.BufferAttribute(a, 3));
      return g;
    });
    mesh(oar, mergeGeometries(pieces), wood);
  }
  for (let [m, gs] of parts) mesh(root, mergeGeometries(gs), m);
  return { root, oars };
}
export function rowboat(world, hero) {
  const { root, oars } = build();
  world.scene.add(root);
  root.position.set(0, 0, -122.5);
  let yaw = 0,
    phase = 0,
    speed = 0,
    oarDrive = [0,0];
  const clear = (x, z, a) => {
        for (let dz of [-2, -1, 0, 1, 2]) {
          const u = x + Math.sin(a) * dz,
            v = z + Math.cos(a) * dz;
          if (
            world.sample(u, v).h > -0.39 ||
            world.blocked(u, -0.27, v, Math.abs(dz) === 2 ? 0.25 : 0.79, 0.85)
          )
            return false;
        }
        return true;
      };
  const boat = {
    root,
    aboard: false,
    snapshot(){return {version:1,x:root.position.x,z:root.position.z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),aboard:boat.aboard};},
    restore(v){if(!validBoatSave(v)||!clear(v.x,v.z,v.yaw))return false;root.position.set(v.x,0,v.z);yaw=v.yaw;root.rotation.set(0,yaw,0);speed=phase=0;oarDrive=[0,0];boat.aboard=false;root.updateMatrixWorld(true);return true;},
    canBoard(p) {
      return (
        Math.hypot(p.x - root.position.x, p.z - root.position.z) < 3.85 &&
        p.y > -2.3
      );
    },
    yaw: () => yaw,
    rowingPower: (i) => i===0||i===1?Math.abs(oarDrive[i]):Math.max(...oarDrive.map(Math.abs)),
    oarDrive: i=>oarDrive[i],
    oarGripPosition(i,out=new V()){return oars[i].localToWorld(out.set((i?1:-1)*-.531,0,0));},
    gripError(i){const side=i?"l":"r";return hero.boneByName["hand_"+side].localToWorld(palmInHand(side)).distanceTo(boat.oarGripPosition(i));},
    surfaceHeightAt(x,z,t){return world.waterSurface?.heightAt(x,z,t)||0;},
    oarBladePosition(i, out = new V()) {
      return oars[i].localToWorld(out.set((i ? 1 : -1) * 1.48, 0, 0));
    },
    exit() {
      for (let [x, z] of [
        [1.47, 0],
        [-1.47, 0],
        [0, 2.9],
        [0, -2.9],
      ]) {
        const v = root.localToWorld(new V(x, 0, z)),
          h = Math.max(-1.38, world.sample(v.x, v.z).h);
        if (!world.blocked(v.x, h + 0.2, v.z, 0.33, 1.5)) return v.setY(h);
      }
    },
    update(dt, t, keys, photo) {
      const active=boat.aboard&&!photo,commands=rowingInputs(keys,active);
      for(let i=0;i<2;i++)oarDrive[i]=T.MathUtils.damp(oarDrive[i],commands[i],7,dt);
      if(!boat.aboard)oarDrive[0]=oarDrive[1]=0;
      const effort=Math.max(Math.abs(oarDrive[0]),Math.abs(oarDrive[1]));
      if(effort>.012)phase+=dt*3.55;
      const thrust=(oarDrive[0]+oarDrive[1])*.5;
      const steer=oarDrive[1]-oarDrive[0];
      const next=yaw+steer*dt*1.18;
      if (Math.abs(steer)>.001 && clear(root.position.x, root.position.z, next)) yaw = next;
      speed = T.MathUtils.damp(
        speed,
        thrust * 1.15 * (2.72 + 0.43 * Math.sin(phase)),
        Math.abs(thrust)>.01 ? 1.65 : 2.9,
        dt,
      );
      if (!boat.aboard || Math.abs(speed) < 0.001) speed = 0;
      const x = root.position.x - Math.sin(yaw) * speed * dt,
        z = root.position.z - Math.cos(yaw) * speed * dt;
      if (speed && clear(x, z, yaw)) {
        root.position.x = x;
        root.position.z = z;
      } else speed = 0;
      // Sample the same Sierra spectrum used by the rendered lake.
      if(world.waterSurface){
        const wave=world.waterSurface.buoyancy(root.position.x,root.position.z,yaw,t);
        root.position.y=T.MathUtils.damp(root.position.y,wave.heave,12,dt);
        root.rotation.set(T.MathUtils.damp(root.rotation.x,wave.pitch,10,dt),yaw,
          T.MathUtils.damp(root.rotation.z,wave.roll,10,dt),"YXZ");
      }else{
        root.position.y=.036*Math.sin(t+x*.24+z*.12)+.017*Math.cos(t*1.8+z*.6);
        root.rotation.set(.018*Math.sin(t*1.3),yaw,.026*Math.sin(t*1.74+.45),"YXZ");
      }
      for(let i=0;i<2;i++)oars[i].rotation.set(...strokeAngles(i,phase,oarDrive[i]),"YZX");
      root.updateMatrixWorld(true);
    },
    pose() {
      const b = hero.boneByName;
      hero.root.position.copy(root.position);
      hero.root.quaternion.copy(root.quaternion);
      b.pelvis.position.set(0, 0.37, 0);
      hero.root.updateMatrixWorld(true);
      const goal = (x, y, z) => root.localToWorld(new V(x, y, z));
      for (let i = 0; i < 2; i++) {
        const side = i ? "_l" : "_r",
          s = i ? 1 : -1;
        const joint = (n) => b[n + side];
        aim(joint("thigh"), joint("calf"), goal(s * 0.15, 0.389, 0.45));
        aim(joint("calf"), joint("foot"), goal(s * 0.16, 0.024, 0.624));
        aim(joint("foot"), joint("ball"), goal(s * 0.16, -0.034, 0.794));
        const handle=boat.oarGripPosition(i);
        const shaft=oars[i].localToWorld(new V(1,0,0)).sub(oars[i].localToWorld(new V())).normalize();
        solveOarGrip(b,i?"l":"r",handle,shaft,root);
      }
    },
    speed: () => speed,
  };
  return boat;
}
