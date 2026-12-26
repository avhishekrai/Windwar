import { villagers } from "./villagers.js";
import { shrine, worshippers } from "./shrine.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { home, ridge } from "./kirat.js";
export function valley(world, ui, audio, hero) {
  const scene = world.scene,
    objects = [],
    materials = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
    });
  const clay = 0xc89162,
    wood = 0x573728,
    stone = 0x736961,
    red = 0x913932,
    cream = 0xf0dfb9;
  const box = new T.BoxGeometry(),
    round = new T.SphereGeometry(0.5, 12, 9),
    cone = new T.CylinderGeometry(0.37, 0.5, 1, 12);
  let parts = [];
  function piece(c, x, y, z, w, h, d, rx = 0, rz = 0, shape = box) {
    const g = shape
        .clone()
        .scale(w, h, d)
        .rotateX(rx)
        .rotateZ(rz)
        .translate(x, y, z),
      col = new T.Color(c),
      data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) col.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    parts.push(g);
  }
  function place([x, z], name) {
    const obj = new T.Mesh(mergeGeometries(parts), materials);
    parts = [];
    obj.name = name;
    obj.castShadow = obj.receiveShadow = true;
    obj.position.set(x, world.heightAt(x, z), z);
    scene.add(obj);
    objects.push(obj);
    return obj;
  }
  // The first sight on the return trail is the old village threshold.
  const slate = [0x41494a, 0x505658, 0x343d42, 0x616665],
    timber = [0x553428, 0x714129, 0x8d5835];
  function masonry(x, y, z, n, rows) {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const k = (j * 13 + i * 7) % 5;
        piece(
          [0x887762, 0x685f58, 0x948674, 0x726459, 0x776f62][k],
          x + (i - (n - 1) / 2) * 0.48 + (j % 2) * 0.09,
          y + j * 0.218,
          z,
          0.467,
          0.211,
          0.42 + 0.02 * k,
          0,
          0.012 * (k - 2),
        );
      }
  }
  for (const side of [-1, 1]) {
    const x = side * 2.05;
    masonry(x, -0.52, 0, 2, 6);
    piece(wood, x, 1.83, 0, 0.34, 2.96, 0.37);
    for (const y of [0.61, 0.78, 2.65, 2.87])
      piece(red, x, y, 0, 0.42, 0.1, 0.46);
    piece(
      timber[1],
      x - side * 0.43,
      2.64,
      0,
      0.18,
      1.32,
      0.22,
      0,
      side * 0.79,
    );
    piece(0x3a8290, x, 1.96, 0.206, 0.25, 1.12, 0.023);
    for (let j = 0; j < 4; j++)
      piece(cream, x, 1.59 + j * 0.23, 0.226, 0.105, 0.105, 0.022, 0, 0.785);
    for (let i = 0; i < 5; i++)
      piece(
        slate[i % 4],
        0,
        3.76 - i * 0.116,
        side * (0.08 + i * 0.228),
        5.75,
        0.1,
        0.32,
        side * 0.46,
      );
    piece(wood, 0, 3.1, side * 0.8, 5.53, 0.16, 0.18);
    for (let j = 0; j < 2; j++) {
      const lx = side * (1.45 + j * 0.37);
      piece(wood, lx, 2.65, 0, 0.028, 0.77, 0.028);
      piece(0xc38543, lx, 2.28 - j * 0.1, 0, 0.12, 0.45, 0.12, 0, 0, cone);
    }
    world.landmarks.push([2 + x, world.heightAt(2, -11) - 1, -11, 0.42, 4]);
  }
  piece(wood, 0, 3.06, 0, 5.5, 0.32, 0.38);
  piece(0x27383e, 0, 3.83, 0, 5.97, 0.15, 0.19);
  piece(red, 0, 3.03, 0.214, 2.54, 0.32, 0.05);
  for (let i = -5; i <= 5; i++)
    piece(
      i % 2 ? cream : 0xcf913f,
      i * 0.211,
      3.03,
      0.25,
      0.125,
      0.125,
      0.03,
      0,
      0.785,
    );
  place([2, -11], "Village threshold");
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      masonry(0, -0.56, 0, 4, 5);
      place([2 + side * (3.5 + i * 1.91), -11 - i * 0.3], "Terrace wall");
    }
  // The illegal cut has a skid pile with bright end grain, wedges and measuring stakes.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4 - j; i++) {
      const x = (i - (3 - j) / 2) * 0.58,
        y = 0.2 + 0.46 * j;
      piece(wood, x, y, 0, 0.59, 4.8, 0.59, Math.PI / 2, 0, cone);
      piece(0xc89358, x, y, 2.42, 0.42, 0.04, 0.42, Math.PI / 2, 0, cone);
      piece(0x986433, x, y, 2.45, 0.23, 0.03, 0.23, Math.PI / 2, 0, cone);
    }
  place([-151, -115], "Cut alder logs");
  for (const [x, z] of [
    [-155, -117],
    [-144, -123],
    [-147, -115],
  ]) {
    piece(wood, 0, 0.59, 0, 0.095, 1.57, 0.095);
    piece(0xc2492a, 0.25, 1.28, 0, 0.55, 0.24, 0.036);
    place([x, z], "Contractor’s boundary stake");
  }
  for (const [x, z] of [
    [-17, -34],
    [-28, -39],
    [-40, -44],
    [-46, -56],
    [-40, -74],
  ]) {
    for (let i = 0; i < 4; i++)
      piece(
        stone,
        0,
        0.1 + i * 0.18,
        0,
        0.95 - i * 0.14,
        0.32,
        0.8 - i * 0.1,
        0,
        0.035 * i,
        round,
      );
    piece(wood, 0, 1.04, 0, 0.08, 1.05, 0.08);
    piece(0x398da8, 0.28, 1.38, 0, 0.69, 0.16, 0.035, 0, -0.17);
    place([x, z], "Harka’s blue trail cairn");
  }

  const residents = [
    "Aama",
    "Tara",
    "Bir",
    null,
    "Lakeside elder",
    "Sumi",
    "Nima",
    "Mira",
    "Arun",
    "Harka Baje",
  ];
  const doors = [];
  world.houseBlock = (x, y, z, r, h) =>
    doors.some((d) => {
      const u = Math.abs(x - d.x),
        v = z - d.z;
      if (
        u > 2.25 + r ||
        Math.abs(v) > 1.7 + r ||
        y + h < d.y - 1 ||
        y > d.y + 3.2
      )
        return false;
      return (
        y + h > d.y + 2.35 ||
        u > 2.06 - r ||
        v < -1.52 + r ||
        (v > 1.52 - r && (u > 0.74 - r || d.open < 0.83 || y + h > d.y + 2.15))
      );
    });
  function updateDoors(dt, p) {
    ui.doorHint = "";
    for (const d of doors) {
      const u = Math.abs(p.x - d.x),
        v = p.z - d.z,
        inside = u < 2.1 && Math.abs(v) < 1.54;
      const near = u < 1.55 && v >= 1.5 && v < 3.95 && Math.abs(p.y - d.y) < 2;
      const known = !d.owner || ui.knows?.(d.owner);
      if (near && !known)
        ui.doorHint = "Locked · Talk to " + d.owner + " first (Y)";
      d.open = T.MathUtils.damp(
        d.open,
        inside || (near && known) ? 1 : 0,
        7,
        dt,
      );
      d.hinge.rotation.y = 1.54 * d.open;
      d.hinge.visible = d.house.visible;
    }
  }
  function house(x, z) {
    piece(stone, 0, -0.98, 0, 4.6, 2, 3.5);
    piece(clay, 0, 1.2, -1.61, 4.5, 2.4, 0.18);
    piece(red, 0, 0.27, -1.63, 4.54, 0.44, 0.19);
    piece(wood, 0, 2.36, 0, 4.48, 0.08, 3.36);
    piece(wood, 1.45, 0.22, -0.48, 1.01, 0.41, 1.94);
    piece(red, 1.45, 0.47, -0.48, 1, 0.11, 1.94);
    piece(cream, 1.45, 0.57, -1.15, 0.76, 0.16, 0.42);
    piece(wood, -1.55, 0.42, -1, 0.84, 0.8, 0.8);
    piece(0xc07d52, -1.55, 0.98, -1, 0.32, 0.38, 0.32, 0, 0, cone);
    for (const j of [-1, 1]) {
      piece(clay, 2.16 * j, 1.2, 0, 0.18, 2.4, 3.4);
      piece(red, 2.18 * j, 0.27, 0, 0.18, 0.44, 3.44);
      piece(clay, 1.53 * j, 1.2, 1.61, 1.44, 2.4, 0.18);
      piece(red, 1.53 * j, 0.27, 1.63, 1.44, 0.44, 0.19);
      piece(0x41464a, 0, 2.78, j * 1, 5.35, 0.18, 2.45, j * 0.39);
      piece(wood, j * 1.38, 1.6, 1.72, 1, 0.94, 0.1);
      piece(0xffba59, j * 1.38, 1.6, 1.79, 0.82, 0.71, 0.04);
      for (let i = -1; i <= 1; i++)
        piece(wood, j * 1.38 + i * 0.21, 1.6, 1.83, 0.06, 0.78, 0.06);
    }
    // Overlapping slate courses and a timber frame anchor the houses on the slope.
    piece(wood, 0, 3.25, 0, 5.5, 0.18, 0.19);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++)
        piece(
          slate[(i + 2) % 4],
          0,
          3.24 - i * 0.128,
          side * (0.12 + i * 0.31),
          5.45,
          0.078,
          0.405,
          side * 0.39,
        );
      piece(wood, side * 2.15, 1.25, 1.72, 0.16, 2.4, 0.16);
      piece(wood, side * 0.81, 1.1, 1.73, 0.13, 2.2, 0.13);
      piece(wood, side * 1.38, 1.05, 1.83, 1.26, 0.09, 0.26);
    }
    piece(wood, 0, 2.29, 1.7, 4.62, 0.26, 0.24);
    piece(stone, 1.45, 3, 0, 0.55, 1.52, 0.56);
    const house = place([x, z], "Hillside house"),
      owner = residents[doors.length];
    for (let i = 0; i < 8; i++)
      piece(timber[i % 3], 0.093 + i * 0.186, 1.09, 0, 0.181, 2.12, 0.09);
    for (const y of [0.39, 1.73]) piece(wood, 0.74, y, 0.056, 1.47, 0.12, 0.04);
    piece(0xdfae52, 1.32, 1, 0.09, 0.105, 0.105, 0.12, 0, 0, round);
    const hinge = new T.Mesh(mergeGeometries(parts), materials);
    parts = [];
    hinge.position.set(x - 0.745, house.position.y, z + 1.66);
    hinge.name = (owner || "Abandoned hut") + " door";
    scene.add(hinge);
    doors.push({ x, z, y: house.position.y, house, owner, hinge, open: 0 });
    if (x === -5 || x === -52 || x === -73) return;
    for (let i = 0; i < 3; i++) {
      piece(0x796041, 0, -0.49, 0, 3.7, 1, 1.1);
      for (let j = 0; j < 10; j++)
        piece(
          0xa9a448,
          j * 0.34 - 1.55,
          0.22,
          0,
          0.12,
          0.45,
          0.55,
          0,
          0.1,
          cone,
        );
      place([x + 4.5, z + i * 1.14], "Millet terrace");
    }
  }
  for (const [x, z] of [
    home,
    [-4, -11],
    [17, -16],
    [-51, -49],
    [-215, -232],
    [-223, -265],
    [-246, -232],
    [-218, -187],
    [-182, -150],
    [-72, -48],
  ])
    house(x - 1, z - 4);
  world.shrine = shrine(world);
  const { person, tick } = villagers(world, ui, hero);
  for (const [pt, name, work] of [
    [home, "Aama", "sweep"],
    [[-9, -104], "Maya", "carry"],
    [[-223, -265], "Sumi", "sweep"],
    [[-246, -232], "Nima", "carry"],
    [[-218, -187], "Mira", "carry"],
    [[-182, -150], "Arun", "sweep"],
    [[-215, -232], "Lakeside elder", "sweep"],
    [[-4, -12.55], "Tara", "carry"],
    [[15, -16], "Bir", "sweep"],
  ])
    person(pt, null, name, work);
  piece(0x3a86ae, 0, 1.38, 0, 0.65, 0.11, 0.16);
  piece(wood, 0, 0.78, 0, 0.08, 1.65, 0.08);
  place([-9, -31], "Blue thread");
  const baje = person([-72, -48], 0x624239, "Harka Baje", "special"),
    spirit = person(ridge, 0x23342a, "बन झाँक्री", "special"),
    dhan = person([-52, -54], 0x435366, "Dhanraj", "special"),
    family = person([-82, -78], 0x784937, "Pema", "special");
  const circle = Array.from({ length: 8 }, (_, i) =>
    person(home, [red, 0x225454, cream, 0x644058][i % 4], "Dancer", "special"),
  );
  for (const p of worshippers) person(p.home, null, p.name, "shrine", p.portrait);
  piece(wood, 0, 0.31, 0, 0.65, 0.55, 0.32);
  piece(clay, 0, 0.45, 0.05, 0.69, 0.26, 0.35);
  for (const i of [-1, 1])
    piece(0x87bdbf, i * 0.21, 0.33, 0.04, 0.06, 0.58, 0.39);
  const bag = place([2, -9], "Harka’s satchel");
  for (let i = 0; i < 8; i++)
    piece(
      0x43352f,
      (i % 2) * 0.24,
      0.04,
      i * 0.32,
      0.14,
      0.09,
      0.28,
      0,
      0,
      round,
    );
  const prints = place([-49, -63], "Tracks"),
    more = prints.clone();
  scene.add(more);
  objects.push(more);
  more.position.set(-27, 0, -86);
  for (let i = 0; i < 6; i++)
    piece(
      0x70685e,
      Math.cos(i * 0.63) * 3,
      Math.sin(i * 0.63) * 3,
      0,
      2.8,
      3.5,
      4,
      0,
      i,
      round,
    );
  place([-155, -298], "Whiteveil grotto");
  piece(0x623c2a, 0, 0.33, 0, 1, 0.68, 0.75);
  piece(cream, 0, 0.69, 0, 0.48, 0.06, 0.38);
  place([-147, -119], "Truck ledger");
  for (let i = 0; i < 7; i++) {
    piece(wood, 0, 0, 0, 0.8, 1.2, 0.8, 0, 0, cone);
    piece(0x508ea1, 0, 0.54, 0, 0.84, 0.09, 0.84, 0, 0, cone);
    place([-145 - i * 1.9, -119 + Math.sin(i) * 4], "Marked stump");
  }
  piece(wood, 0, 0.32, 0, 0.6, 5, 0.6, 0, 1.5, cone);
  const log = place([-116, -99], "Spring blockage");
  piece(0x548994, 0, 0.08, 0, 4, 0.18, 3, 0, 0, round);
  const pool = place([-116, -99], "Restored spring");
  const trees = [];
  for (let i = 0; i < 4; i++) {
    piece(wood, 0, 0.66, 0, 0.08, 1.4, 0.08);
    piece(0x53773b, 0, 1.35, 0, 1, 1.3, 1, 0, 0, round);
    trees.push(place([-110 + i * 1.7, -95], "New alder"));
  }
  for (let i = 0; i < 3; i++) {
    piece(clay, 0, 0.33, 0, 0.8, 0.68, 0.8, 0, 0, cone);
    for (let j = 0; j < 5; j++)
      piece(
        wood,
        0,
        0.1 + j * 0.12,
        0,
        0.81 - j * 0.04,
        0.026,
        0.81 - j * 0.04,
        0,
        0,
        cone,
      );
    place([11 + i, -22], "Harvest basket");
  }
  for (let i = 0; i < 14; i++)
    piece(
      stone,
      Math.cos(i * 0.45) * 0.61,
      0.13,
      Math.sin(i * 0.45) * 0.61,
      0.52,
      0.42,
      0.52,
      0,
      0,
      round,
    );
  piece(stone, 0, -0.36, 0, 1.74, 0.78, 1.74, 0, 0, cone);
  for (const x of [-0.19, 0, 0.19]) piece(wood, x, 0.135, 0, 0.15, 0.2, 0.8);
  piece(0x29252a, 0, 0.4, 0, 0.63, 0.45, 0.63, 0, 0, round);
  piece(0x423739, 0, 0.54, 0, 0.53, 0.085, 0.53, 0, 0, rodShape());
  piece(0xc37432, 0, 0.614, 0, 0.451, 0.018, 0.451, 0, 0, rodShape());
  function rodShape() {
    return new T.CylinderGeometry(0.5, 0.5, 1, 24);
  }
  for (const side of [-1, 1])
    piece(0x373131, side * 0.32, 0.45, 0, 0.18, 0.05, 0.09);
  place([9, -18], "Communal hearth");
  const planks = [];
  for (let j = 0; j < 4; j++) {
    piece(wood, 0, 0.13, 0, 1.7, 0.21, 0.5);
    planks.push(place([-182, -150 + j * 0.54], "Crossing"));
  }
  for (let j = 0; j < 3; j++) {
    piece(clay, 0, 0.35, 0, 0.74, 0.78, 0.74, 0, 0, cone);
    piece(cream, 0, 0.73, 0, 0.5, 0.2, 0.5, 0, 0, round);
    place([-63 + j, -64], "Seed grain");
  }
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.18),
    new T.MeshBasicMaterial({ color: 0xffda80 }),
  );
  scene.add(marker);
  const glow = Array.from({ length: 9 }, () => {
    const a = marker.clone();
    scene.add(a);
    return a;
  });
  let t = 0,
    beat = 0,
    path = [],
    prev = "";
  function move(obj, [x, z], lift = 0) {
    obj.position.set(x, world.heightAt(x, z) + lift, z);
  }
  return (dt, p, s, o, weather, hour) => {
    t += dt;
    const step = s.step;
    const fest = s.stage >= 11;
    for (const obj of objects) {
      const { x, z } = obj.position;
      obj.visible = Math.hypot(x - p.x, z - p.z) < 150;
      if (obj.visible) obj.position.y = world.heightAt(x, z);
    }
    planks.forEach((a) => (a.visible &&= s.stage >= 8));
    bag.visible &&= step === "bag";
    dhan.visible = step === "choice" || s.rescue === true;
    if (s.rescue) move(dhan, [13, -19]);
    family.visible = step === "rescue" || s.stage >= 10;
    if (s.stage >= 10) move(family, [6, -20]);
    log.visible &&= s.stage < 9 && step !== "plant";
    pool.visible &&= !log.visible;
    trees.forEach((a) => (a.visible &&= s.stage >= 9));

    marker.visible =
      !!o.target && o.distance < 84 && !ui.cinematic && !ui.photo;
    if (marker.visible) {
      move(marker, o.target, 2.3 + 0.16 * Math.sin(t * 2));
      marker.position.y = Math.max(marker.position.y, 2.2);
      marker.rotation.y = t;
    }
    const dark = s.stage === 4 && hour >= 17 && weather > 0.25;
    glow.forEach((a, i) => {
      a.visible = dark;
      if (dark)
        (move(
          a,
          [o.target[0] + Math.sin(i * 8) * 4, o.target[1] + i * 1.25],
          1 + Math.sin(t + i) * 0.47,
        ),
          a.scale.setScalar(0.26));
    });
    if (dark && (beat -= dt) <= 0) {
      audio.drum();
      beat = 5;
    }
    spirit.visible =
      step === "listen" || (step === "landing" && weather > 0.4) || !!ui.vision;
    if (spirit.visible)
      move(
        spirit,
        ui.vision ? ridge : step === "landing" ? [-219, -240] : [-155, -300],
      );
    baje.visible =
      step === "harka" || step === "escort" || step === "rebuild" || fest;
    if (step === "escort") {
      if (
        prev !== step ||
        ui.restartEscort ||
        Math.hypot(
          p.x - (path.at(-1) || baje.position).x,
          p.z - (path.at(-1) || baje.position).z,
        ) > 20
      ) {
        ui.restartEscort = false;
        path = [];
        if (Math.hypot(p.x - baje.position.x, p.z - baje.position.z) > 12)
          move(baje, [p.x + 2, p.z]);
      }
      const q = path.at(-1) || baje.position;
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.65) path.push(p.clone());
      const v = baje.position;
      ui.gap = Math.hypot(v.x - p.x, v.z - p.z);
      if (path.length && ui.gap > 1.8) {
        const { x, z } = path[0],
          a = Math.atan2(x - v.x, z - v.z),
          d = Math.min(dt * 3.4, Math.hypot(x - v.x, z - v.z));
        baje.rotation.y = a;
        baje.rotation.z = 0.045 * Math.sin(t * 9);
        move(
          baje,
          [v.x + Math.sin(a) * d, v.z + Math.cos(a) * d],
          Math.abs(Math.sin(t * 9)) * 0.055,
        );
        if (Math.hypot(x - v.x, z - v.z) < 0.15) path.shift();
      }
    } else if (fest || step === "rebuild") move(baje, [7, -22]);
    circle.forEach((a, i) => {
      a.visible = fest && Math.hypot(p.x - 9, p.z + 21) < 80;
      if (a.visible) {
        const r = (i * Math.PI) / 4 + t * 0.29;
        move(
          a,
          [9 + Math.sin(r) * 3.7, -21 + Math.cos(r) * 3.7],
          0.08 * Math.abs(Math.sin(t * 3)),
        );
        a.rotation.y = r + Math.PI;
        a.rotation.z = 0.09 * Math.sin(t * 3 + i * 0.4);
      }
    });
    world.shrine.update(dt,p,hour,weather);
    world.farm?.update(dt, p, hour, weather);
    tick(dt, p, s, hour, weather, o);
    updateDoors(dt, p);
    prev = step;
  };
}
