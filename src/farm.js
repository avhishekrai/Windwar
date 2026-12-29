import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { farmRig } from "./farmRig.js";
import { random } from "./land.js";

function buildYard(world, group) {
  const pieces = [],
    wood = 0x71462c,
    oak = 0x97623b,
    hay = 0xc49a4e;
  const box = new T.BoxGeometry();
  function plank(x, h, z, w, y, d, c, angle = 0) {
    const g = box
      .clone()
      .scale(w, y, d)
      .rotateZ(angle)
      .translate(x, world.heightAt(x, z) + h, z);
    const color = new T.Color(c),
      rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  // Open cattle shed and dry goat stalls with a slatted rear wall.
  for (const z of [-19.5, -23, -26.5, -30]) {
    for (const x of [-9.6, -6.55]) {
      plank(x, 1.21, z, 0.16, 2.55, 0.16, wood);
      world.landmarks.push([x, world.heightAt(x, z), z, 0.115, 2.5]);
    }
  }
  for (let i = 0; i < 10; i++)
    plank(
      -9.6,
      0.16 + i * 0.213,
      -24.75,
      0.13,
      0.195,
      10.6,
      i % 2 ? oak : wood,
    );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      plank(
        -8.1 + side * (i + 0.5) * 0.31,
        3.07 - i * 0.106,
        -24.75,
        0.38,
        0.092,
        11.35,
        i % 2 ? 0x494642 : 0x54544d,
        -side * 0.33,
      );
    plank(-8.1 + side * 1.56, 2.35, -24.75, 0.16, 0.21, 10.9, wood);
  }
  for (let i = 0; i < 4; i++)
    plank(-8.1, 0.06, -20.85 - i * 2.47, 2.42, 0.12, 2.21, hay);
  // Low roost and a sloping coop roof.
  for (let i = 0; i < 7; i++)
    plank(-2.95, 0.13 + i * 0.136, -18.67, 2.38, 0.13, 0.1, i % 2 ? oak : wood);
  plank(-2.95, 1.07, -18.25, 2.75, 0.13, 1.68, 0x513e33, 0.09);
  for (const x of [-4.04, -1.86])
    plank(x, 0.46, -18.22, 0.11, 1.18, 1.04, wood);
  for (const z of [-22, -28.6]) {
    for (const side of [-1, 1])
      plank(-1.86 + side * 0.31, 0.22, z, 0.071, 0.42, 2.75, oak);
    for (const side of [-1, 1])
      plank(-1.86, 0.22, z + side * 1.36, 0.66, 0.42, 0.07, wood);
    plank(-1.86, 0.22, z, 0.63, 0.42, 0.055, wood);
    plank(-1.86, 0.24, z + 0.67, 0.56, 0.07, 1.28, 0x608993);
    world.landmarks.push([-1.86, 30.5, z, 0.36, 0.43]);
  }
  for (const x of [-0.75, -0.32]) plank(x, 0.056, -16.5, 0.04, 0.12, 0.85, oak);
  plank(-0.535, 0.067, -16.5, 0.42, 0.044, 0.85, 0x6194a9);
  const structure = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
  structure.castShadow = structure.receiveShadow = true;
  group.add(structure);
  return [0, 1, 2].map((i) => {
    const pile = new T.Mesh(
      new T.BoxGeometry(0.53, 0.24, 1.26),
      new T.MeshStandardMaterial({ color: hay, roughness: 1 }),
    );
    pile.position.set(-1.86, 30.72, i === 0 ? -22.67 : -29.27);
    group.add(pile);
    if (i === 2) {
      pile.visible = false;
      const grains = new T.InstancedMesh(
          new T.SphereGeometry(0.02, 5, 4),
          pile.material,
          52,
        ),
        rng = random(762);
      for (let j = 0; j < 52; j++)
        grains.setMatrixAt(
          j,
          new T.Matrix4().makeTranslation(
            0.35 + rng() * 1.2,
            30.529,
            -17.6 + rng() * 1.3,
          ),
        );
      group.add(grains);
      return grains;
    }
    return pile;
  });
}
const specs = [
  ["Cow", 0, 1.4, -5, -21],
  ["Cow", 0, 1.29, -4.8, -24.3],
  ["Boer goat", 1, 0.89, -5.1, -27],
  ["Boer goat", 1, 0.8, -4, -29.4],
  ["Boer kid", 1, 0.53, -5.7, -28.7],
  ["Hen", 2, 0.39, 0.25, -15.4],
  ["Rooster", 3, 0.51, 1.3, -18],
  ["Hen", 4, 0.37, -0.85, -17.5],
  ["Chick", 5, 0.17, -0.18, -16],
  ["Chick", 5, 0.16, -0.58, -15.9],
];
const limits = [
  [-6.15, -3.42, -24.9, -20.1],
  [-6.36, -2.99, -30, -26],
  [-1.46, 2.45, -19.24, -14.5],
];
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function farm(world, bank) {
  const group = new T.Group();
  group.name = "Village livestock";
  world.scene.add(group);
  const feed = buildYard(world, group),
    rng = random(4701);
  let t = 0;
  const stations = feed.map((pile, i) => ({
    pile,
    food: 0.14,
    next: [6, 32, 1][i],
    serving: 0,
    visits: 0,
  }));
  const shadowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;void main(){gl_FragColor=vec4(.08,.048,.022,.41*pow(max(0.,1.-length(v*2.-1.)),1.6));}",
  });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pours = stations.map(() => {
    const grain = new T.InstancedMesh(
      new T.SphereGeometry(0.017, 5, 4),
      new T.MeshStandardMaterial({ color: 0xdca958 }),
      32,
    );
    grain.visible = false;
    grain.frustumCulled = false;
    group.add(grain);
    return grain;
  });
  const transform = new T.Matrix4();
  const herd = specs.map(([name, type, height, x, z], i) => {
    const { mesh, pose } = farmRig(bank, type, height);
    mesh.position.set(x, world.heightAt(x, z), z);
    mesh.name = name;
    mesh.rotation.y = rng() * 6.28;
    group.add(mesh);
    const shadow = new T.Mesh(plane, shadowMat);
    shadow.scale.set(height * 1.48, 1, height * 2.5);
    group.add(shadow);
    return {
      shadow,
      i,
      name,
      type,
      height,
      mesh,
      pose,
      kind: Math.min(type, 2),
      p: mesh.position,
      mode: "graze",
      speed: 0,
      time: 0,
      hold: 0,
      thirst: rng() * 0.7,
      hunger: 0.45 + rng() * 0.4,
      phase: rng() * 19,
      radius: type === 0 ? 0.79 : type === 1 ? 0.42 : 0.145,
    };
  });
  function care(a, hour, weather) {
    if (hour < 5.5 || hour > 19.5 || weather > 0.81) return;
    const i =
      a.name === "Bir"
        ? 0
        : a.name === "Tara"
          ? stations[2].next <= stations[1].next
            ? 2
            : 1
          : -1;
    if (i < 0) return;
    const st = stations[i];
    if (t < st.next) return;
    const x = i === 2 ? 0.87 : -1.02,
      z = [-22, -28.6, -15.75][i],
      v = a.root.position;
    // Walk around the hearth and use the corridor beside the troughs.
    const crossing = i === 0 && v.x > -0.8 && Math.abs(v.z + 15.1) > 0.3;
    const via = i === 1 && v.x < -1.22 && v.z > -19;
    const gx = crossing ? v.x : via ? -0.8 : x,
      gz = crossing ? -15.1 : via ? -15.2 : i === 0 && v.x > -0.8 ? -15.1 : z;
    const at = Math.hypot(x - v.x, z - v.z) < 0.15;
    return {
      gx,
      gz,
      at,
      look: i === 2 ? [1, -17] : [-1.86, z - 0.65],
      serve(dt) {
        st.serving += dt;
        const stream = pours[i];
        stream.visible = st.serving > 0.63 && st.serving < 3.7;
        if (stream.visible) {
          const dx = i === 2 ? 0.13 : -0.84,
            dz = i === 2 ? -1.25 : -0.65;
          for (let n = 0; n < 32; n++) {
            const u = (n / 32 + t * 1.86) % 1;
            const r = (i === 2 ? 0.43 : 0.15) * u;
            const y =
              world.heightAt(x, z) + 0.87 - (i === 2 ? 0.84 : 0.55) * u * u;
            stream.setMatrixAt(
              n,
              transform.makeTranslation(
                x + dx * (0.57 + 0.43 * u) + r * Math.sin(n * 17),
                y,
                z + dz * (0.57 + 0.43 * u) + r * Math.cos(n * 7),
              ),
            );
          }
          stream.instanceMatrix.needsUpdate = true;
        }

        if (st.serving > 1.1) {
          st.food = 1;
          st.pile.visible = true;
        }
        if (st.serving >= 4) {
          st.serving = 0;
          st.visits++;
          st.next = t + [93, 88, 61][i];
        }
      },
    };
  }
  function update(dt, player, hour, weather) {
    group.visible = Math.hypot(player.x + 4, player.z + 23) < 94;
    if (!group.visible || !dt) return;
    t += dt;
    const shelter = hour < 5.65 || hour > 18.95 || weather > 0.76;
    for (const [i, st] of stations.entries()) {
      pours[i].visible = false;
      st.pile.visible = st.food > 0.01;
      if (i < 2) st.pile.scale.y = 0.1 + 0.9 * st.food;
    }
    for (const a of herd) {
      const { p, i, kind: k, mesh } = a,
        bird = k === 2,
        st = stations[k],
        chick = a.type === 5,
        dam = chick ? herd[5] : i === 4 ? herd[2] : null;
      const [x0, x1, z0, z1] = limits[k];
      const asleep=(hour>=19.5||hour<5.7);
      // Rise before taking a step, leaving damp daytime shelter poses distinct.
      if(!asleep&&a.mesh.userData.settled>0){
        a.speed=0;a.sleeping=false;
        a.pose(dt,t+a.phase,0,"rest",false);
        continue;
      }
      a.calm=Math.max(0,(a.calm||0)-dt);
      a.chew=Math.max(0,(a.chew||0)-dt);
      if(a.tended||a.chew>0){
        a.speed=0;a.hold=0;
        a.action=a.chew>0?"feed":"graze";
        a.pose(dt,t+a.phase,0,a.action);
        continue;
      }
      a.hold -= dt;
      a.time += dt;
      a.thirst = Math.min(1, a.thirst + dt / 104);
      a.hunger = Math.min(1, a.hunger + dt / 78);
      const d = distance(p, player),
        startle = !a.calm && d < (bird ? 1.08 : k === 1 ? 1.26 : 1.52) && !shelter;
      const under = bird
        ? { x: -3.75 + (i - 5) * 0.4, z: -18.08 }
        : { x: -8.1, z: [-21, -24.45, -27.36, -28.55, -29.55][i] };
      const choose = (mode, x, z, hold) => {
        a.mode = mode;
        a.target = { x, z };
        a.hold = hold;
        a.time = 0;
      };
      const busy = (mode) =>
        !bird && herd.some((b) => b !== a && b.kind === k && b.mode === mode);
      const feeding = st.food > 0.08 && a.hunger > 0.2 && !busy("feed");
      if (shelter && a.mode !== "home") choose("home", under.x, under.z, 10);
      else if (!shelter) {
        if (startle && a.mode !== "flee") {
          const angle =
            Math.atan2(p.x - player.x, p.z - player.z) + rng() - 0.5;
          choose(
            "flee",
            T.MathUtils.clamp(p.x + Math.sin(angle) * 2, x0, x1),
            T.MathUtils.clamp(p.z + Math.cos(angle) * 2, z0, z1),
            2,
          );
        } else if (
          dam &&
          distance(p, dam.p) > 1.95 &&
          !startle &&
          !feeding &&
          a.mode !== "drink" &&
          a.mode !== "feed"
        )
          choose("follow", dam.p.x + 0.38, dam.p.z - 0.36, 1);
        else if (
          a.hold <= 0 ||
          a.mode === "home" ||
          (feeding && a.mode !== "feed" && !startle && a.mode !== "flee")
        ) {
          const z = k === 0 ? -22 : -28.6;
          if (a.thirst > 0.78 && !busy("drink"))
            choose(
              "drink",
              bird ? -0.03 : k === 0 ? -3.16 : -2.58,
              bird ? -16.76 + 0.13 * (i - 5) : z + 0.68,
              9,
            );
          else if (feeding)
            choose(
              "feed",
              bird ? 0.36 + (i - 5) * 0.28 : k === 0 ? -3.16 : -2.58,
              bird ? -17.48 + (i % 2) * 0.62 : z - 0.65,
              12,
            );
          else if (rng() < 0.25) choose("watch", p.x, p.z, 1 + rng() * 3);
          else
            choose(
              "graze",
              x0 + rng() * (x1 - x0),
              z0 + rng() * (z1 - z0),
              5 + 5 * rng(),
            );
        }
      }
      // Approach a stall through its opening before turning into the bed.
      let target = a.target || p;
      if (
        !bird &&
        a.mode === "home" &&
        p.x > -6.6 &&
        Math.abs(p.z - under.z) > 0.19
      )
        target = { x: -5.6, z: under.z };
      const dist = distance(p, target),
        near = dist < (bird ? 0.15 : 0.27) && target === a.target;
      let dx = target.x - p.x,
        dz = target.z - p.z;
      if (!near) {
        dx /= dist;
        dz /= dist;
      }
      for (const b of herd) {
        if (a === b) continue;
        const gap = distance(p, b.p),
          space = a.radius + b.radius;
        if (gap < space && gap > 0.001) {
          const push = (1 - gap / space) * 2;
          dx += ((p.x - b.p.x) / gap) * push;
          dz += ((p.z - b.p.z) / gap) * push;
        }
      }
      const waiting =
        ((!bird && a.mode === "feed") || a.mode === "drink") && near;
      const yaw = waiting
        ? ((bird ? -1 : 1) * Math.PI) / 2
        : Math.hypot(dx, dz) > 0.075
          ? Math.atan2(dx, dz)
          : mesh.rotation.y;
      const diff = wrap(yaw - mesh.rotation.y);
      mesh.rotation.y += T.MathUtils.clamp(
        diff,
        -dt * (bird ? 6 : 2.25),
        dt * (bird ? 6 : 2.25),
      );
      const desired = near
        ? 0
        : (a.mode === "flee" ? 2.18 : bird ? 0.77 : k ? 0.92 : 0.69) *
          Math.max(0.05, Math.cos(diff));
      a.speed = T.MathUtils.damp(a.speed, desired, 6, dt);
      const nx = p.x + Math.sin(mesh.rotation.y) * a.speed * dt,
        nz = p.z + Math.cos(mesh.rotation.y) * a.speed * dt,
        y = world.heightAt(nx, nz);
      if (
        !world.blocked(nx, y + 0.14, nz, bird ? 0.08 : k ? 0.21 : 0.31, 1) &&
        Math.abs(y - p.y) < 0.25
      )
        p.set(nx, y, nz);
      else {
        a.speed = 0;
        a.hold = 0;
        const forward = Math.atan2(dx, dz);
        for (const shift of [0.8, -0.8, 1.25, -1.25, 1.65, -1.65]) {
          const turn = forward + shift,
            tx = p.x + Math.sin(turn) * dt * 0.76,
            tz = p.z + Math.cos(turn) * dt * 0.76;
          if (
            !world.blocked(tx, y + 0.14, tz, bird ? 0.08 : k ? 0.21 : 0.31, 1)
          ) {
            p.set(tx, world.heightAt(tx, tz), tz);
            a.speed = 0.76;
            break;
          }
        }
      }
      let action = near ? (a.mode === "home" ? "rest" : a.mode) : "walk";
      if (action === "drink") a.thirst = Math.max(0, a.thirst - dt * 0.26);
      if (action === "feed") {
        a.hunger = Math.max(0, a.hunger - dt * 0.13);
        st.food = Math.max(0, st.food - dt * 0.035);
        if (!st.food) a.hold = 0;
      }
      if (action === "graze") a.hunger = Math.max(0.24, a.hunger - dt * 0.024);
      if (action === "feed" && a.hunger < 0.04) a.hold = 0;
      const onStraw=!bird&&Math.abs(p.x+8.1)<1.21&&p.z< -19.71;
      p.y=world.heightAt(p.x,p.z)+(onStraw?.12:0);
      a.shadow.position.copy(p);
      a.shadow.position.y += 0.026;
      a.shadow.rotation.y = mesh.rotation.y;
      a.action = action;
      a.sleeping=asleep&&action==="rest"&&a.speed<.05;
      a.pose(dt, t + a.phase, a.speed, action,a.sleeping);
    }
  }
  return { herd, stations, care, update };
}
