import {sleepDuration} from "./bedtime.js";
import * as T from "three";

// Each inner array is one bedroom. Only explicitly paired spouses share a bed.
export const families = {
  Aama: [["Aama"], ["Pema"]],
  Tara: [["Tara"], ["Harka Baje"]],
  Bir: [["Bir"], ["Dhanraj"]],
  Dipa: [["Dipa"], ["Kaji"]],
};
export const roomsFor = (owner) =>
  owner ? (families[owner] ?? [[owner]]) : [];
export function sleepingPlaces(owner) {
  return roomsFor(owner).flatMap((people, i) =>
    people.map((name, j) => ({
      name,
      room: i,
      x: (i ? 1.17 : -4.53) + (people.length === 2 ? (j ? 0.44 : -0.44) : 0),
      z: -3.64,
    })),
  );
}

// Build the private rooms behind the public sleeping bay, with an internal passage.
export function bedrooms(piece, owner, { wood, clay, stone, red, cream }) {
  const rooms = roomsFor(owner);
  if (!rooms.length) return;
  const end = rooms.length === 1 ? -2.12 : 2.24;
  const width = end + 5.65,
    cx = end - width / 2;
  piece(stone, cx, -0.93, -3.31, width, 2.12, 3.26);
  piece(wood, cx, 0.139, -3.31, width, 0.043, 3.26);
  piece(clay, cx, 1.18, -4.86, width, 2.36, 0.17);
  piece(red, cx, 0.32, -4.95, width, 0.36, 0.035);
  piece(wood, cx, 2.36, -3.29, width, 0.12, 3.24);
  for (const x of [-5.55, end - 0.09]) {
    piece(clay, x, 1.2, -3.28, 0.18, 2.4, 3.23);
    piece(wood, x, 1.18, -4.83, 0.21, 2.36, 0.224);
  }
  if (rooms.length > 1) {
    piece(clay, -2.12, 1.19, -4.02, 0.15, 2.38, 1.75);
    piece(wood, -2.12, 2.25, -2.38, 0.19, 0.18, 1.51);
    for (const z of [-3.13, -1.78]) piece(wood, -2.12, 1.2, z, 0.21, 2.4, 0.11);
  }
  for (let i = 0; i < 10; i++)
    piece(
      0x41464a,
      cx,
      2.88 - i * 0.062,
      -1.58 - i * 0.39,
      width + 0.62,
      0.105,
      0.46,
      -0.158,
    );
  for (const [i, people] of rooms.entries()) {
    const x = i ? 1.17 : -4.53,
      w = people.length === 2 ? 1.85 : 1.12;
    for (const side of [-1, 1])
      for (const k of [-1, 1])
        piece(
          wood,
          x + (w * 0.5 - 0.08) * side,
          0.39,
          -3.64 + 0.91 * k,
          0.112,
          0.46,
          0.112,
        );
    piece(wood, x, 0.49, -3.64, w, 0.165, 2.11);
    piece(wood, x, 0.69, -4.65, w, 0.68, 0.116);
    piece(cream, x, 0.636, -3.64, w - 0.02, 0.144, 2.02);
    for (let k = 0; k < people.length; k++)
      piece(
        0xffecd1,
        x + (people.length === 2 ? (k ? 0.44 : -0.44) : 0),
        0.762,
        -4.37,
        0.67,
        0.115,
        0.36,
      );
    // Timber headboard, bedside chest and a wall hanging in each room.
    for (let n = 0; n < 7; n++)
      piece(
        wood,
        x + ((n - 3) * w) / 7,
        0.89,
        -4.651,
        w / 7 - 0.008,
        0.51,
        0.135,
      );
    piece(wood, x, 1.146, -4.65, w + 0.06, 0.075, 0.17);
    piece(cream, x, 1.62, -4.75, 0.71, 0.74, 0.031);
    for (let n = -2; n <= 2; n++)
      piece(
        i ? 0x225454 : red,
        x + n * 0.115,
        1.62,
        -4.727,
        0.076,
        0.65,
        0.023,
      );
    for (let n = -1; n <= 1; n++)
      piece(0xe7b555, x + n * 0.21, 1.62, -4.703, 0.12, 0.12, 0.029, 0, 0.785);
    const chest = i ? -0.99 : -2.63;
    piece(wood, chest, 0.395, -4.41, 0.62, 0.47, 0.57);
    piece(wood, chest, 0.667, -4.41, 0.68, 0.084, 0.61);
    piece(0xc09249, chest, 0.49, -4.1, 0.107, 0.08, 0.043);
    const rug = i ? -0.37 : -3.14;
    piece(0x315151, rug, 0.173, -3.62, 0.85, 0.018, 1.86);
    for (const sign of [-1, 1])
      piece(0xe8af68, rug, 0.184, -3.62 + sign * 0.81, 0.85, 0.005, 0.07);
  }
}
export function nightBlock(d, x, z, y, r, h) {
  if (!d.beds.length || z > -1.52 + r) return;
  const end = d.beds.some((b) => b.room === 1) ? 2.24 : -2.12;
  if (
    x < -5.65 - r ||
    x > end + r ||
    z < -4.95 - r ||
    y + h < d.y - 1 ||
    y > d.y + 3.2
  )
    return;
  if (z > -1.72 - r) return Math.abs(x + 3.26) > 0.71 - r || y + h > d.y + 2.19;
  return (
    x < -5.45 + r ||
    x > end - 0.18 - r ||
    z < -4.77 + r ||
    y + h > d.y + 2.3 ||
    (Math.abs(x + 2.12) < 0.095 + r && z < -3.13 + r) ||
    (z < -2.59 + r &&
      y < d.y + 0.84 &&
      d.beds.some((b) => Math.abs(x - b.x) < 0.56 + r))
  );
}
// Turn in at the bedside, then reverse the approach after sitting up.
export function bedroomDuty(a, d, bed, dt, face, night) {
  const v = a.root.position;
  if (!a.bedRoute) {
    if (!night) return;
    a.bedRoute = { index: 0 };
  }
  const state = a.bedRoute;
  const aisle = bed.x + (bed.room ? -0.98 : 0.98);
  const lane=bed.room===1?.22:-.15;
  const path = [
    [lane, 2.52],
    [lane, 1.02],
    [0.05, 0.32],
    [-3.26, 0.32],
    [-3.26, -2.15],
    [aisle, -2.15],
    [aisle, bed.z],
  ];
  if (!night && !state.out) {
    state.out = true;
    state.rise = state.index === path.length ? sleepDuration+.25 : 0;
    a.root.userData.sleeping = false;
    state.index = Math.min(path.length - 1, state.index - 1);
  }
  if (state.rise > 0) {
    state.rise -= dt;
    return "idle";
  }
  if (state.index < 0) {
    a.bedRoute = null;
    a.root.userData.sleeping = false;
    return;
  }
  if (state.index === path.length) {
    face(a, v.x, v.z + 1, dt);
    a.root.userData.sleeping = true;
    a.root.userData.bedOffset = bed.x - aisle;
    return "sleep";
  }
  a.root.userData.sleeping = false;
  const [u, w] = path[state.index],
    x = d.x + u,
    z = d.z + w,
    dist = Math.hypot(v.x - x, v.z - z);
  if (state.index === 1 || (state.index === 0 && (state.out || dist < 0.9))) {
    d.passing = true;
    if (d.open < 0.84) return "idle";
  }
  if (dist < 0.04) {
    state.index += state.out ? -1 : 1;
    return "idle";
  }
  face(a, x, z, dt);
  const k = Math.min(1, (dt * (state.out&&a.root.userData.questWake?1.48:1.15)) / dist);
  v.x += (x - v.x) * k;
  v.z += (z - v.z) * k;
  v.y =
    w < 1.71 && v.z < d.z + 1.78
      ? d.y + 0.16
      : T.MathUtils.damp(v.y, d.y, 10, dt);
  return "idle";
}

// Advance only the solar clock. Physics still takes normal bounded steps.
export function sleepClock(hour, job, dt) {
  if (job?.kind !== "bed" || job.t < sleepDuration || job.exiting)
    return (hour + dt / 90) % 24;
  job.untilDawn ??= (6 - hour + 24) % 24 || 24;
  job.sleepRate ??= job.untilDawn / 13;
  const advance = Math.min(job.untilDawn, job.sleepRate * dt);
  job.untilDawn -= advance;
  if (job.untilDawn < 0.0001) {
    job.exiting = true;
    job.morning = true;
    return 6;
  }
  return (hour + advance) % 24;
}
