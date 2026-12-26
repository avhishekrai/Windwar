import * as T from "three";
import { random, hash } from "./land.js";
import { clock } from "./material.js";
const tau = Math.PI * 2;
function markings(perch) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d"),
    r = random(perch ? 78 : 68);
  const g = c.createLinearGradient(0, 0, 0, 512);
  const colors = perch
    ? ["#22382b", "#536441", "#b4a54c", "#d5b763", "#e8ddb7", "#e6e2cf"]
    : ["#223731", "#4c644e", "#95a795", "#bd8c85", "#c3c7b2", "#e7e3cf"];
  colors.forEach((v, i) => g.addColorStop([0, 0.19, 0.4, 0.52, 0.67, 1][i], v));
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  if (perch)
    for (let k = 0; k < 7; k++) {
      const x = 245 + k * 106;
      c.beginPath();
      c.moveTo(x - 49, 0);
      c.quadraticCurveTo(x - 4, 108, x + 9, 287 + r() * 78);
      c.quadraticCurveTo(x + 24, 252, x + 36, 0);
      c.fillStyle = "#172820b5";
      c.fill();
    }
  for (let j = 0; j < 51; j++)
    for (let i = 0; i < 80; i++) {
      const x = 146 + i * 12 + (j % 2) * 6,
        y = j * 10 + r() * 2;
      c.strokeStyle = "rgba(16,26,29," + (0.04 + r() * 0.27) + ")";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(x, y, 6, -1.04, 1.04);
      c.stroke();
      c.strokeStyle = "rgba(245,246,228," + r() * 0.37 + ")";
      c.beginPath();
      c.arc(x - 2, y, 6, -1.04, -0.1);
      c.stroke();
    }
  if (!perch)
    for (let i = 0; i < 485; i++) {
      const x = 40 + r() * 978,
        y = r() ** 1.5 * 345;
      c.fillStyle = "#18211edb";
      c.beginPath();
      c.ellipse(x, y, 1 + r() * 4, 2 + r() * 4, r() * 3, 0, tau);
      c.fill();
    }
  c.strokeStyle = "#3c2825af";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(155, 88);
  c.bezierCurveTo(248, 172, 238, 317, 135, 427);
  c.stroke();
  c.beginPath();
  c.moveTo(0, 257);
  c.lineTo(126, 302);
  c.stroke();
  c.strokeStyle = "#ffedc86b";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(210, 260);
  c.quadraticCurveTo(622, 216, 1024, 249);
  c.stroke();
  // The last strip supplies fin rays and solid iris colors.
  c.fillStyle = "#ffffff";
  c.fillRect(0, 484, 1024, 28);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function fishMesh(perch, count) {
  const positions = [],
    colors = [],
    uv = [],
    indices = [];
  const push = (x, y, z, u = 0.5, v = 0.025, col = 0xffffff) => {
    const color = new T.Color(col);
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
    uv.push(u, v);
  };
  // Cross sections from snout to caudal peduncle, in units of body length.
  const section = [
    0.12, 0.65, 0.86, 0.98, 1, 0.98, 0.93, 0.83, 0.71, 0.56, 0.4, 0.29, 0.25,
    0.29,
  ];
  const top = perch ? 0.154 : 0.111;
  for (let i = 0; i < section.length; i++) {
    const t = i / (section.length - 1);
    for (let j = 0; j <= 20; j++) {
      let a = (j * tau) / 20,
        h = Math.cos(a),
        w = Math.sin(a);
      push(
        0.47 - 0.787 * t,
        top * section[i] * h + 0.013 * Math.sin(t * 5),
        w * section[i] * (perch ? 0.076 : 0.069),
        t,
        0.535 + h * 0.459,
      );
      if (i && j) {
        const p = i * 21 + j;
        indices.push(p - 22, p - 1, p, p - 22, p, p - 21);
      }
    }
  }
  function fin(base, edge, color) {
    const origin = new T.Vector3(...base);
    for (let j = 1; j < edge.length; j++) {
      const a = new T.Vector3(...edge[j - 1]),
        b = new T.Vector3(...edge[j]);
      for (let i = 0; i < 6; i++) {
        const p = positions.length / 3,
          c = new T.Color(color).multiplyScalar(i % 2 ? 0.68 : 0.94);
        for (const v of [
          origin,
          a.clone().lerp(b, i / 6),
          a.clone().lerp(b, (i + 1) / 6),
        ])
          push(...v.toArray(), 0.5, 0.026, c);
        indices.push(p, p + 1, p + 2);
      }
    }
  }
  const finColor = perch ? 0xde622a : 0x987562;
  fin(
    [-0.28, -0.012, 0],
    [
      [-0.314, 0.02, 0],
      [-0.53, 0.12, 0],
      [-0.478, 0.018, 0],
      [-0.475, -0.04, 0],
      [-0.53, -0.139, 0],
      [-0.31, -0.035, 0],
    ],
    finColor,
  );
  const crest = perch
    ? [
        [0.31, 0.11, 0],
        [0.217, 0.245, 0],
        [0.14, 0.232, 0],
        [0.045, 0.196, 0],
        [-0.04, 0.1, 0],
        [-0.115, 0.148, 0],
        [-0.22, 0.057, 0],
      ]
    : [
        [0.14, 0.096, 0],
        [0.02, 0.18, 0],
        [-0.094, 0.081, 0],
      ];
  fin([0.042, 0.024, 0], crest, 0x645f3c);
  fin(
    [-0.13, -0.034, 0],
    [
      [-0.07, -0.052, 0],
      [-0.195, -0.139, 0],
      [-0.217, -0.029, 0],
    ],
    finColor,
  );
  for (let side of [-1, 1]) {
    fin(
      [0.292, -0.014, 0.057 * side],
      [
        [0.23, -0.02, 0.08 * side],
        [0.121, -0.091, 0.133 * side],
        [0.202, -0.094, 0.106 * side],
        [0.286, -0.032, 0.052 * side],
      ],
      finColor,
    );
    fin(
      [0.093, -top * 0.7, 0.029 * side],
      [
        [0.136, -top * 0.72, 0.029 * side],
        [0.017, -top * 1.55, 0.081 * side],
        [-0.032, -top * 0.79, 0.045 * side],
      ],
      finColor,
    );
    for (const [radius, color, offset] of [
      [0.029, 0x262016, 0],
      [0.024, 0xe6b758, 0.002],
      [0.015, 0x0e191d, 0.004],
      [0.005, 0xffffee, 0.006],
    ]) {
      for (let k = 0; k < 16; k++) {
        const p = positions.length / 3;
        for (let j of [-1, k, k + 1]) {
          const angle = (j * tau) / 16,
            rr = j < 0 ? 0 : radius;
          push(
            0.382 + rr * Math.cos(angle) + (radius < 0.01 ? 0.005 : 0),
            0.029 + rr * Math.sin(angle) + (radius < 0.01 ? 0.008 : 0),
            side * (0.054 + offset + rr * Math.cos(angle) * -0.24),
            0.5,
            0.024,
            color,
          );
        }
        indices.push(p, p + 1, p + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [key, data, size] of [
    ["position", positions, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, size));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    map: markings(perch),
    roughness: 0.34,
    metalness: 0.09,
    side: T.DoubleSide,
    vertexColors: true,
    emissive: 0x070f10,
  });
  mat.customProgramCacheKey = () => "fish-flex";
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute vec2 beat;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float flex=pow(clamp(.47-position.x,0.,1.),1.85);
transformed.z+=.148*flex*sin(beat.x-6.*position.x)*beat.y;
transformed.y+=.014*flex*cos(beat.x+position.x*3.);`,
      );
  };
  g.setAttribute(
    "beat",
    new T.InstancedBufferAttribute(new Float32Array(count * 2), 2),
  );
  const mesh = new T.InstancedMesh(g, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}
export function shoals(world, q) {
  const capacity = [30, 56, 80, 110][q];
  const meshes = [fishMesh(false, capacity), fishMesh(true, capacity)];
  world.scene.add(...meshes);
  const schools = new Map(),
    dummy = new T.Object3D(),
    color = new T.Color();
  // Permanent feeding sites in the shallows. Other schools stream with the player.
  const local = [
    [0, -127.4, 0, 8],
    [5, -131, 1, 9],
    [-4, -135, 0, 6],
    [0, -141, 1, 6],
  ];
  function spawn(x, z, type, n, key) {
    const r = random(key),
      depth = -world.sample(x, z).h;
    if (depth < 1.35) return [];
    const centerY = -Math.min(
      depth * 0.55,
      0.65 + r() * Math.min(depth * 0.37, 6),
    );
    return Array.from({ length: n }, (_, i) => ({
      x: x + r() * 4 - 2,
      z: z + r() * 2 - 1,
      y: centerY + (r() - 0.5) * 0.61,
      cx: x,
      cz: z,
      depth: centerY,
      angle: r() * 0.7,
      phase: r() * tau,
      offset: (tau * i) / n,
      turn: r() * 0.47 + 0.83,
      scale: type ? 0.24 + r() * 0.18 : 0.37 + r() * 0.31,
      type,
      tint: 0.74 + r() * 0.52,
    })).filter((f) => world.sample(f.x, f.z).h < -0.94);
  }
  return (p, dt, day) => {
    const counts = [0, 0],
      t = clock.value;
    const wanted = new Set();
    function visit(key, x, z, type, n, seed) {
      if (Math.hypot(p.x - x, p.z - z) > 36) return;
      wanted.add(key);
      if (!schools.has(key)) schools.set(key, spawn(x, z, type, n, seed));
    }
    local.forEach(([x, z, type, n], i) =>
      visit("shoal" + i, x, z, type, n, 903 + i),
    );
    const cx = Math.floor(p.x / 16),
      cz = Math.floor(p.z / 16);
    for (let i = cx - 2; i <= cx + 2; i++)
      for (let j = cz - 2; j <= cz + 2; j++) {
        const x = i * 16 + 8,
          z = j * 16 + 8;
        if (Math.abs(x) < 13 && Math.abs(z + 130) < 16) continue;
        visit(
          i + "," + j,
          x,
          z,
          hash(j, i) > 0.47 ? 1 : 0,
          5 + Math.floor(hash(i, j) * 5),
          Math.floor(hash(j, i) * 1e7),
        );
      }
    for (const [key, fish] of schools) {
      if (!wanted.has(key)) {
        schools.delete(key);
        continue;
      }
      for (const f of fish) {
        const dx = f.x - p.x,
          dz = f.z - p.z,
          d = Math.hypot(dx, dz);
        const flee =
          Math.max(0, 1 - d / 3.7) * Math.max(0, 1 - Math.abs(p.y - f.y) / 3);
        const phase = t * 0.205 + f.offset * 0.19 + f.cx;
        let vx = f.cx + Math.cos(phase) * 4 + Math.cos(f.offset) * 1.5 - f.x;
        let vz = f.cz + Math.sin(phase) * 2.35 + Math.sin(f.offset) * 0.9 - f.z;
        const ahead = world.sample(
          f.x + Math.cos(f.angle) * 1.05,
          f.z + Math.sin(f.angle) * 1.05,
        ).h;
        if (ahead > -0.94) {
          vx = f.cx - f.x;
          vz = f.cz - f.z;
        } else {
          vx += dx * flee * 6;
          vz += dz * flee * 6;
        }
        const diff = Math.atan2(vz, vx) - f.angle;
        f.angle += T.MathUtils.clamp(
          Math.atan2(Math.sin(diff), Math.cos(diff)),
          -dt * 2.4,
          dt * 2.4,
        );
        const speed =
          (0.61 + flee * 1.85 + 0.11 * Math.sin(f.offset + t)) * f.turn;
        let x = f.x + Math.cos(f.angle) * dt * speed,
          z = f.z + Math.sin(f.angle) * dt * speed;
        let floor = world.sample(x, z).h;
        if (floor > -0.84) {
          f.angle = Math.atan2(f.cz - f.z, f.cx - f.x);
          x = f.x;
          z = f.z;
          floor = world.sample(x, z).h;
        }
        f.x = x;
        f.z = z;
        const target = Math.min(
          -0.36,
          Math.max(
            floor + 0.46,
            f.depth + 0.29 * Math.sin(t * 0.86 + f.offset) - flee * 0.54,
          ),
        );
        f.y = Math.max(floor + 0.3, T.MathUtils.damp(f.y, target, 2.1, dt));
        f.phase += dt * (6 + speed * 5.4);
        if (d > 27 || counts[f.type] >= capacity) continue;
        const m = meshes[f.type],
          idx = counts[f.type]++;
        dummy.position.set(x, f.y, z);
        dummy.rotation.set(
          0.07 * Math.sin(t + f.offset),
          -f.angle,
          T.MathUtils.clamp(target - f.y, -0.28, 0.28),
          "YXZ",
        );
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        m.setMatrixAt(idx, dummy.matrix);
        const sun =
          f.tint *
          (0.92 + 0.52 * day) *
          (0.98 + 0.19 * Math.sin(t * 2 + f.x * 3 + f.z)) *
          Math.exp(f.y * 0.056);
        m.setColorAt(idx, color.setRGB(sun * 0.89, sun, sun * 1.08));
        m.geometry.attributes.beat.setXY(idx, f.phase, 0.75 + flee * 0.55);
      }
    }
    meshes.forEach((m, i) => {
      m.count = counts[i];
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.geometry.attributes.beat.needsUpdate = true;
    });
  };
}
