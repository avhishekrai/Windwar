import { digPose, snowShovel } from "./dig.js";
import * as T from "three";
import { aim } from "./footing.js";
import { rescueLine } from "./mountainSafety.js";
import { tool } from "./everest.js";
import { lineX, baseZ, topZ } from "./summitRoute.js";
const V = T.Vector3,
  Q = T.Quaternion,
  clamp = T.MathUtils.clamp;
const point = (b) => b.getWorldPosition(new V());
export function solve(a, b, c, target, pole) {
  const origin = point(a),
    ray = target.clone().sub(origin);
  const u = origin.distanceTo(point(b)),
    v = point(b).distanceTo(point(c));
  const d = clamp(ray.length(), Math.abs(u - v) + 0.001, u + v - 0.001);
  ray.normalize();
  const x = (u * u - v * v + d * d) / (2 * d);
  const bend = pole
    .projectOnPlane(ray)
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, u * u - x * x)));
  aim(a, b, origin.addScaledVector(ray, x).add(bend));
  aim(b, c, target);
}
export function guideClimb(world, actor, model) {
  const bone = (n) => model.getObjectByName("mixamorig" + n);
  const gear = new T.Group(),
    axe = tool(gear);
  const shovel = snowShovel(gear);
  const rope = rescueLine(gear),
    tail = rescueLine(gear);
  world.scene.add(gear);
  gear.visible = false;
  axe.visible = true;
  const belt = new T.Mesh(
    new T.TorusGeometry(0.198, 0.026, 7, 24),
    new T.MeshStandardMaterial({ color: 0x353238 }),
  );
  belt.rotation.x = Math.PI / 2;
  gear.add(belt);
  const tether = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.014, 1, 8),
    new T.MeshStandardMaterial({ color: 0xffbe36 }),
  );
  gear.add(tether);
  const hips = bone("Hips"),
    back = bone("Spine"),
    neck = bone("Neck");
  const legs = ["Left", "Right"].map((side) =>
    ["UpLeg", "Leg", "Foot", "Arm", "ForeArm", "Hand"].map((n) =>
      bone(side + n),
    ),
  );
  const fingers = [];
  model.traverse((o) => {
    if (o.isBone && /Hand(Index|Middle|Ring|Pinky)[123]$/.test(o.name))
      fingers.push(o);
  });
  const poses = [hips, back, neck, ...legs.flat(), ...fingers].map((b) => [
    b,
    new Q(),
  ]);
  let posed = false,
    phase = 0;
  const start = hips.position.clone();
  function undo() {
    gear.visible = false;
    if (!posed) return;
    for (const [b, q] of poses) b.quaternion.copy(q);
    hips.position.copy(start);
    posed = false;
  }
  function animate(step) {
    const haul = world.haul,
      pull = haul?.pull || 0;
    axe.visible = !haul;
    posed = true;
    gear.visible = true;
    for (const [b, q] of poses) q.copy(b.quaternion);
    start.copy(hips.position);
    const slide = world.slide;
    shovel.visible = false;
    tether.visible = true;
    belt.visible = true;
    if (slide?.guided && slide.dig > 0 && slide.dig < 1) {
      axe.visible = tether.visible = belt.visible = false;
      rope(null, null);
      tail(null, null);
      digPose(slide, shovel, legs, hips, back, neck, actor, solve);
      return;
    }
    const p = actor.position,
      grade = clamp(step.slope, 0, 2.5),
      steep = Math.min(1, grade * 0.72);
    phase += (step.delta * Math.hypot(1, grade) * Math.PI) / 0.57;
    if (slide) phase += Math.abs(Math.sin(slide.time * 2)) * 0.14;
    const drive = Math.cos(phase),
      swing = Math.sin(phase);
    hips.position.y -= 8 + 9 * steep + 2 * swing * swing;
    back.rotation.x += 0.16 + 0.29 * steep;
    back.rotation.y += 0.13 * swing;
    neck.rotation.x -= 0.18;
    if (haul) {
      hips.position.y -= 9 * (1 - pull);
      back.rotation.x += 0.31 - 0.52 * pull;
      back.rotation.y -= 0.86;
      neck.rotation.y -= 0.58;
    }
    if (step.waiting && !haul) neck.rotation.y += 0.68;
    belt.position.copy(point(hips));
    belt.position.y += 0.015;
    const z = clamp(p.z - 0.17 - 0.13 * swing, topZ, baseZ),
      x = lineX(z) - 0.3;
    const grip = new V(x, world.sample(x, z).h + 1.13, z);
    const clip = grip.clone().sub(belt.position);
    tether.position.copy(belt.position).lerp(grip, 0.5);
    tether.scale.y = clip.length();
    tether.quaternion.setFromUnitVectors(new V(0, 1, 0), clip.normalize());
    if (!haul?.belt) {
      rope(null, null);
      tail(null, null);
    }
    for (const [i, [thigh, knee, foot, arm, elbow, hand]] of legs.entries()) {
      const sign = i ? 1 : -1;
      const ankle = p
        .clone()
        .add(
          new V(
            0.143 * sign,
            0,
            0.06 * steep - (sign * 0.19 * swing) / Math.hypot(1, grade),
          ),
        );
      ankle.y =
        world.sample(ankle.x, ankle.z).h +
        0.12 +
        Math.max(0, sign * drive) * 0.165;
      const orientation = foot.getWorldQuaternion(new Q());
      solve(thigh, knee, foot, ankle, new V(0.44 * sign, 0, -1));
      foot.quaternion.copy(
        knee.getWorldQuaternion(new Q()).invert().multiply(orientation),
      );
      const strike = T.MathUtils.smoothstep(swing, -0.4, 0.54);
      const reach = p
        .clone()
        .add(
          new V(0.29, 1.24 + 0.29 * steep + 0.24 * drive, -0.27 - 0.2 * strike),
        );
      if (haul?.belt) {
        const hauling = belt.position
          .clone()
          .lerp(haul.belt, 0.115 - 0.085 * pull);
        hauling.x += 0.26;
        hauling.y += 0.29 + 0.19 * pull;
        reach.copy(hauling);
      }
      solve(arm, elbow, hand, i ? reach : grip, new V(sign * 0.62, -1, 0.25));
      if (i) {
        const gripPoint = point(hand);
        if (haul?.belt) {
          rope(gripPoint, haul.belt);
          tail(belt.position, gripPoint);
        }
        axe.position.copy(gripPoint);
        axe.position.y -= 0.04;
        axe.rotation.set(0.28 - strike * 0.97, 0, 0.11 * drive);
      }
    }
    for (const f of fingers)
      f.rotation.z += f.name.includes("Left") ? -0.78 : 0.78;
  }
  return { undo, animate, axe };
}
