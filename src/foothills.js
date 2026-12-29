import * as T from "three";
import { farmRig } from "./farmRig.js";
import { lineX } from "./summitRoute.js";
// Reuse the quadruped skin and gait for a small flock in each moraine basin.
export function foothills(world, stock) {
  const homes = [
    [431, -1160],
    [411, -1050],
    [207, -790],
    [71, -790],
  ];
  const animals = [],
    horn = new T.MeshStandardMaterial({ color: 0x594839, roughness: 0.88 });
  function make(i) {
    const { mesh, pose } = farmRig(stock, 1, [1.02, 0.88, 0.71][i]);
    const mat = mesh.material.clone();
    mat.color.set([0x989eaa, 0xb4ad9f, 0xcebdad][i]);
    mat.roughness = 1;
    mesh.material = mat;
    mesh.name = "Blue sheep • winter coat";
    if (!i)
      for (const sign of [-1, 1]) {
        const curve = new T.CatmullRomCurve3(
          [
            [0.04, 0.1, 0],
            [0.11, 0.175, -0.02],
            [0.215, 0.17, -0.11],
            [0.25, 0.1, -0.17],
            [0.235, 0.04, -0.14],
          ].map(([x, y, z]) => new T.Vector3(x * sign, y, z)),
        );
        const h = new T.Mesh(
          new T.TubeGeometry(curve, 10, 0.025, 6, false),
          horn,
        );
        mesh.getObjectByName("head").add(h);
      }
    world.scene.add(mesh);
    return { mesh, pose, speed: 0 };
  }
  let current = -1,
    alarm = 0,
    time = 0;
  return (p, dt) => {
    const index = world.alpineTrek
      ? homes.findIndex(([x, z]) => Math.hypot(x - p.x, z - p.z) < 68)
      : -1;
    if (index !== current) {
      current = index;
      alarm = 0;
      if (index >= 0 && !animals.length)
        for (let i = 0; i < 3; i++) animals.push(make(i));
      animals.forEach(({ mesh }, i) => {
        mesh.visible = index >= 0;
        if (!mesh.visible) return;
        const [x, z] = homes[index];
        mesh.position.set(x + 2 * i, 0, z + 1.6 * i);
      });
    }
    if (index < 0) return;
    time += dt;
    const [x, z] = homes[index];
    if (
      animals.some(
        ({ mesh: { position: a } }) => Math.hypot(a.x - p.x, a.z - p.z) < 6,
      )
    )
      alarm = 3;
    else alarm = Math.max(0, alarm - dt);
    animals.forEach((a, i) => {
      const m = a.mesh,
        r = m.position,
        t = time + i * 2.13;
      const hide = world.gust > 0.67,
        run = alarm > 0;
      const tx = run
        ? r.x + (r.x - p.x)
        : x + i * 2 + (hide ? -4 : 4 * Math.sin(t * 0.14));
      const tz = run
        ? r.z + (r.z - p.z)
        : z + i + (hide ? -2 : 3 * Math.cos(t * 0.19));
      const delta = Math.atan2(tx - r.x, tz - r.z) - m.rotation.y;
      m.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        Math.min(1, dt * (run ? 6 : 2));
      const move =
        Math.hypot(tx - r.x, tz - r.z) > 1.1 &&
        (run || hide || Math.sin(t * 0.59) > 0.08);
      a.speed = T.MathUtils.damp(
        a.speed,
        move ? (run ? 2.95 : 0.63) : 0,
        6,
        dt,
      );
      const u = Math.sin(m.rotation.y),
        v = Math.cos(m.rotation.y);
      const nx = r.x + u * dt * a.speed,
        nz = r.z + v * dt * a.speed;
      const ground = world.sample(nx, nz);
      if (
        ground.h > 1 &&
        ground.slope < 0.82 &&
        Math.hypot(nx - x, nz - z) < 16 &&
        Math.abs(nx - lineX(nz)) > 5 &&
        !world.blocked?.(nx, ground.h + 0.25, nz, 0.25, 0.65)
      )
        r.set(nx, ground.h, nz);
      else {
        a.speed = 0;
        r.y = world.sample(r.x, r.z).h;
      }
      const grade = world.sample(r.x + 0.35 * u, r.z + 0.35 * v).h - r.y;
      m.rotation.order = "YXZ";
      m.rotation.x = -Math.atan2(grade, 0.35) * 0.68;
      a.pose(
        dt,
        t,
        a.speed,
        move ? "walk" : hide ? "rest" : "graze",
        hide && !move,
      );
    });
  };
}
