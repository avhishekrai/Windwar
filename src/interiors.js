import * as T from "three";
import { oldTown } from "./district.js";

// Street-side wall, direction into the shop, centre along the street.
export const rooms = [
  [-29.2, -1, 39, "GROCER", { cooked: 3 }],
  [-30.3, -1, 22, "WORKSHOP", { wood: 8, stone: 4 }],
  [-5.17, 1, 36, "ARCHERY", { bow: 2, arrows: 10 }],
  [-5.69, 1, 21, "CANTEEN", { cooked: 2, meat: 2 }],
  [-31.24, -1, -10, "OUTFITTER", { hides: 3, arrows: 6 }],
  [-32.13, -1, -25, "DEPOT", { stone: 8, wood: 4 }],
  [-8.3, 1, -18, "RATIONS", { cooked: 4 }],
  [33.23, 1, 35, "FLETCHER", { arrows: 16 }],
  [32.9, 1, 16, "BUTCHER", { meat: 4, hides: 2 }],
  [34.69, 1, -26, "RANGER", { bow: 3, arrows: 8 }],
  [17.44, -1, 23, "GENERAL STORE", { wood: 6, cooked: 2 }],
].map(([offset, s, z, name, items]) => {
  const x = oldTown.x + offset;
  z += oldTown.z;
  const a = x - 1.55 * s,
    b = x + 7.85 * s;
  const box = new T.Box3(
    new T.Vector3(Math.min(a, b), oldTown.y - 0.15, z - 3.8),
    new T.Vector3(Math.max(a, b), oldTown.y + 3.8, z + 3.8),
  );
  return { x, s, z, name, items, box, id: "old-quarter/" + name };
});

// Subtract room volumes before merging. Splitting across each plane keeps
// long facade triangles intact outside the cut, including UVs and tangents.
export function openRooms(g) {
  const cuts = rooms.filter((r) => r.box.intersectsBox(g.boundingBox));
  if (!cuts.length) return g;
  const attrs = Object.entries(g.attributes),
    data = {},
    index = [];
  for (const [key, a] of attrs) data[key] = Array.from(a.array);
  const pos = data.position;
  const interpolate = (a, b, t) => {
    const id = pos.length / 3;
    for (const [key, attr] of attrs) {
      const arr = data[key],
        n = attr.itemSize;
      for (let k = 0; k < n; k++)
        arr.push(T.MathUtils.lerp(arr[a * n + k], arr[b * n + k], t));
    }
    return id;
  };
  const fan = (poly, out) => {
    for (let k = 2; k < poly.length; k++)
      out.push(poly[0], poly[k - 1], poly[k]);
  };
  let triangles =
    g.index?.array ?? Array.from({ length: pos.length / 3 }, (_, i) => i);
  for (const { box } of cuts) {
    const out = [],
      lo = box.min.toArray(),
      hi = box.max.toArray();
    for (let i = 0; i < triangles.length; i += 3) {
      let poly = [triangles[i], triangles[i + 1], triangles[i + 2]];
      for (let k = 0; k < 6 && poly.length; k++) {
        const axis = k >> 1,
          sign = k % 2 ? -1 : 1,
          edge = sign === 1 ? lo[axis] : hi[axis];
        const inside = [],
          outside = [];
        let a = poly.at(-1),
          da = (pos[3 * a + axis] - edge) * sign;
        for (const b of poly) {
          const db = (pos[3 * b + axis] - edge) * sign;
          if (da < 0 !== db < 0) {
            const mid = interpolate(a, b, da / (da - db));
            inside.push(mid);
            outside.push(mid);
          }
          (db < 0 ? outside : inside).push(b);
          a = b;
          da = db;
        }
        fan(outside, out);
        poly = inside;
      }
    }
    triangles = out;
  }
  for (const [key, a] of attrs)
    g.setAttribute(
      key,
      new T.BufferAttribute(
        new a.array.constructor(data[key]),
        a.itemSize,
        a.normalized,
      ),
    );
  g.setIndex(Array.from(triangles));
  g.normalizeNormals();
  return g;
}

const labels = {
  cooked: "meals",
  meat: "raw meat",
  wood: "wood",
  stone: "stone",
  arrows: "arrows",
  hides: "hides",
};
export function contents(room, store) {
  return Object.entries(room.items)
    .map(([key, n]) =>
      key === "bow"
        ? store.bow >= n
          ? "4 spare arrows"
          : n === 3
            ? "Recurve bow"
            : "Hunting bow"
        : n + " " + labels[key],
    )
    .join(" + ");
}
export function takeSupplies(room, store, now) {
  if (store.used[room.id] > now) return "";
  const text = contents(room, store);
  for (const [key, n] of Object.entries(room.items)) {
    if (key === "bow") {
      if (store.bow >= n) store.arrows += 4;
      else store.bow = n;
    } else store[key] = (store[key] ?? 0) + n;
  }
  store.used[room.id] = now + 600000;
  return text;
}

export function furnish(root, colliders) {
  const boxes = [],
    colors = [],
    signs = [],
    crateParts = [],
    unit = new T.BoxGeometry();
  const y = oldTown.y;
  for (const [i, room] of rooms.entries()) {
    const { x, z, s, items } = room;
    const accent =
      items.bow || items.arrows
        ? 0xa64526
        : items.cooked || items.meat
          ? 0x30685c
          : 0x485873;
    const metal = 0x353735,
      wood = 0x87593a;
    function box(d, h, u, depth, height, width, color, solid = false) {
      const matrix = new T.Matrix4()
        .makeScale(depth, height, width)
        .setPosition(x + d * s, y + h, z + u);
      boxes.push(matrix);
      colors.push(color);
      if (solid) colliders.push(unit.clone().applyMatrix4(matrix));
    }
    box(3.9, 0.018, 0, 8, 0.08, 7.62, 0x756d61);
    box(3.87, 3.76, 0, 8, 0.18, 7.7, 0x696156, true);
    box(7.77, 1.9, 0, 0.2, 3.8, 7.6, 0x938979, true);
    for (let k = -3; k <= 3; k++) box(3.9, 0.061, k, 7.7, 0.005, 0.018, metal);
    for (const side of [-1, 1]) {
      box(3.9, 1.9, 3.73 * side, 7.8, 3.8, 0.18, 0xa99f8c, true);
      box(3.9, 0.6, 3.625 * side, 7.75, 1.2, 0.04, accent);
      box(0.06, 1.9, 2.55 * side, 0.35, 3.8, 2.54, 0x887f72, true);
      box(-0.1, 1.45, 1.35 * side, 0.52, 2.9, 0.17, metal, true);
      for (let k = 0; k < 10; k++)
        box(-0.136, 0.15 + k * 0.31, 2.61 * side, 0.06, 0.034, 2.31, 0x655f55);
      box(-0.2, 1.54, 1.37 * side, 0.36, 0.32, 0.18, 0xf8b843);
    }
    box(0.07, 3.33, 0, 0.5, 0.96, 2.65, metal, true);
    box(-0.37, 3.75, 0, 1.35, 0.12, 5.65, accent, true);
    box(-0.28, 3.3, 0, 0.24, 0.86, 5.35, accent);
    signs.push({ x: x - 0.409 * s, z, y: y + 3.32, s, name: room.name });
    // Aisles, stocked shelves, work bench and a marked salvage case.
    const side = i % 2 ? 1 : -1;
    for (const k of [1.7, 4.2, 6.7])
      box(k, 1.24, side * 3.09, 0.11, 2.45, 0.86, metal);
    for (let k = 0; k < 4; k++) {
      box(4.2, 0.26 + k * 0.66, side * 3.09, 5.15, 0.1, 0.84, wood);
      for (let m = 0; m < 8; m++)
        if ((i + k + m) % 3)
          box(
            2.1 + m * 0.59,
            0.51 + k * 0.66,
            side * 3.1,
            0.45,
            0.4,
            0.51,
            [0x875c42, 0xb39b6d, accent][(m + i) % 3],
          );
    }
    colliders.push(
      unit
        .clone()
        .scale(5.2, 2.5, 0.88)
        .translate(x + s * 4.2, y + 1.25, z + side * 3.09),
    );
    box(4, 0.49, -side * 2.72, 3.1, 0.98, 1.1, wood, true);
    box(4, 1, -side * 2.72, 3.2, 0.1, 1.23, metal);
    for (const u of [-1.25, 1.25]) box(5.94, 0.47, u, 1.24, 0.92, 0.16, metal);
    box(5.94, 0.91, 0, 1.34, 0.14, 2.8, wood);
    colliders.push(
      unit
        .clone()
        .scale(1.3, 1, 2.8)
        .translate(x + s * 5.94, y + 0.5, z),
    );
    box(7.6, 2, 0, 0.09, 1.9, 4.9, accent);
    box(7.53, 2, 0, 0.1, 0.19, 1.1, 0xeee3cd);
    box(7.53, 2, 0, 0.1, 1.1, 0.19, 0xeee3cd);
    box(3.7, 3.6, 0, 1.8, 0.11, 0.48, metal);
    box(3.7, 3.53, 0, 1.68, 0.06, 0.39, 0xffedba);
    const start = boxes.length;
    box(5.8, 1.28, 0, 0.85, 0.59, 1.77, 0x3c4739);
    box(5.8, 1.59, 0, 0.91, 0.12, 1.86, 0xd59632);
    for (const u of [-0.58, 0.58]) box(5.8, 1.3, u, 0.94, 0.72, 0.113, metal);
    box(5.36, 1.28, 0, 0.046, 0.12, 0.45, 0xffe29c);
    box(5.36, 1.28, 0, 0.046, 0.4, 0.12, 0xffe29c);
    crateParts.push([start, boxes.length]);
  }
  const mesh = new T.InstancedMesh(
    unit,
    new T.MeshStandardMaterial({ roughness: 0.92 }),
    boxes.length,
  );
  boxes.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, new T.Color(colors[i]));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const hidden = new T.Matrix4().makeScale(0, 0, 0),
    visible = rooms.map(() => true);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128 * rooms.length;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5e9d0";
  ctx.font = "bold 62px Arial";
  ctx.textAlign = "center";
  const vertices = [],
    uv = [];
  signs.forEach(({ x, y, z, s, name }, i) => {
    ctx.fillText(name, 256, 128 * i + 86, 486);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      vertices.push(x, y + (v - 0.5) * 0.89, z + s * (u - 0.5) * 4.96);
      uv.push(u, 1 - (i + 1 - v) / rooms.length);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  root.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: tex,
        alphaTest: 0.38,
        side: T.DoubleSide,
      }),
    ),
  );
  return (p, store) => {
    const now = Date.now();
    let target;
    rooms.forEach((room, i) => {
      const available = !(store.used[room.id] > now);
      if (visible[i] !== available) {
        visible[i] = available;
        for (let k = crateParts[i][0]; k < crateParts[i][1]; k++)
          mesh.setMatrixAt(k, available ? boxes[k] : hidden);
        mesh.instanceMatrix.needsUpdate = true;
      }
      const depth = (p.x - room.x) * room.s;
      if (
        depth > 0.15 &&
        depth < 7.65 &&
        Math.abs(p.z - room.z) < 3.62 &&
        Math.abs(p.y - y) < 1.7
      ) {
        target = {
          room,
          available,
          near: Math.hypot(depth - 5.8, p.z - room.z) < 2.4,
        };
      }
    });
    return target;
  };
}
