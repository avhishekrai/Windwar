import * as T from "three";
import { lineX, baseZ, topZ } from "./summitRoute.js";
const { clamp } = T.MathUtils;
const s = (lo, hi, x) => T.MathUtils.smoothstep(x, lo, hi);
// Wind fronts move across the passes. Sheltered basins get shorter flurries.
export function mountainWeather(p, t, weather, automatic, storm, covered) {
  const pass = Math.exp(-(((p.x - 954) / 96) ** 2 + ((p.z + 1308) / 108) ** 2));
  const exposure = Math.max(pass, s(40, 350, p.y), 0.65 * s(820, 1200, -p.z));
  const front = 0.5 + 0.5 * Math.cos(t * 0.082 + p.x * 0.014 + p.z * 0.01);
  const gust = s(
    0.55,
    0.96,
    0.5 +
      0.32 * Math.sin(t * 0.34 + p.z * 0.024) +
      0.22 * Math.sin(t * 0.78 + p.x * 0.03),
  );
  const wind = covered
    ? 0
    : clamp(
        (0.18 + weather * 0.5 + exposure * 0.18) * gust + storm * 0.55,
        0,
        1,
      );
  const snow = covered
    ? 0
    : automatic
      ? Math.max(storm, (0.25 + 0.75 * exposure) * s(0.24, 0.93, front) * 0.9)
      : storm;
  return {
    wind,
    snow,
    cover: covered
      ? 0
      : automatic
        ? weather * (0.37 + 0.63 * exposure) * (0.52 + 0.48 * front)
        : weather,
  };
}
export function safety(world, p) {
  let strain = 0,
    rest = 0;
  const rescue = { time: 0, anchor: 0, drop: 0, pull: 0, hang: 0 };
  function available() {
    const g = world.leader;
    return (
      g?.visible &&
      g.userData.onIce &&
      g.position.z < p.z - 0.35 &&
      g.position.distanceTo(p) < 13
    );
  }
  function clear() {
    world.haul = null;
    strain = 0;
    rest = 18;
  }
  function advance(dt, input, slope, oxygen, storm, fall = false) {
    rest = Math.max(0, rest - dt);
    if (!world.haul) {
      if (!available() || p.z > baseZ - 5 || p.z < topZ + 6) {
        strain = 0;
        return false;
      }
      const exertion = input > 0 && slope > 0.5;
      strain = clamp(
        strain +
          dt *
            (exertion && rest === 0
              ? 0.008 +
                0.026 * storm +
                0.036 * (world.gust || 0) +
                0.012 * (1 - oxygen / 100)
              : -0.045),
        0,
        1,
      );
      if (strain < 1 && !fall) return false;
      rescue.anchor = p.z;
      rescue.drop = 3.35 / Math.hypot(1, slope);
      rescue.time = 0;
      if (fall) {
        rescue.drop = Math.min(
          rescue.drop,
          p.z - world.leader.position.z - 0.25,
        );
        rescue.anchor = p.z - rescue.drop;
        rescue.time = 0.7;
      }
      world.haul = rescue;
    }
    rescue.time += dt;
    const t = rescue.time,
      u = clamp((t - 1.12) / 4.8, 0, 1) * 4;
    const stroke = u - Math.floor(u);
    rescue.pull = s(0.1, 0.7, stroke) * (1 - s(0.71, 1, stroke));
    const raised = (Math.floor(u) + s(0.12, 0.71, stroke)) / 4;
    rescue.hang = s(0, 0.66, t) * (1 - s(5.5, 6.35, t));
    const displacement =
      t < 0.7
        ? (t / 0.7) ** 2
        : 1 + 0.06 * Math.sin((t - 0.7) * 13) * Math.exp(-5 * (t - 0.7));
    p.z = rescue.anchor + rescue.drop * displacement * (1 - raised);
    p.x =
      lineX(p.z) + 0.24 * rescue.hang * Math.sin(t * 3.4) * Math.exp(-0.45 * t);
    p.y = world.sample(p.x, p.z).h;
    if (t >= 6.4) clear();
    return true;
  }
  return {
    advance,
    clear,
    available,
    get strain() {
      return strain;
    },
  };
}
export function rescueLine(gear) {
  const rope = new T.Mesh(
    new T.CylinderGeometry(0.016, 0.016, 1, 8),
    new T.MeshStandardMaterial({ color: 0xffb52c }),
  );
  rope.name = "Rescue line";
  gear.add(rope);
  return (from, to) => {
    rope.visible = !!to;
    if (!to) return;
    const v = to.clone().sub(from);
    rope.position.copy(from).lerp(to, 0.5);
    rope.scale.y = v.length();
    rope.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  };
}
