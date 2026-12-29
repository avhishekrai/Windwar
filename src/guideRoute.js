import { summitApproachPath } from "./gokyoRoute.js";
import { baseZ, topZ, lineX } from "./summitRoute.js";

// Use horizontal route metres so progress survives bends, cliffs and storm slowdowns.
const path = [...summitApproachPath, [lineX(baseZ), baseZ]];
const lengths = [0];
for (let i = 1; i < path.length; i++) {
  const [x, z] = path[i],
    [a, b] = path[i - 1];
  lengths.push(lengths[i - 1] + Math.hypot(x - a, z - b));
}
export const station = lengths.at(-1),
  peak = station + baseZ - topZ;
export function guidePoint(s) {
  if (s >= station) {
    const z = Math.max(topZ, baseZ - (s - station));
    // Step clear of the flag and leave the player's lane open.
    return { x: lineX(z) + 0.83 * Math.max(0, 1 - (peak - s) / 1.7), z };
  }
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (lengths[m] > s) hi = m;
    else lo = m;
  }
  const t = Math.max(0, s - lengths[lo]) / (lengths[hi] - lengths[lo]);
  return {
    x: path[lo][0] * (1 - t) + path[hi][0] * t,
    z: path[lo][1] * (1 - t) + path[hi][1] * t,
  };
}
function project({ x, z }) {
  if (z <= baseZ && Math.abs(x - lineX(z)) < 9)
    return Math.min(peak, station + baseZ - z);
  let best = Infinity,
    s = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      dx = path[i][0] - a,
      dz = path[i][1] - b,
      L = lengths[i] - lengths[i - 1];
    const u = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (L * L)));
    const d = (a + dx * u - x) ** 2 + (b + dz * u - z) ** 2;
    if (d < best) {
      best = d;
      s = lengths[i - 1] + L * u;
    }
  }
  return s;
}
export function guideRoute() {
  let s = null,
    waiting = false,
    pace = 0;
  function reset(value = null) {
    s = Number.isFinite(value) ? Math.max(0, Math.min(peak, value)) : null;
    waiting = false;
    pace = 0;
  }
  function step(player, dt, attached, height, descending=false) {
    const at = guidePoint(s),
      gap = Math.hypot(player.x - at.x, player.z - at.z),
      along = project(player);
    if(descending&&s>=station){
      const prev=s,lead=3;const desired=attached?Math.min(1.8,Math.max(0,s-Math.max(station,along-lead))*1.5):0;
      pace+=(desired-pace)*(1-Math.exp(-dt*6));s=Math.max(station,s-pace*dt);
      const pos=guidePoint(s),ahead=guidePoint(Math.max(station,s-.65));
      return {...pos,s,delta:prev-s,waiting:gap>6,hold:s===station,climbing:s>station,done:false,yaw:s===station?0:Math.atan2(ahead.x-pos.x,ahead.z-pos.z),gap,slope:Math.max(0,(height(pos.x,pos.z)-height(ahead.x,ahead.z))/.65)};
    }
    const climbing = s >= station;
    const ahead = guidePoint(s + 0.6);
    const slope = (height(ahead.x, ahead.z) - height(at.x, at.z)) / 0.6;
    // Shorten horizontal separation on steep ice to keep both climbers in view.
    const lead = climbing ? Math.max(1.65, 4.2 / Math.hypot(1, slope)) : 7.5;
    if (along >= s || gap < lead * 0.58) waiting = false;
    else if (gap >= lead - 0.12) waiting = true;
    const limit =
      attached || s > station || along > station + 1 ? peak : station;
    const maxSpeed = climbing
      ? 2.4 / Math.hypot(1, slope)
      : Math.min(7.8, 3.2 + Math.max(0, along + 3 - s) * 1.18);
    const desired =
      waiting || s === limit
        ? 0
        : Math.min(maxSpeed, Math.max(0, along + lead - s) * 2);
    pace += (desired - pace) * (1 - Math.exp(-dt * 6));
    const previous = s;
    s = Math.min(limit, s + pace * dt);
    const pos = guidePoint(s),
      next = guidePoint(s + 0.65);
    const hold = s === station && !attached;
    return {
      ...pos,
      s,
      delta: s - previous,
      waiting: waiting || hold,
      hold,
      climbing: s > station && s < peak,
      done: s === peak,
      yaw: Math.atan2(next.x - pos.x, next.z - pos.z),
      gap,
      slope,
    };
  }
  return {
    step,
    reset,
    get progress() {
      return s;
    },
  };
}
