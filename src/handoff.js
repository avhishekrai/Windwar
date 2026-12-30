import * as T from "three";
import { solveOarGrip, palmInHand } from "./rowingGrip.js";
const V = T.Vector3,
  ease = T.MathUtils.smoothstep;
// All props are reusable and modelled at hand scale.
function parcel(key) {
  const group = new T.Group();
  group.name = "Exchange · " + key;
  function part(geo, c, x = 0, y = 0, z = 0, metalness = 0) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: c,
        metalness,
        roughness: metalness ? 0.36 : 0.74,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }
  const box = (x, y, z, c, ...p) => part(new T.BoxGeometry(x, y, z), c, ...p);
  const tube = (r, h, c, ...p) =>
    part(new T.CylinderGeometry(r, r, h, 14), c, ...p);
  const orb = (c, ...p) => part(new T.SphereGeometry(1, 12, 9), c, ...p);
  const twine = 0xd6b372;
  if (key === "porridge") {
    part(new T.CylinderGeometry(.115,.073,.105,32),0x99542c,0,.048,0,.41);
    part(new T.TorusGeometry(.113,.006,8,32),0xe6b36f,0,.1,0,.55).rotation.x=Math.PI/2;
    tube(.106,.009,0xdba456,0,.091);
    for(let i=0;i<32;i++){
      const r=.092*Math.sqrt(i/32);
      orb(i%3?0xf5cb83:0x905f30,r*Math.sin(i*2.4),.096,r*Math.cos(i*2.4)).scale.set(.006,.003,.005);
    }
  } else if (key === "money") {
    orb(0x814629).scale.set(0.053, 0.056, 0.042);
    tube(0.031, 0.03, 0x633721, 0, 0.054);
    tube(0.034, 0.009, twine, 0, 0.046);
    for (let i = 0; i < 4; i++)
      tube(
        0.023,
        0.007,
        0xe6aa42,
        0,
        0.073 + i * 0.008,
        0.006,
        0.73,
      ).rotation.x = 0.16;
  } else if (key === "knife" || key === "hatchet") {
    const axe = key === "hatchet";
    tube(0.016, axe ? 0.34 : 0.14, 0x824323);
    box(
      axe ? 0.14 : 0.045,
      axe ? 0.077 : 0.16,
      0.021,
      0x979da0,
      axe ? 0.039 : 0,
      axe ? 0.124 : 0.15,
      0,
      0.6,
    );
    tube(0.019, 0.012, twine, 0, 0.06);
  } else if (key === "milk") {
    tube(0.05, 0.135, 0xa35e36);
    tube(0.033, 0.048, 0xc67b4d, 0, 0.077);
    tube(0.037, 0.013, twine, 0, 0.103);
  } else if (key === "rope") {
    for (let i = 0; i < 5; i++)
      part(
        new T.TorusGeometry(0.085, 0.009, 6, 28),
        i % 2 ? twine : 0xa67541,
        0,
        0,
        0.016 * i - 0.032,
      );
    box(0.034, 0.032, 0.09, 0x684122, 0, 0.08);
  } else if (key === "wood" || key === "hides") {
    for (let i = 0; i < 3; i++)
      tube(
        key === "wood" ? 0.031 : 0.042,
        0.29,
        key === "wood" ? 0x6a3921 : 0xa86c41,
        (i - 1) * 0.052,
        i === 1 ? 0.04 : 0,
      ).rotation.x = Math.PI / 2;
    for (const z of [-0.075, 0.075])
      part(
        new T.TorusGeometry(0.08, 0.006, 6, 18),
        twine,
        0,
        0.012,
        z,
      ).scale.y = 0.78;
  } else if (key === "stone")
    part(new T.DodecahedronGeometry(0.085), 0x88817b).scale.y = 0.75;
  else if (key === "eggs") orb(0xffdfae).scale.set(0.032, 0.044, 0.032);
  else if (key === "meat") orb(0x9d493a).scale.set(0.083, 0.055, 0.094);
  else if (key === "cooked") {
    part(new T.CylinderGeometry(0.088, 0.05, 0.059, 16), 0x885131);
    orb(0xe5b768, 0, 0.029).scale.set(0.078, 0.024, 0.078);
  } else {
    orb(key === "seeds" ? 0x89804e : 0xcfa068).scale.set(0.073, 0.085, 0.061);
    tube(0.034, 0.05, 0xa8835a, 0, 0.079);
    tube(0.037, 0.009, twine, 0, 0.068);
  }
  return group;
}
export function exchanges(scene, hero) {
  const stock = new Map(),
    rest = [];
  function undo() {
    for (const [bone, q] of rest) bone.quaternion.copy(q);
    if (rest.length)
      for (const side of ["l", "r"]) hero.setVisualGrip?.(side, 0);
    rest.length = 0;
  }
  function prop(job, key) {
    const id = (job.player ? "player" : "neighbor") + key;
    if (!stock.has(id)) {
      const obj = parcel(key);
      stock.set(id, obj);
      scene.add(obj);
    }
    return stock.get(id);
  }
  function clear(job) {
    for (const key of [job.key, "money"]) {
      const item = stock.get((job.player ? "player" : "neighbor") + key);
      if (item) item.visible = false;
    }
    if (job.player) undo();
  }
  function pose(job) {
    const { seller, buyer, t } = job;
    const bones = (a) => (a === hero ? hero.boneByName : a.tradeBones);
    if (!bones(seller) || !bones(buyer)) return;
    const mid = seller.root.position.clone().lerp(buyer.root.position, 0.5);
    const forward = buyer.root.position.clone().sub(seller.root.position);
    forward.y = 0;
    forward.normalize();
    const right = new V(-forward.z, 0, forward.x);
    for (const a of [seller, buyer]) {
      const b = bones(a);
      if (a === hero)
        for (const name of [
          "spine_02",
          "head",
          "upperarm_r",
          "lowerarm_r",
          "hand_r",
          "upperarm_l",
          "lowerarm_l",
          "hand_l",
        ]) {
          const bone = b[name];
          rest.push([bone, bone.quaternion.clone()]);
        }
      const lean =
        ease(t, 0.27, 1.08) *
        (1 - ease(t, job.price ? 2.42 : 1.3, job.price ? 3.22 : 2.12));
      b.spine_02.rotation.x += lean * 0.096;
      b.head.rotation.x +=
        lean * 0.16 + 0.09 * Math.sin(Math.PI * ease(t, 2.61, 3.19));
    }
    function pass(key, giver, t0) {
      const item = prop(job, key),
        u = t - t0;
      item.visible = u > 0.08 && u < 1.88;
      if (!item.visible) return;
      const receiver = giver === seller ? buyer : seller;
      // Both actors use the same contact point, with opposite sides of the parcel in their palms.
      const contact = key === "money" || key === "eggs" ? 0.031 : 0.05;
      const meeting = mid
        .clone()
        .addScaledVector(right, giver === seller ? 0.17 : -0.17);
      meeting.y += 1.18 + (key === "money" ? 0.03 : 0);
      const hands = [];
      for (const a of [giver, receiver]) {
        const give = a === giver,
          side = give ? "r" : "l",
          b = bones(a),
          sign = a === seller ? 1 : -1;
        const reach =
          ease(u, give ? 0.26 : 0.44, 0.91) *
          (1 - ease(u, 1.09, give ? 1.52 : 1.72));
        const w =
          ease(u, give ? 0 : 0.22, give ? 0.28 : 0.57) *
          (1 - ease(u, give ? 1.27 : 1.68, give ? 1.74 : 2.02));
        const curl =
          ease(u, give ? 0.06 : 0.76, give ? 0.25 : 1) *
          (1 - ease(u, give ? 1 : 1.62, give ? 1.22 : 1.88));
        const target = a.root.position
          .clone()
          .addScaledVector(right, (give ? 1 : -1) * sign * 0.265)
          .addScaledVector(forward, sign * 0.14);
        target.y += 0.96;
        target.lerp(
          meeting.clone().addScaledVector(forward, -sign * contact),
          reach,
        );
        target.y += 0.092 * Math.sin(Math.PI * reach);
        const arm = ["upperarm", "lowerarm", "hand"].map(
            (n) => b[n + "_" + side],
          ),
          qs = arm.map((n) => n.quaternion.clone());
        solveOarGrip(b, side, target, new V(0, 1, 0.04), a.root);
        arm.forEach((n, i) => n.quaternion.slerp(qs[i], 1 - w));
        if (a === hero) hero.setVisualGrip?.(side, curl * 0.79);
        hands.push(
          b["hand_" + side]
            .localToWorld(palmInHand(side))
            .addScaledVector(forward, sign * contact),
        );
      }
      item.position.copy(hands[0]).lerp(hands[1], ease(u, 0.86, 1.13));
      item.rotation.set(
        0.09 * Math.sin(u * 3),
        Math.atan2(forward.x, forward.z),
        0.1 * Math.cos(u * 3),
      );
      item.scale.setScalar(ease(u, 0.08, 0.24) * (1 - ease(u, 1.68, 1.88)));
    }
    pass(job.key, seller, 0);
    if (job.price) pass("money", buyer, 1.23);
  }
  return { undo, pose, clear };
}
