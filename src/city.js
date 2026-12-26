import * as T from "three";
import { random } from "./land.js";
import { district } from "./district.js";

// Local coordinates are metres from the middle of Foundry Avenue.
export function buildCity(world) {
  const rng = random(8146),
    group = new T.Group(),
    bins = new Map(),
    batches = new Map();
  group.name = "Greyhaven";
  group.position.set(district.x, district.y, district.z);
  world.scene.add(group);
  const cube = new T.BoxGeometry(),
    stone = new T.DodecahedronGeometry(1),
    tire = new T.CylinderGeometry(1, 1, 1, 12);
  const pose = new T.Object3D();
  function put(geo, mat, col, x, y, z, w, h, d, rz = 0, ry = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(0, ry, rz);
    pose.updateMatrix();
    if (!batches.has(mat)) batches.set(mat, new Map());
    const batch = batches.get(mat);
    if (!batch.has(geo)) batch.set(geo, []);
    batch.get(geo).push([pose.matrix.clone(), col]);
  }
  function texture(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    paint(ctx);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.94 });
  }
  const worn = texture(512, 512, (c) => {
    c.fillStyle = "#e5e1d8";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 17000; i++) {
      c.fillStyle = i % 2 ? "#2e241817" : "#ffffff44";
      c.fillRect(rng() * 512, rng() * 512, 1 + rng() * 4, 1 + rng() ** 6 * 75);
    }
    for (let i = 0; i < 24; i++) {
      let x = rng() * 512,
        y = rng() * 512;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 12; k++)
        c.lineTo((x += rng() * 16 - 8), (y += rng() * 9));
      c.strokeStyle = "#36241a55";
      c.stroke();
    }
  });
  const plain = new T.MeshStandardMaterial({ roughness: 0.85 });
  const box = (...args) => put(cube, worn, ...args);
  function solid(x, y, z, w, h, d) {
    const rect = [
      x - w / 2,
      x + w / 2,
      y - h / 2,
      y + h / 2,
      z - d / 2,
      z + d / 2,
    ];
    for (let a = Math.floor(rect[0] / 8); a <= Math.floor(rect[1] / 8); a++)
      for (let b = Math.floor(rect[4] / 8); b <= Math.floor(rect[5] / 8); b++) {
        const key = a * 256 + b;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(rect);
      }
  }
  function wall(col, x, y, z, w, h, d) {
    box(col, x, y, z, w, h, d);
    solid(x, y, z, w, h, d);
  }
  world.cityBlock = (X, Y, Z, r, h) => {
    const x = X - district.x,
      y = Y - district.y,
      z = Z - district.z;
    if (Math.max(Math.abs(x), Math.abs(z)) > 57 + r) return false;
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++)
      for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) {
        const nearby = bins.get(i * 256 + j);
        if (nearby)
          for (const [a, b, c, d, e, f] of nearby)
            if (
              y + h > c &&
              y < d &&
              x + r > a &&
              x - r < b &&
              z + r > e &&
              z - r < f
            )
              return true;
      }
    return false;
  };
  function sign(name, x, y, z, width, color) {
    const mat = texture(512, 96, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 512, 96);
      c.strokeStyle = c.fillStyle = "#ede1bd";
      c.lineWidth = 3;
      c.strokeRect(5, 5, 502, 86);
      c.font = "bold 55px Georgia";
      c.textAlign = "center";
      c.fillText(name, 256, 67, 478);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = "#29170f55";
        c.fillRect(rng() * 512, rng() * 96, 3, rng() * 7);
      }
    });
    put(cube, mat, 0xffffff, x, y, z, width, width * 0.1875, 0.12);
  }
  const iron = 0x483e36,
    trim = 0xc9bda4,
    rust = 0x974932,
    road = 0x565755;
  // Broad avenue and cross streets with faded paint and broken kerbs.
  for (const a of [-26, 0, 26]) {
    box(road, a, -0.039, 0, 9, 0.12, 109);
    box(road, 0, -0.036, a, 109, 0.12, 9);
    for (let k = -52; k <= 52; k += 4) {
      if (Math.abs(k) < 5 || Math.abs(Math.abs(k) - 26) < 5) continue;
      if (rng() < 0.83) box(0xd6ac59, a, 0.033, k, 0.12, 0.012, 1.9);
      if (rng() < 0.83) box(0xe0d9c3, k, 0.033, a, 1.9, 0.012, 0.12);
      for (const s of [-1, 1]) {
        box(trim, a + s * 4.43, 0.063, k, 0.23, 0.14, 3.88);
        box(trim, k, 0.063, a + s * 4.43, 3.88, 0.14, 0.23);
      }
    }
  }
  const names = [
    "FOUNDRY",
    "NORTH POST",
    "CENTRAL BANK",
    "DEPOT",
    "PRINT WORKS",
    "ARCADE",
    "CLINIC",
    "UNION HALL",
    "BAKERY",
    "GRAND HOTEL",
    "LIBRARY",
    "GARAGE",
    "CANNERY",
    "MARKET",
    "FERRY OFFICE",
    "LOFTS",
  ];
  const levels = [3, 6, 8, 2, 4, 2, 5, 4, 2, 7, 1, 3, 2, 3, 2, 1];
  for (let i = 0; i < 16; i++) {
    const x = ((i % 4) - 1.5) * 26,
      z = (Math.floor(i / 4) - 1.5) * 26,
      n = levels[i];
    const color = [0xb1634c, 0xb3a48d, 0x788888, 0x974c40, 0xc8b494][i % 5];
    box(0x918c81, x, -0.047, z, 17, 0.17, 17);
    // Through doors, ruined shop windows and open side passages.
    for (let s of [-1, 1]) {
      for (let t of [-1, 1]) {
        wall(color, x + 6.65 * t, 1.8, z + s * 7, 1.1, 3.6, 0.48);
        wall(color, x + t * 2, 1.8, z + s * 7, 0.85, 3.6, 0.48);
        wall(color, x + t * 4.25, 0.47, z + s * 7, 3.9, 0.94, 0.42);
        box(trim, x + t * 4.25, 0.97, z + s * 7, 3.98, 0.13, 0.59);
        wall(color, x + s * 7, 1.8, z + t * 4.32, 0.45, 3.6, 5.6);
        if (rng() < 0.53)
          box(
            0x835434,
            x + t * 4.25,
            1.85,
            z + s * 7.23,
            4.15,
            0.27,
            0.09,
            t * 0.28,
          );
      }
      box(iron, x, 3.33, z + s * 7, 14, 0.6, 0.48);
      box(trim, x + s * 7, 3.33, z, 0.48, 0.6, 14);
      // Shelving, counters and stacked freight.
      for (let k = 0; k < 4; k++)
        box(0x805638, x + s * 5, 0.25 + k * 0.55, z - 4, 0.85, 0.1, 3);
      for (let t of [-1, 1])
        wall(iron, x + s * 5, 1, z - 4 + t * 1.5, 0.85, 2, 0.12);
      for (let k = 0; k < 3; k++)
        wall(
          0x976942,
          x + s * (3 + (k % 2)),
          0.5 + Math.floor(k / 2),
          z + 3,
          0.96,
          0.97,
          0.97,
        );
    }
    sign(names[i], x, 3.35, z + 7.36, 5.5, i % 2 ? "#22504b" : "#802f21");
    box(i % 2 ? 0x396561 : rust, x, 2.78, z + 7.71, 6, 0.16, 1.5);
    if (n > 1) wall(color, x, 3.6 + (n - 1) * 1.65, z, 14, (n - 1) * 3.3, 14);
    const top = 3.6 + (n - 1) * 3.3;
    for (let side = 0; side < 4; side++) {
      const face = (col, u, y, out, w, h, d) => {
        const s = side < 2 ? 1 : -1;
        if (side % 2) box(col, x + s * out, y, z - s * u, d, h, w);
        else box(col, x + s * u, y, z + s * out, w, h, d);
      };
      for (let f = 1; f < n; f++) {
        const y = 5.22 + (f - 1) * 3.3;
        face(trim, 0, y - 1.61, 7.09, 14.4, 0.19, 0.32);
        for (let u = -5.4; u < 6; u += 2.7) {
          face(iron, u, y, 7.04, 1.75, 2.31, 0.14);
          face(rng() < 0.3 ? 0x141b1d : 0x46565a, u, y, 7.13, 1.5, 2.08, 0.07);
          face(trim, u, y - 1.15, 7.2, 2, 0.14, 0.46);
          if (rng() > 0.26) face(0x8c8070, u, y, 7.19, 0.08, 2.15, 0.09);
          if (rng() > 0.31) face(iron, u, y + 0.45, 7.2, 1.67, 0.09, 0.1);
        }
      }
      for (let k = -6; k <= 6; k += 2)
        if (rng() < 0.77) face(trim, k, top + 0.24, 7, 1.98, 0.55, 0.48);
      if (n > 1) face(trim, 0, top, 7, 14.7, 0.33, 0.72);
      for (let k = 0; k < 4; k++) {
        const start = rng() * 12 - 6,
          len = 3 + rng() * 9;
        for (let j = 0; j < len; j++) {
          const a = start + Math.sin(j) * 0.22,
            b = top + 0.29 - j * 0.44;
          const p = side < 2 ? 7.5 : -7.5;
          put(
            stone,
            plain,
            j % 3 ? 0x415329 : 0x697439,
            x + (side % 2 ? p : a),
            b,
            z + (side % 2 ? a : p),
            0.22 + (len - j) * 0.065,
            0.52,
            0.39,
            rng() * 2,
          );
        }
      }
    }
    if (n > 1) {
      box(iron, x - 3, top + 1, z, 3.6, 2, 4);
      box(rust, x + 4, top + 1.65, z - 3, 0.85, 3.3, 0.85);
    }
    for (let j = 0; j < 42; j++) {
      const r = 0.06 + rng() ** 3 * 0.34;
      put(
        stone,
        worn,
        j % 2 ? color : trim,
        x + rng() * 14 - 7,
        0.06,
        z + 7.8 + rng() * 1.45,
        r,
        r * 0.71,
        r * 0.9,
        rng() * 3,
      );
    }
  }
  // A stopped clock above the former tram terminus.
  wall(0x966250, 0, 13, -50, 6, 26, 6);
  for (const y of [4, 16, 21, 26]) box(trim, 0, y, -50, 6.8, 0.48, 6.8);
  for(const s of [-1,1]){
    box(trim,2.73*s,13,-46.96,.44,26,.38);
    for(const y of [6,10,14,18.5]){
      box(iron,1.12*s,y,-46.96,1.1,2.8,.18);
      box(trim,1.12*s,y-1.43,-46.81,1.5,.17,.5);
    }
  }
  box(iron,0,1.22,-46.96,3,2.44,.13);
  const dial = texture(256, 256, (c) => {
    c.fillStyle = "#263133";
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.fillStyle = "#efe0b7";
    c.beginPath();
    c.arc(0, 0, 117, 0, 7);
    c.fill();
    c.fillStyle = "#31261f";
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillRect(-4, -111, 8, 19);
    }
    c.rotate(-0.9);
    c.fillRect(-5, -66, 10, 77);
    c.rotate(2.2);
    c.fillRect(-3, -89, 6, 98);
  });
  put(cube, dial, 0xffffff, 0, 23.5, -46.96, 4.1, 4.1, 0.16);
  put(
    new T.ConeGeometry(5, 8, 4),
    worn,
    0x3c635c,
    0,
    30,
    -50,
    1,
    1,
    1,
    0,
    Math.PI / 4,
  );
  box(iron, 0, 34, -50, 0.11, 5, 0.11);
  sign("GREYHAVEN", 0, 3, -46.9, 5.8, "#214b43");
  for (const s of [-1, 1]) {
    wall(iron, 3.92 * s, 2.7, 50, 0.22, 5.4, 0.22);
    for (const z of [-32, -7, 19, 43]) {
      wall(iron, 4.6 * s, 2.65, z, 0.15, 5.3, 0.15);
      box(iron, 3.81 * s, 5.24, z, 1.75, 0.13, 0.15);
      box(0x977651, 3.12 * s, 5.1, z, 0.82, 0.26, 0.4);
    }
  }
  sign("GREYHAVEN", 0, 4.61, 50, 8.2, "#244947");
  // Abandoned saloons, stripped paint and sunken wheels.
  for (const [x, z] of [
    [-3, 34],
    [3, 9],
    [-3, -18],
    [23, 18],
    [-23, -34],
    [29, -6],
  ]) {
    wall(rust, x, 0.61, z, 1.85, 0.68, 4.25);
    wall(0x263435, x, 1.19, z - 0.21, 1.65, 0.63, 2.36);
    box(0x9c8770, x, 1.54, z - 0.21, 1.78, 0.1, 2.43);
    for (let s of [-1, 1]) {
      put(
        tire,
        plain,
        0x232323,
        x + s * 0.89,
        0.36,
        z + 1.38,
        0.39,
        0.24,
        0.39,
        Math.PI / 2,
      );
      put(
        tire,
        plain,
        0x232323,
        x + s * 0.89,
        0.36,
        z - 1.38,
        0.39,
        0.24,
        0.39,
        Math.PI / 2,
      );
      box(trim, x + s * 0.63, 0.72, z + 2.13, 0.39, 0.21, 0.07);
      for (let a of [-1, 0, 1])
        box(rust, x + s * 0.82, 1.22, z - 0.21 + a * 1.15, 0.09, 0.62, 0.1);
    }
  }
  for (const [mat, shapes] of batches)
    for (const [geo, items] of shapes) {
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([matrix, col], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(col));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  return group;
}
