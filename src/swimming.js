import * as T from "three";

const tau = 2 * Math.PI,
  V = T.Vector3,
  Q = T.Quaternion;
const axisX = new V(1, 0, 0),
  axisY = new V(0, 1, 0);
const rot = (axis, a) => new Q().setFromAxisAngle(axis, a);

// Shoulder and forearm directions in the swimmer's frame. Y points toward
// the head, Z toward the pool floor. The high elbow leads the recovery.
const stroke = [
  [
    [0.12, 1, 0.08],
    [0.06, 1, 0.18],
  ],
  [
    [0.19, 0.93, 0.32],
    [0.09, 0.52, 0.87],
  ],
  [
    [0.55, 0.51, 0.68],
    [-0.27, -0.38, 0.93],
  ],
  [
    [0.49, -0.36, 0.77],
    [-0.28, -0.78, 0.59],
  ],
  [
    [0.24, -0.96, 0.14],
    [0.01, -1, 0.17],
  ],
  [
    [0.44, -0.75, -0.51],
    [0.27, -0.95, 0.12],
  ],
  [
    [0.81, -0.16, -0.66],
    [0.14, -0.29, 0.96],
  ],
  [
    [0.74, 0.47, -0.48],
    [0.04, 0.78, 0.61],
  ],
  [
    [0.35, 0.9, -0.26],
    [-0.13, 0.99, 0.22],
  ],
];
const paths = [0, 1].map(
  (i) =>
    new T.CatmullRomCurve3(
      stroke.map((pair) => new V(...pair[i]).normalize()),
      true,
    ),
);
export function swimmingClips(bones) {
  const joints = Object.fromEntries(bones.map((b) => [b.name, b]));
  const bind = bones.map((b) => b.quaternion.clone().normalize()),
    hip = joints.pelvis.position.clone();
  const orientation = (b) => b.getWorldQuaternion(new Q());
  const point = (b) => b.getWorldPosition(new V());
  function turn(b, delta) {
    const parent = orientation(b.parent);
    b.quaternion.premultiply(
      parent.clone().invert().multiply(delta).multiply(parent),
    );
  }
  function aim(b, end, direction, frame) {
    const from = point(end).sub(point(b)).normalize();
    turn(
      b,
      new Q().setFromUnitVectors(
        from,
        direction.normalize().applyQuaternion(frame),
      ),
    );
  }
  function restore() {
    bones.forEach((b, i) => b.quaternion.copy(bind[i]));
    joints.pelvis.position.copy(hip);
  }
  function make(name, duration, tread, deep) {
    const times = [],
      positions = [],
      keys = bones.map(() => []);
    for (let k = 0; k <= 48; k++) {
      restore();
      let t = k / 48,
        a = t * tau,
        roll = tread ? 0.07 * Math.sin(a) : -0.4 * Math.sin(a - 0.46);
      let pitch = tread ? 0.21 : deep ? 1.55 : 1.28;
      let frame = rot(axisX, pitch).multiply(rot(axisY, roll));
      joints.pelvis.quaternion.premultiply(frame);
      joints.pelvis.position.set(
        0,
        (tread ? 0.995 : deep ? 1.06 : 1.215) + 0.032 * Math.sin(2 * a),
        0,
      );
      const breath = deep || tread ? 0 : Math.pow(Math.max(0, -Math.sin(a)), 3);
      for (let n of ["neck_01", "neck_02", "head"]) {
        const joint = joints[n];
        joint.quaternion.premultiply(
          orientation(joint.parent)
            .invert()
            .multiply(frame)
            .multiply(rot(axisX, tread ? -0.06 : deep ? -0.13 : -0.32))
            .multiply(rot(axisY, breath * 0.27))
            .multiply(frame.clone().invert())
            .multiply(orientation(joint.parent)),
        );
      }
      for (let s of [1, -1]) {
        const side = s === 1 ? "_l" : "_r",
          b = (n) => joints[n + side];
        const phase = (t + (s < 0 ? 0.5 : 0)) % 1;
        let upper = paths[0].getPoint(phase),
          lower = paths[1].getPoint(phase);
        upper.x *= s;
        lower.x *= s;
        if (tread) {
          upper.set(
            s * (0.84 + 0.23 * Math.sin(a)),
            -0.52,
            0.28 + 0.31 * Math.cos(a),
          );
          lower.set(
            s * (0.18 + 0.73 * Math.cos(a)),
            -0.12 + 0.18 * Math.sin(a),
            0.83,
          );
        }
        aim(b("upperarm"), b("lowerarm"), upper, frame);
        aim(b("lowerarm"), b("hand"), lower, frame);
        const kick = (tread ? 2 : 3) * phase * tau;
        const flex = tread
          ? 0.68 + 0.24 * Math.sin(kick)
          : 0.24 + 0.22 * Math.sin(kick - 0.86);
        const thigh = tread
          ? 0.45 + 0.35 * Math.sin(kick)
          : 0.12 + 0.24 * Math.sin(kick);
        aim(
          b("thigh"),
          b("calf"),
          new V(s * (tread ? 0.33 : 0.056), -Math.cos(thigh), Math.sin(thigh)),
          frame,
        );
        aim(
          b("calf"),
          b("foot"),
          new V(
            s * (tread ? 0.11 : 0.03),
            -Math.cos(thigh - flex),
            Math.sin(thigh - flex),
          ),
          frame,
        );
        aim(b("foot"), b("ball"), new V(s * 0.07, -0.91, 0.46), frame);
      }
      times.push(t * duration);
      positions.push(...joints.pelvis.position.toArray());
      bones.forEach((b, i) =>
        keys[i].push(...b.quaternion.clone().normalize().toArray()),
      );
    }
    restore();
    return new T.AnimationClip(name, duration, [
      new T.VectorKeyframeTrack("pelvis.position", times, positions),
      ...bones.map(
        (b, i) =>
          new T.QuaternionKeyframeTrack(b.name + ".quaternion", times, keys[i]),
      ),
    ]);
  }
  return {
    crawl: make("crawl", 1.52, false, false),
    tread: make("tread", 2.18, true, false),
    submerged: make("submerged", 1.76, false, true),
  };
}
