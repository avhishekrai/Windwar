import { bridgeMotion } from "./bridgeMotion.js";
import * as T from "three";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";
import { crossingHeight as H } from "./land.js";
const V = T.Vector3,
  up = new V(0, 1, 0),
  ease = T.MathUtils.smoothstep;
const near = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const duration = 13;
export function crossing(
  world,
  hero,
  ui,
  store,
  save,
  say,
  occupied = () => false,
) {
  const scene = world.scene,
    p = hero.root.position;
  store.rope ??= 0;
  let job,
    walked = 0,
    traffic = 0,
    last = -1;
  const span = new T.Group();
  scene.add(span);
  span.name = "Blue Thread Bridge";
  span.position.set(49, H, -82);
  const timbers = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.89 }),
    480,
  );
  timbers.castShadow = timbers.receiveShadow = true;
  timbers.frustumCulled = false;
  span.add(timbers);
  const dummy = new T.Object3D(),
    color = new T.Color();
  let count = 0;
  function piece(c, x, y, z, w, h, d, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.z = angle;
    dummy.updateMatrix();
    timbers.setMatrixAt(count, dummy.matrix);
    timbers.setColorAt(count++, color.setHex(c));
  }
  const top = (x, fixed) =>
    fixed
      ? -0.63 * Math.max(0, 1 - (x / 10) ** 2)
      : -3.4 * Math.max(0, (11 - Math.abs(x)) / 7.5) ** 3;
  const motion = bridgeMotion(
    timbers,
    hero,
    ui,
    top,
    () => !!store.bridge,
    occupied,
  );
  function build(t) {
    if (t === last) return;
    last = t;
    count = 0;
    const taut = ease(t, 0, 4),
      fill = ease(t, 4, 11.8),
      rail = ease(t, 2, 6);
    const y = (x) => T.MathUtils.lerp(top(x, false), top(x, true), taut);
    const rope = 0xc19153,
      wood = 0x543423;
    for (const side of [-1, 1]) {
      for (const r of [-1, 1]) {
        piece(wood, side * 10.4, 1.12, r * 1.28, 0.32, 4.32, 0.32);
        piece(0x79665a, side * 10.4, -0.3, r * 1.28, 0.81, 1.1, 0.81);
        for (let j = 0; j < 5; j++)
          piece(rope, side * 10.4, 2.42 + j * 0.09, r * 1.28, 0.4, 0.065, 0.4);
      }
      piece(wood, side * 10.4, 3, 0, 0.44, 0.29, 3.35);
      for (let i = 0; i < 24; i++) {
        const d = 11.75 - i * 0.5,
          x = side * d;
        const board = d >= 3.5 ? 1 : ease(fill * 7.8, 3.25 - d, 4.05 - d);
        if (board > 0) {
          const lift = (1 - board) * 0.85;
          const a = Math.atan2(y(x + 0.25) - y(x - 0.25), 0.5);
          piece(
            [0x905336, 0x724632, 0x9b6745, 0x75412a][i % 4],
            x,
            y(x) - 0.085 + lift,
            0,
            0.48 / Math.cos(a),
            0.17,
            2.48 * board,
            a + side * lift * 0.85,
          );
          if (board === 1)
            for (const r of [-1, 1])
              piece(0x40372f, x, y(x) + 0.006, r * 0.88, 0.054, 0.018, 0.054);
        }
        if (d > 10.5 || (d < 3.5 && rail === 0)) continue;
        const drop = d < 3.5 ? (1 - rail) * (3.5 - d) * 0.8 : 0;
        for (const r of [-1, 1]) {
          for (const line of [-0.19, 1.16, 1.5]) {
            const z = r * (line < 0 ? 0.92 : 1.18);
            const h = (q) =>
              y(q) + line + (line > 1.2 ? q * q * 0.0105 : 0) - drop;
            const a = Math.atan2(h(x + 0.25) - h(x - 0.25), 0.5);
            piece(
              line < 0 ? wood : rope,
              x,
              h(x),
              z,
              0.55 / Math.cos(a),
              line < 0 ? 0.13 : 0.061,
              0.072,
              a,
            );
          }
          if (i % 2 === 1)
            piece(
              rope,
              x,
              y(x) + 0.66 + x * x * 0.00525 - drop,
              r * 1.18,
              0.048,
              1.73 + x * x * 0.0105,
              0.048,
            );
        }
      }
    }
    timbers.count = count;
    if (t === 0 || t === duration) motion.capture();
    timbers.instanceMatrix.needsUpdate =
      timbers.instanceColor.needsUpdate = true;
  }
  build(store.bridge ? duration : 0);
  function mesh(parent, g, c, x, y, z) {
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color: c, roughness: 0.82 }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = true;
    return m;
  }
  const box = (parent, c, x, y, z, w, h, d) =>
    mesh(parent, new T.BoxGeometry(w, h, d), c, x, y, z);
  const coils = new T.Group();
  span.add(coils);
  box(span, 0x724631, -13, 0.34, 1.53, 1.64, 0.22, 0.78);
  for (const side of [-1, 1]) {
    box(span, 0x4e301d, -13 + side * 0.65, 0.12, 1.53, 0.14, 0.65, 0.63);
    for (let i = 0; i < 5; i++)
      mesh(
        coils,
        new T.TorusGeometry(0.28, 0.047, 7, 26),
        0xcfa058,
        -13 + side * 0.38,
        0.51 + i * 0.078,
        1.53,
      ).rotation.x = Math.PI / 2;
  }
  const anchor = new T.Group();
  span.add(anchor);
  box(anchor, 0x69432b, -11.6, 0.18, 0, 0.51, 0.47, 1.85);
  for (const z of [-0.77, 0.77])
    box(anchor, 0xc79b63, -11.6, 0.2, z, 0.54, 0.49, 0.075);
  const hammer = new T.Group();
  scene.add(hammer);
  box(hammer, 0x905536, 0, 0.115, 0, 0.036, 0.4, 0.036);
  box(hammer, 0x494542, 0, 0.29, 0, 0.17, 0.095, 0.093);
  hammer.visible = false;
  const lead = mesh(
    scene,
    new T.CylinderGeometry(0.025, 0.025, 1, 8),
    0xc19153,
    0,
    0,
    0,
  );
  lead.visible = false;
  // Harka's marker stands beyond the east abutment.
  box(span, 0x684530, 15, 0.81, 1, 0.12, 1.85, 0.12);
  for (let i = 0; i < 6; i++)
    box(
      span,
      0x317ea9,
      15,
      1.6 - i * 0.12,
      1.1 + i * 0.044,
      0.19,
      0.145,
      0.09,
    ).rotation.x = -0.34;
  const crew = new Set();
  const ready = () => store.wood >= 10 && store.rope >= 2;
  const atBank = () => near(p, 36, -82) < 3.5 && Math.abs(p.y - H) < 1;
  world.bridgeDeck = (x, z, y) => {
    const d = Math.abs(x - 49);
    if (
      d > 12 ||
      Math.abs(z + 82 - motion.side(x - 49)) > 1.21 ||
      (!store.bridge && d < 3.5)
    )
      return;
    const h = H + top(d, store.bridge) + motion.height(x - 49, z + 82);
    if (y >= h - 0.6) return h;
  };
  world.bridgeRail = (x, y, z, r) => {
    const d = Math.abs(x - 49);
    if (d > 10.65 || (!store.bridge && d < 3.5)) return false;
    const h = H + top(d, store.bridge) + motion.height(x - 49, z + 82);
    return (
      y > h - 0.35 &&
      y < h + 1.24 &&
      Math.abs(Math.abs(z + 82 - motion.side(x - 49)) - 1.18) < r + 0.045
    );
  };
  const old = ui.restorePose;
  let saved = [];
  ui.restorePose = () => {
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    if (saved.length) for (const k of ["l", "r"]) hero.setVisualGrip(k, 0);
    saved = [];
    old?.();
  };
  function pose(t) {
    const bones = hero.boneByName;
    const pull = t < 4,
      phase = (t * 1.6) % 1,
      hit = ease(phase, 0.42, 0.66) * (1 - ease(phase, 0.68, 1)),
      w = ease(t, 0, 0.52) * (1 - ease(t, 12.2, duration));
    const bend = pull ? 0.32 + 0.25 * Math.sin(t * 5) : 0.61 + 0.22 * hit;
    for (const [b, k] of [
      [bones.spine_03, bend],
      [bones.neck_01, 0.26],
    ]) {
      saved.push([b, b.quaternion.clone()]);
      const axis = new V(0, 0, -1).applyQuaternion(
        b.parent.getWorldQuaternion(new T.Quaternion()).invert(),
      );
      b.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(axis, k * w),
      );
    }
    for (const side of ["r", "l"]) {
      const r = side === "r";
      const target = p
        .clone()
        .add(
          new V(
            pull
              ? 0.5 + 0.22 * Math.sin(t * 5 + 0.3)
              : r
                ? 0.5 + 0.09 * hit
                : 0.59,
            pull ? 0.84 + 0.09 * Math.cos(t * 5) : r ? 0.89 - 0.39 * hit : 0.46,
            r ? 0.14 : -0.17,
          ),
        );
      for (const prefix of ["upperarm_", "lowerarm_", "hand_"]) {
        const b = bones[prefix + side];
        saved.push([b, b.quaternion.clone()]);
      }
      solveOarGrip(bones, side, target, new V(0, 0, 1), hero.root);
      for (const [b, q] of saved.slice(-3)) b.quaternion.slerp(q, 1 - w);
      hero.setVisualGrip(side, 0.93 * w);
      if (r) {
        lead.visible = pull;
        if (pull) {
          const hand = bones.hand_r.localToWorld(palmInHand(side)),
            tie = new V(38.6, H + 1.15, -80.8);
          lead.position.lerpVectors(hand, tie, 0.5);
          tie.sub(hand);
          lead.scale.y = tie.length();
          lead.quaternion.setFromUnitVectors(up, tie.normalize());
        }
        hammer.visible = !pull;
        hammer.scale.setScalar(w * ease(t, 4, 4.32));
        hammer.position.copy(bones.hand_r.localToWorld(palmInHand(side)));
        hammer.rotation.z = -0.5 - 1.23 * hit;
      }
    }
  }
  function cancel() {
    if (!job) return;
    ui.chore = job = null;
    hammer.visible = lead.visible = false;
    build(store.bridge ? duration : 0);
  }
  function start(code) {
    if (store.bridge || !atBank()) return false;
    if (code === "KeyG" && store.rope < 2) {
      store.rope = 2;
      save();
      say("Tara’s hemp coils · +2 rope");
      return true;
    }
    if (code !== "KeyR") return false;
    if (!ready()) {
      say("Gather 10 wood and 2 rope with G");
      return true;
    }
    ui.chore = job = {
      goal: new V(36.78, H, -82),
      yaw: Math.PI / 2,
      t: 0,
      started: false,
      crouch: false,
      wait: 0,
    };
    return true;
  }
  function update(dt, enabled) {
    ui.bridgeHint = "";
    span.visible = near(p, 49, -82) < 170;
    coils.visible = !store.bridge && store.rope < 2;
    anchor.visible = !store.bridge;
    if (!enabled && (!store.bridge || Math.abs(p.y - H) > 1.1)) {
      cancel();
      return;
    }
    if (store.bridge) {
      traffic += dt;
      if (!store.crossed) {
        const onFoot =
          Math.abs(p.z + 82 - motion.side(p.x - 49)) < 1.2 &&
          Math.abs(p.y - H) < 1;
        if (!onFoot) walked = 0;
        else if (p.x >= 36 && p.x <= 39) walked = 1;
        else if (walked === 1 && Math.abs(p.x - 49) < 1) walked = 2;
        else if (walked === 2 && p.x >= 60) {
          store.crossed = true;
          save();
          say(
            "Harka’s blue thread! Follow it back to the fork above the village.",
          );
        }
      }
      return;
    }
    if (!job) {
      if (atBank())
        ui.bridgeHint =
          (store.rope < 2 ? "G Take rope · " : "") +
          "R Repair bridge · " +
          store.wood +
          "/10 wood · " +
          store.rope +
          "/2 rope";
      return;
    }
    job.wait += dt;
    if (!job.started) {
      if (job.wait > 6) {
        cancel();
        say("Approach the middle of the west landing");
        return;
      }
      if (near(p, 36.78, -82) > 0.09 || ui.equip > 0) return;
      job.started = true;
    }
    if (crew.size < 2) {
      ui.bridgeHint =
        "Waiting for Bir and Tara · " + crew.size + "/2 · X Cancel";
      return;
    }
    job.t += dt;
    job.crouch = job.t > 0.12 && job.t < 12.4;
    if (job.t >= duration) {
      store.wood -= 10;
      store.rope -= 2;
      store.bridge = true;
      save();
      cancel();
      anchor.visible = false;
      say("Bridge restored · Walk across to Harka’s blue marker");
      return;
    }
    build(job.t);
    pose(job.t);
    ui.bridgeHint =
      (job.t < 4
        ? "Hauling lines"
        : job.t < 11.8
          ? "Fastening boards"
          : "Securing the rail") +
      " · " +
      Math.floor((100 * job.t) / duration) +
      "% · X Cancel";
  }
  // Follow the bank trail, taking turns to carry supplies over the span.
  function duty(a, dt, hour, weather, s) {
    const maya = a.name === "Maya",
      aama = a.name === "Aama",
      guest = maya || aama;
    if (!guest && a.name !== "Bir" && a.name !== "Tara") return;
    if (
      guest &&
      !a.route &&
      (!store.bridge ||
        s.stage < (maya ? 6 : 3) ||
        (s.stage >= 10 && s.stage < 12))
    )
      return;
    const bir = a.name === "Bir",
      v = a.root.position;
    const needed = !guest && !store.bridge && (job || near(p, 36, -82) < 38);
    const shift =
      store.bridge &&
      hour > 5.6 &&
      hour < 19.5 &&
      weather < 0.82 &&
      near(p, 49, -82) < 60;
    if (
      !a.route &&
      (needed ||
        (shift &&
          traffic > (bir ? 0 : maya ? 40 : aama ? 21 : 9) &&
          traffic >= (a.nextTrip || 0)))
    ) {
      const route = maya
        ? [
            [4, -98],
            [18, -88],
            [32, -81],
          ]
        : [
            ...(bir
              ? [
                  [21.5, -14.5],
                  [15.4, -14.5],
                  [15.4, -33],
                  [20, -39],
                ]
              : aama
                ? [
                    [12, -20],
                    [15.4, -20],
                    [15.4, -33],
                    [20, -39],
                  ]
                : [
                    [1, -32],
                    [13, -38],
                    [20, -39],
                  ]),
            [22, -52],
            [27, -68],
            [32, -81],
          ];
      a.wayHome = [...route].reverse().concat([a.pt]);
      const bankLane=bir||maya?-.88:.88;
      route.push([35, -82+bankLane], [37.68, -82+bankLane]);
      if (shift && near(v, 36, -82) < 5) route.length = 0;
      a.route = route;
      a.outbound = true;
    }
    if (!a.route) return;
    const lane = bir || maya ? -0.72 : 0.72;
    if (!a.route.length) {
      if (a.outbound && needed) {
        crew.add(a.name);
        a.root.rotation.y = bir ? 1.98 : 1.16;
        return job && crew.size === 2 ? "haul" : "carry";
      }
      crew.delete(a.name);
      if (a.outbound && store.bridge) {
        a.route.push([40, -82 + lane], [61, -82 + lane], [65, -82 + lane]);
        a.outbound = false;
      } else if (a.returning) {
        a.nextTrip = traffic + (guest ? 118 : 48);
        a.route = null;
        a.returning = false;
        return;
      } else {
        if (!a.outbound) a.route.push([61, -82 - lane], [38, -82 - lane]);
        a.route.push(...a.wayHome);
        a.returning = true;
        a.outbound = false;
      }
    }
    if (a.deckOffset) {
      v.z -= a.deckOffset;
      a.deckOffset = 0;
    }
    const [x, z] = a.route[0],
      dx = x - v.x,
      dz = z - v.z,
      d = Math.hypot(dx, dz),
      step = Math.min(d, dt * (needed ? 2.7 : 1.55) * (a.bridgeReaction?.speed ?? 1));
    if (d > 0.001) {
      const angle = Math.atan2(dx, dz) - a.root.rotation.y;
      a.root.rotation.y +=
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-9 * dt));
      v.x += (dx * step) / d;
      v.z += (dz * step) / d;
    }
    motion.passenger(a, step, dt);
    v.y = world.bridgeDeck(v.x, v.z, H) ?? world.heightAt(v.x, v.z);
    if (d < 0.09) a.route.shift();
    const br=a.bridgeReaction;
    return br && br.phase!=="steady" ? "bridge" : "carry";
  }
  function advance(dt, grounded, speed) {
    if (!job) motion.advance(dt, grounded, speed);
  }
  return {
    start,
    cancel,
    update,
    duty,
    advance,
    balance: motion.balance,
    side: motion.side,
    sampleRail: motion.sampleRail,
    reaction: motion.reaction,
    speed: motion.speed,
  };
}
