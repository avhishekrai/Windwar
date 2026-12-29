import * as T from "three";
import { lineX, baseZ, topZ } from "./summitRoute.js";
const { smoothstep: s, clamp } = T.MathUtils;
export function avalanche(world, player, keys) {
  const group = new T.Group();
  world.scene.add(group);
  group.visible = false;
  group.name = "Avalanche runout";
  const snow = new T.MeshStandardMaterial({
    color: 0xdceaf7,
    roughness: 1,
    flatShading: false,
  });
  const blocks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    snow,
    170,
  );
  blocks.frustumCulled = false;
  group.add(blocks);
  const mound = new T.Mesh(new T.SphereGeometry(1, 32, 18), snow);

  const crust = mound.geometry.attributes.position;
  for (let i = 0; i < crust.count; i++) {
    const x = crust.getX(i),
      y = crust.getY(i),
      z = crust.getZ(i);
    const r =
      1 +
      0.08 * Math.cos(x * 7 + y * 5) * Math.sin(z * 11) +
      0.04 * Math.sin(31 * y + 17 * x);
    crust.setXYZ(i, x * r, y * r - 0.36 * z, z * r);
  }
  mound.geometry.computeVertexNormals();
  group.add(mound);
  // Feathered powder billows between the heavier fragments.
  const bytes = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const x = ((i % 64) - 31.5) / 32,
      y = ((i >> 6) - 31.5) / 32;
    const a = Math.max(0, 1 - x * x - y * y);
    bytes.set(
      [
        255,
        255,
        255,
        Math.floor(
          255 * a * a * (0.8 + 0.2 * Math.sin(x * 14 + Math.sin(y * 11))),
        ),
      ],
      i * 4,
    );
  }
  const tex = new T.DataTexture(bytes, 64, 64);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const geo = new T.BufferGeometry(),
    centers = new T.BufferAttribute(new Float32Array(138 * 3), 3);
  geo.setAttribute("position", centers);
  const plume = new T.Points(
    geo,
    new T.PointsMaterial({
      map: tex,
      color: 0xeaf4ff,
      size: 4.7,
      opacity: 0.44,
      transparent: true,
      depthWrite: false,
    }),
  );
  plume.frustumCulled = false;
  group.add(plume);
  const dummy = new T.Object3D();
  let load = 0,
    cooldown = 0,
    event = null;
  function clear() {
    group.visible = false;
    world.slide = event = null;
    load = 0;
    cooldown = 60;
  }
  function start() {
    const z = player.z,
      x = lineX(z),
      h = player.y;
    const cost = (side) => {
      let sum = 0;
      for (let j = 1; j < 7; j++)
        sum += Math.abs(world.sample(x + j * 0.44 * side, z).h - h);
      return sum;
    };
    const side = cost(1) <= cost(-1) ? 1 : -1;
    const leader = world.leader;
    const guided = !!(
      leader?.visible &&
      leader.userData.onIce &&
      leader.position.distanceTo(player) < 15
    );
    event = world.slide = {
      time: 0,
      x,
      z,
      side,
      guided,
      offset: 0,
      guideStart: leader?.position.clone(),
      buried: false,
      dig: 0,
      cover: 0,
    };
    group.visible = true;
  }
  function advance(dt, slope) {
    cooldown = Math.max(0, cooldown - dt);
    if (!event) {
      const danger =
        world.snowRate > 0.71 &&
        slope > 0.42 &&
        player.z < baseZ - 12 &&
        player.z > topZ + 22 &&
        !world.haul;
      load = clamp(
        load +
          (danger
            ? dt * (0.8 + 0.5 * world.snowRate + 0.22 * world.gust)
            : -dt * 1.5),
        0,
        18,
      );
      if (load < 18 || !danger || cooldown > 0) return false;
      start();
    }
    const e = event,
      t = (e.time += dt),
      side = e.side,
      key = side > 0 ? "D" : "A";
    const approach = s(t, 9.3, 11.3),
      arrived = t >= 11.3;
    if (t < 8 && keys.has("Key" + key))
      e.offset = Math.min(2.65, e.offset + dt * 1.65);
    const safe = e.offset >= 2.05;
    if (t >= 8 && !safe) e.buried = true;
    const end = safe ? 12 : 20;
    const back = s(t, end, end + 2.3);
    player.x = e.x + side * e.offset * (1 - back);
    player.y = world.sample(player.x, e.z).h;
    e.dig = e.buried ? clamp((t - 11.3) / 8, 0, 1) : 0;
    e.cover = e.buried ? s(t, 8, 8.85) * (1 - s(e.dig, 0.05, 1)) : 0;
    e.swing = (e.dig * 5) % 1;
    e.message =
      t < 8
        ? safe
          ? "Stay here · Let the slide pass"
          : "Avalanche! Hold " +
            key +
            " · Move " +
            (side > 0 ? "right" : "left") +
            " to shelter · " +
            Math.ceil(8 - t) +
            " s"
        : safe
          ? t < 12
            ? "Stay clear of the snow"
            : "Back to the rope"
          : !arrived
            ? "Buried in snow"
            : e.dig < 1
              ? (e.guided ? "Digging you out" : "Digging free") +
                " · " +
                Math.floor(e.dig * 100) +
                "%"
              : "Clear · Regaining footing";
    if (e.guided) {
      const g = e.guideStart,
        move = s(t, 0.35, 3.3);
      const digX = player.x + side * 1.31;
      e.guideX = T.MathUtils.lerp(
        T.MathUtils.lerp(g.x, e.x + side * 2.68, move),
        digX,
        e.buried ? approach : 0,
      );
      e.guideZ = T.MathUtils.lerp(g.z, e.z + 0.04, e.buried ? approach : 0);
      e.guideX = T.MathUtils.lerp(e.guideX, g.x, back);
      e.guideZ = T.MathUtils.lerp(e.guideZ, g.z, back);
    }
    mound.visible = e.cover > 0.001;
    mound.position.copy(player);
    mound.scale.set(
      0.57 + 0.32 * e.cover,
      1.97 * e.cover,
      0.39 + 0.33 * e.cover,
    );
    blocks.count = 0;
    // Broken snow slabs accelerate down the terrain, followed by finer powder.
    for (let i = 0; i < 138; i++) {
      const seed = ((i * 73) % 139) / 139,
        age = t - 5.1 - seed * 2.8;
      if (age < 0 || age > 4.5) continue;
      const z = e.z - 16 + 1.9 * age * age;
      const x = e.x + Math.sin(i * 71.4 + age * 0.84) * 1.1;
      const size =
        (0.07 + 0.25 * (0.5 + 0.5 * Math.cos(i * 4))) *
        s(age, 0, 0.52) *
        (1 - s(age, 3.1, 4.5));
      dummy.position.set(
        x,
        world.sample(x, z).h +
          size * (0.52 + 0.76 * Math.abs(Math.sin(i + age * 3))),
        z,
      );
      centers.setXYZ(
        blocks.count,
        x + Math.sin(i * 17) * 0.48,
        dummy.position.y + 0.45 + 0.5 * Math.sin(i * 17 + age),
        z,
      );
      dummy.rotation.set(age * 3 + i, i * 1.7, age + i);
      dummy.scale.set(size, size * 1.18, size * 1.4);
      dummy.updateMatrix();
      blocks.setMatrixAt(blocks.count++, dummy.matrix);
    }
    geo.setDrawRange(0, blocks.count);
    centers.needsUpdate = true;
    plume.material.opacity = 0.53 * s(t, 5.1, 6) * (1 - s(t, 10.8, 12));
    if (e.buried && e.dig > 0 && e.dig < 1 && e.guided) {
      for (let i = 0; i < 26; i++) {
        const u = (e.swing - 0.51 - i * 0.003) * 2.6;
        if (u <= 0 || u >= 1) continue;
        dummy.position.set(
          e.guideX - side * 0.4 + side * u * (1 + i * 0.033),
          world.sample(e.guideX, e.guideZ).h + 0.69 + 2.1 * u - 3.1 * u * u,
          e.z + 0.36 + u * (i % 7) * 0.15,
        );
        dummy.scale.setScalar(0.024 + 0.032 * Math.abs(Math.sin(i)));
        dummy.updateMatrix();
        blocks.setMatrixAt(blocks.count++, dummy.matrix);
      }
    }
    blocks.instanceMatrix.needsUpdate = true;
    if (t >= end + 2.3) clear();
    return true;
  }
  return { advance, clear };
}
