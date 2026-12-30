import {makeQuilt} from "./bedtime.js";
import { bedroomDuty } from "./night.js";
import * as T from "three";
import {metalMaterial} from "./pbrMaterials.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { houseMaterial, houseGeometry, surfaceUV } from "./houseMaterials.js";
import { makeFlames } from "./campFlames.js";

// Coordinates relative to the raised floor. The front door swings inward on the left.
const potX = 1.48,
  potZ = -0.18;
// A shared emissive coal bed. Dark crust breaks into glowing fissures between embers.
let emberMap;
function coalBed(parent) {
  if (!emberMap) {
    const n = 256,
      pixels = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = x / 24 + 0.11 * Math.sin(y * 0.19),
          v = y / 21 + 0.09 * Math.cos(x * 0.23);
        let a = 5,
          b = 5;
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++)
          for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
            const r = Math.hypot(
              i + 0.5 + 0.36 * Math.sin(i * 42 + j * 63) - u,
              j + 0.5 + 0.37 * Math.cos(j * 37 - i * 13) - v,
            );
            if (r < a) {
              b = a;
              a = r;
            } else b = Math.min(b, r);
          }
        const k = 4 * (x + n * y),
          heat =
            Math.exp(-7 * (b - a)) * (0.8 + 0.2 * Math.sin(x * 3 + y * 77));
        pixels[k] = Math.min(255, 28 + heat * 320);
        pixels[k + 1] = 7 + heat * 125;
        pixels[k + 2] = 3 + heat * 23;
        pixels[k + 3] = 255;
      }
    emberMap = new T.DataTexture(pixels, n, n);
    emberMap.colorSpace = T.SRGBColorSpace;
    emberMap.magFilter = T.LinearFilter;
    emberMap.minFilter = T.LinearMipmapLinearFilter;
    emberMap.generateMipmaps = true;
    emberMap.needsUpdate = true;
  }
  const bed = new T.Mesh(
    new T.SphereGeometry(1, 24, 12),
    new T.MeshStandardMaterial({map:emberMap,color:0x5b3a25,emissive:0xffd2a0,emissiveMap:emberMap,emissiveIntensity:3.8,roughness:1}),
  );
  bed.name = "Glowing charcoal";
  bed.scale.set(0.65, 0.116, 0.54);
  bed.position.y = 0.025;
  parent.add(bed);
}

let template;
function furniture() {
  const room = new T.Group(),
    parts = [],
    metal = [];
  const oak = 0xc99c74,
    dark = 0x917765,
    brass = 0xeab65b,
    copper = 0xd87d49,
    iron = 0x40342e;
  function add(g, c, x, y, z, shiny = false) {
    const rgb = new Float32Array(g.attributes.position.count * 3),
      tint = new T.Color(c);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.translate(x, y, z);
    if (!shiny && g.userData.finish == null) g.userData.finish = 4;
    (shiny ? metal : parts).push(g);
  }
  function box(x, y, z, w, h, d, c = oak, kind = "wood", a = 0) {
    const g = surfaceUV(
      new T.BoxGeometry(w, h, d),
      kind,
      w,
      h,
      d,
      parts.length,
    );
    add(g.rotateY(a), c, x, y, z);
  }
  function turn(x, y, z, profile, c, shiny = true) {
    const g = new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      24,
    );
    add(g, c, x, y, z, shiny);
  }
  function ring(x, y, z, r, t, c, flat = true) {
    const g = new T.TorusGeometry(r, t, 6, 24);
    if (flat) g.rotateX(Math.PI / 2);
    add(g, c, x, y, z, true);
  }
  function cloth(x, y, z, w, h, d, c) {
    const g = new T.SphereGeometry(1, 18, 12),
      v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const soft = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.34);
      v.setXYZ(
        i,
        (soft(v.getX(i)) * w) / 2,
        (soft(v.getY(i)) * h) / 2,
        (soft(v.getZ(i)) * d) / 2,
      );
    }
    g.computeVertexNormals();
    add(g, c, x, y, z);
  }
  // Oak floor, ceiling joists and charpoy with turned feet and a striped quilt.
  for (let i = 0; i < 15; i++)
    box(
      0,
      -0.026,
      (i - 7) * 0.208,
      4.18,
      0.052,
      0.207,
      i % 3 ? 0xbd9883 : 0xb29078,
    );
  for (let i = -2; i <= 2; i++) box(i * 0.89, 2.16, 0, 0.105, 0.14, 3.08, dark);
  const bedStart = parts.length;
  for (const x of [-1.92, -1.08])
    for (const z of [-1.26, 0.48])
      turn(
        x,
        0,
        z,
        [
          [0.047, 0],
          [0.054, 0.065],
          [0.036, 0.1],
          [0.056, 0.18],
          [0.04, 0.26],
          [0.05, 0.42],
          [0, 0.44],
        ],
        0x613a25,
        false,
      );
  box(-1.5, 0.312, -0.39, 0.98, 0.145, 1.94);
  cloth(-1.5, 0.418, -0.39, 0.95, 0.138, 1.91, 0xe2cda8);
  cloth(-1.51, 0.54, -1.05, 0.69, 0.15, 0.37, 0xf9e4bd);
  for (const part of parts.slice(bedStart)) part.translate(-3.42, 0, 0.16);
  for (let i = 0; i < 15; i++)
    box(
      -3.765,
      -0.026,
      (i - 7) * 0.208,
      3.42,
      0.052,
      0.207,
      i % 3 ? 0xb98d6c : 0xc79d7f,
    );
  for (let i = 0; i < 4; i++)
    box(-2.64 - i * 0.83, 2.16, 0, 0.105, 0.14, 3.08, dark);
  // Cushioned bench beside the kitchen, and a floor runner beside the bed.
  box(-1.55, 0.244, -1.04, 1, 0.38, 0.66, dark);
  cloth(-1.55, 0.466, -1.04, 1.04, 0.12, 0.68, 0x9f3e30);
  box(-3.72, 0.007, -0.14, 0.93, 0.013, 2.18, 0x234747, "plain");
  for (let i = 0; i < 19; i++)
    box(
      -3.72,
      0.015,
      -1.12 + i * 0.11,
      0.88,
      0.003,
      i % 4 ? 0.009 : 0.038,
      i % 4 ? 0xadc3ad : 0xc38751,
      "plain",
    );
  // Woven dhaka-style runner, alternating stepped diamonds and border bands.
  box(0.02, 0.009, -0.13, 1.29, 0.017, 2.23, 0x7d2523, "plain");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      box(
        0.02 + s * (0.47 + 0.04 * i),
        0.019,
        -0.13,
        0.023,
        0.003,
        2.21,
        [0xd89c56, 0x283c40, 0xefd9a4, 0xb5753a][i],
        "plain",
      );
    for (let i = 0; i < 32; i++)
      box(
        -0.59 + i * 0.039,
        0.012,
        -0.13 + s * 1.14,
        0.019,
        0.008,
        0.058,
        0xc3a171,
        "plain",
      );
  }
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = 0; k < 3; k++) {
        const w = 0.253 - k * 0.082;
        box(
          0.02 + j * 0.327,
          0.019 + k * 0.002,
          -0.13 + i * 0.412,
          w,
          0.002,
          w,
          [0xd6984a, 0x233b43, 0xecd7a9][k],
          "plain",
          Math.PI / 4,
        );
      }
  // Low storage chest and brass pulls below an open kitchen dresser.
  box(0.19, 0.24, -1.267, 1.34, 0.46, 0.46, dark);
  box(0.19, 0.49, -1.267, 1.4, 0.064, 0.49);
  for (const x of [-0.14, 0.52]) {
    box(x, 0.264, -1.023, 0.57, 0.32, 0.04, oak);
    ring(x, 0.29, -0.984, 0.045, 0.009, brass, false);
  }
  for (const x of [-0.51, 0.89]) box(x, 1.395, -1.445, 0.065, 1.55, 0.08);
  for (const y of [0.98, 1.51, 2]) box(0.19, y, -1.338, 1.55, 0.05, 0.35, oak);
  const bowl = [
    [0, 0],
    [0.059, 0],
    [0.094, 0.045],
    [0.114, 0.095],
    [0.106, 0.098],
    [0.087, 0.052],
    [0.05, 0.01],
    [0, 0.01],
  ];
  for (let i = 0; i < 5; i++) {
    const x = -0.37 + i * 0.274;
    for (let j = 0; j <= i % 3; j++)
      turn(x, 1.006 + j * 0.035, -1.31, bowl, i % 2 ? brass : copper);
    turn(
      x,
      1.54,
      -1.35,
      [
        [0, 0],
        [0.057, 0],
        [0.073, 0.146],
        [0.066, 0.151],
        [0.06, 0.012],
        [0, 0.012],
      ],
      brass,
    );
    if (i < 3) {
      const l = x - 0.04;
      ring(l, 0.92, -1.13, 0.027, 0.005, brass, false);
      add(
        new T.CylinderGeometry(0.009, 0.009, 0.21, 8),
        brass,
        l,
        0.802,
        -1.13,
        true,
      );
      add(
        new T.SphereGeometry(0.05, 14, 10).scale(1, 1, 0.42),
        copper,
        l,
        0.677,
        -1.124,
        true,
      );
    }
  }
  // Gagri water vessels with rolled lips and a low pirka.
  for (const [x, z] of [
    [1.55, -1.12],
    [1.78, 0.9],
  ]) {
    turn(
      x,
      0,
      z,
      [
        [0, 0],
        [0.105, 0],
        [0.214, 0.16],
        [0.211, 0.27],
        [0.17, 0.33],
        [0.082, 0.38],
        [0.081, 0.444],
        [0.116, 0.461],
        [0.097, 0.471],
        [0.068, 0.44],
        [0.067, 0.39],
      ],
      copper,
    );
    for (const y of [0.175, 0.206, 0.252]) ring(x, y, z, 0.213, 0.005, brass);
  }
  box(1.34, 0.209, 1.08, 0.55, 0.058, 0.31);
  for (const x of [1.145, 1.535]) box(x, 0.09, 1.08, 0.064, 0.18, 0.28, dark);
  // Chulo, blackened flue, firewood and a round-bottomed cooking pot.
  box(1.945, 1.18, potZ, 0.24, 2.22, 0.82, 0x72645c, "stone");
  box(1.69, 1.88, potZ, 0.58, 0.64, 0.55, 0x918276, "stone");
  add(
    new T.CylinderGeometry(0.34, 0.53, 0.33, 4)
      .rotateY(Math.PI / 4)
      .scale(1.05, 1, 1.24),
    0x43372e,
    1.65,
    1.52,
    potZ,
  );
  box(1.65, 1.34, potZ, 0.84, 0.06, 0.98, 0x332e2a, "plain");
  // Stone mortar and hardwood pestle on the work surface.
  turn(
    0.59,
    0.522,
    -1.25,
    [
      [0, 0],
      [0.086, 0],
      [0.124, 0.136],
      [0.09, 0.14],
      [0.055, 0.04],
      [0, 0.04],
    ],
    0x645752,
    false,
  );
  add(
    new T.CylinderGeometry(0.021, 0.031, 0.245, 12).rotateZ(-0.42),
    0x754329,
    0.639,
    0.697,
    -1.25,
  );
  box(potX, 0.073, potZ, 1, 0.14, 0.89, 0xa39687, "stone");
  for (const s of [-1, 1])
    box(potX, 0.257, potZ + s * 0.286, 0.69, 0.31, 0.2, 0xffd1ad, "plaster");
  for (let i = -1; i <= 1; i++)
    add(
      new T.CylinderGeometry(0.043, 0.052, 0.71, 9)
        .rotateZ(Math.PI / 2)
        .rotateY(i * 0.22),
      0x563323,
      1.24,
      0.19,
      potZ + i * 0.078,
    );
  turn(
    potX,
    0.395,
    potZ,
    [
      [0, 0],
      [0.154, 0.016],
      [0.239, 0.118],
      [0.24, 0.17],
      [0.194, 0.247],
      [0.221, 0.265],
      [0.211, 0.28],
      [0.181, 0.257],
      [0.216, 0.165],
      [0.18, 0.054],
      [0, 0.045],
    ],
    iron,
  );
  ring(potX, 0.661, potZ, 0.216, 0.012, brass);
  add(
    new T.CylinderGeometry(0.199, 0.197, 0.014, 24),
    0xb35e26,
    potX,
    0.608,
    potZ,
  );
  for (const s of [-1, 1])
    ring(potX, 0.58, potZ + s * 0.23, 0.061, 0.012, iron, false);
  const solid = new T.Mesh(houseGeometry(parts), houseMaterial());
  const utensils = new T.Mesh(
    mergeGeometries(metal),
    metalMaterial(0xffffff,{vertexColors:true,roughness:1,metalness:.88,side:T.DoubleSide}),
  );
  solid.name = "Pirka, woven mat, bed and chulo";
  utensils.name = "Gagri, brass bowls and cookware";
  for (const mesh of [solid, utensils]) {
    mesh.receiveShadow = mesh.castShadow = true;
    room.add(mesh);
  }
  // Feathered contact shadows stay anchored to furniture even at low shadow settings.
  const planes = [];
  for (const [x, y, z, w, d] of [
    [-4.9, 0.005, -0.23, 1.56, 2.55],
    [0.19, 0.005, -1.26, 2.06, 0.88],
    [1.47, 0.005, -0.18, 1.57, 1.37],
    [1.37, 0.005, 1, 1.02, 0.58],
    [1.56, 0.005, -1.14, 0.92, 0.75],
    [0.19, 0.94, -1.514, 1.95, 0.25],
    [0.19, 1.46, -1.514, 1.95, 0.25],
    [0.19, 1.96, -1.514, 1.95, 0.25],
  ]) {
    const g = new T.PlaneGeometry(w, d, 18, 14);
    if (y < 0.1) g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv,
      rgba = [];
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i) * 2 - 1,
        v = uv.getY(i) * 2 - 1;
      rgba.push(
        0.085,
        0.034,
        0.014,
        0.65 * Math.max(0, 1 - u ** 4) * Math.max(0, 1 - v * v),
      );
    }
    g.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
    planes.push(g.translate(x, y, z));
  }
  room.add(
    new T.Mesh(
      mergeGeometries(planes),
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
      }),
    ),
  );
  room.name = "Hillside interior";
  return room;
}
export function furnish(house) {
  template ??= furniture();
  const room = template.clone();
  room.position.y = 0.16;
  house.add(room);
  return room;
}
export function household(world, doors) {
  for(const d of doors){
    d.quilt=makeQuilt(d.room,-4.92,.493,-.23);
    for(const bed of d.beds)bed.quilt=makeQuilt(d.room,bed.x,.55,bed.z,true,bed.room===1);
  }
  const light = new T.PointLight(0xff9544, 0, 4.6, 1.7);
  light.name = "Chulo glow";
  world.scene.add(light);
  let time = 0, questPlayer=null, playerCanVisit=true;
  world.houseFloor = (x, z, h) => {
    for (const d of doors) {
      const u = x - d.x,
        v = z - d.z;
      if (u > -5.55 && u < 2.2 && Math.abs(v) < 1.76)
        return d.house.position.y + 0.16;
      if (
        d.beds.length &&
        u > -5.55 &&
        u < (d.beds.some((b) => b.room === 1) ? 2.2 : -2.12) &&
        v < -1.5 &&
        v > -4.9
      )
        return d.house.position.y + 0.16;
      if (u > -5.69 && u < -2.2 && v > 1.7 && v < 3.2)
        return d.house.position.y + 0.17;
      if (
        (u > -6.06 && u <= -5.69 && Math.abs(v - 2.3) < 0.52) ||
        (Math.abs(u + 4.98) < 0.53 && v >= 3.2 && v < 3.56)
      )
        return d.house.position.y + 0.08;
    }
    return h;
  };
  let yard;
  function outdoor(mesh) {
    const root = new T.Group();
    root.position.y = 0.088;
    root.scale.setScalar(0.61);
    mesh.add(root);
    coalBed(root);
    yard = { mesh, root, fx: makeFlames(root) };
    // Place flame tongues at the perimeter of the logs, below the rim.
    const { flameCenter, flameShape } = yard.fx.flames.geometry.attributes;
    for (let i = 0; i < flameCenter.count; i++) {
      const a = (i * 2 * Math.PI) / flameCenter.count;
      flameCenter.setXYZ(i, 0.51 * Math.cos(a), 0.084, 0.51 * Math.sin(a));
      flameShape.setXY(i, 0.43, 0.54 + 0.14 * Math.sin(i * 13));
    }
    root.visible = false;
  }
  function update(dt, p) {
    time += dt;
    let best = 15;
    light.intensity = 0;
    if (yard) {
      yard.root.visible = !!world.courtyardCooking && yard.mesh.visible;
      if (yard.root.visible) {
        yard.fx.update(time, true);
        best = Math.hypot(p.x - 9, p.z + 18);
        light.position.copy(yard.mesh.position);
        light.position.y += 0.31;
        light.intensity = 1.98 + 0.24 * Math.sin(time * 13);
      }
    }
    for (const d of doors) {
      const distance = Math.hypot(p.x - d.x, p.z - d.z);
      d.room.visible = distance < 19;
      d.heat = Math.max(0, d.heat - dt);
      const hot = d.room.visible && d.heat > 0;
      if (hot) {
        if (!d.fx) {
          const root = new T.Group();
          d.room.add(root);
          root.position.set(potX - 0.2, 0.198, potZ);
          root.scale.set(0.38, 0.48, 0.38);
          coalBed(root);
          d.fx = makeFlames(root);
        }
        d.fx.flames.parent.visible = true;
        d.fx.update(time, true);
        if (distance < best) {
          best = distance;
          light.position.set(d.x + 0.97, d.y + 0.51, d.z + potZ);
          light.intensity =
            (1.45 + 0.16 * Math.sin(time * 11) + 0.09 * Math.sin(time * 23)) *
            Math.min(1, d.heat);
        }
      } else if (d.fx) d.fx.flames.parent.visible = false;
    }
  }
  // Use a central aisle to keep the open leaf and furnishings clear.
  function duty(a, dt, hour, weather, story, face) {
    const d = doors.find((d) => d.beds.some((b) => b.name === a.name));
    if (!d) return;
    const bed = d.beds.find((b) => b.name === a.name);
    const questVisit=playerCanVisit&&questPlayer&&story===a.name&&Math.hypot(questPlayer.x-d.x,questPlayer.z-d.z)<14.5&&Math.abs(questPlayer.y-d.y)<4;
    a.root.userData.questWake=!!questVisit;
    const night =
      a.brain?.goal!=="flee"&&(hour >= (a.job==="shrine"?18.0:19.6) + (a.index % 4) * 0.08 || hour < 5.52 + (a.index % 4) * 0.08) && !questVisit;
    if (night && a.indoor) {
      a.bedRoute = { index: Math.min(a.indoor.stage, 2) };
      a.indoor = null;
      d.busy = false;
    }
    if (a.bedRoute || night) {
      a.root.userData.quilt=bed.quilt;
      const work = bedroomDuty(a, d, bed, dt, face, night);
      a.root.userData.retiring = !!a.bedRoute;
      if (work) return work;
    }
    if (d.owner !== a.name || a.job === "special" || a.job === "shrine") return;
    const v = a.root.position;
    const h = (hour + 24 - a.index * 0.047) % 24;
    let task =
      night || story === a.name
        ? null
        : h >= 19.5 || h < 5.25
          ? "sit"
          : h < 6.45 || h >= 17.8
            ? "cook"
            : h < 6.85 || weather > 0.8
              ? "sweep"
              : null;
    if(!night&&story!==a.name&&a.brain){
      if(a.brain.goal==="meal")task="cook";
      else if(a.brain.goal==="rest"&&a.brain.fatigue>.63&&!task)task="sit";
      else if(a.brain.goal==="shelter"&&!task)task="sit";
    }
    if(a.brain?.goal==="flee")task=null;
    if (task === "cook" && d.playerCooking) task = "sit";
    d.busy = Math.hypot(v.x - d.x - 0.72, v.z - d.z + 0.18) < 0.53;
    if (!a.indoor && !task) return;
    if (!a.indoor) a.indoor = { stage: 0 };
    const state = a.indoor;
    const changed = state.task !== task;
    state.leaving = !task;
    state.task = task;
    if (changed && state.stage === 3) {
      state.stage = 2;
      state.rising = a.work === "sit" ? 0.5 : 0;
    }
    if (state.rising > 0) {
      state.rising -= dt;
      return "idle";
    }
    const station =
      task === "sit"
        ? [-1.125, -0.94]
        : task === "cook"
          ? [0.76, potZ]
          : [0.18, 0.19];
    const [u, w] = [[0, 2.55], [0.06, 1.05], [0.11, -0.18], station][
      state.stage
    ];
    const x = d.x + u,
      z = d.z + w;
    const dist = Math.hypot(x - v.x, z - v.z);
    if (
      (state.leaving && state.stage === 0) ||
      state.stage === 1 ||
      (state.stage === 0 && dist < 0.65) ||
      (state.leaving && state.stage === 2)
    )
      d.passing = true;
    if (
      (state.stage === 1 ||
        (state.leaving && state.stage === 0 && v.z < d.z + 1.9)) &&
      d.open < 0.85
    )
      return "idle";
    if (dist > 0.045) {
      face(a, x, z, dt);
      const k = Math.min(1, (dt * 0.9) / dist);
      v.x += (x - v.x) * k;
      v.z += (z - v.z) * k;
      v.y = world.houseFloor(v.x, v.z, world.heightAt(v.x, v.z));
      return "idle";
    }
    if (state.leaving) {
      if (state.stage === 0) a.indoor = null;
      else state.stage--;
      return "idle";
    }
    if (state.stage < 3) {
      state.stage++;
      return "idle";
    }
    if (task === "cook") {
      d.heat = 18;
      a.pot ??= new T.Vector3();
      a.pot.set(d.x + potX, d.y + 0.78, d.z + potZ);
    }
    face(
      a,
      d.x + (task === "sweep" ? 0 : 1.48),
      d.z + (task === "sweep" ? 0.95 : w),
      dt,
    );
    return task==="cook"&&a.brain?.goal==="meal"&&a.brain.mealTime>7?"eat":task;
  }
  return { duty, update, outdoor, doors, setPlayer(p,canVisit=true){questPlayer=p;playerCanVisit=canVisit;} };
}
