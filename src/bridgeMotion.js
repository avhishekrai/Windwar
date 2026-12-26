import { crossingHeight as H } from "./land.js";
import * as T from "three";
import { wind, windDirection } from "./weatherUniforms.js";
import { aim } from "./footing.js";
import { bridgeReaction, railPoint, applyRailGrip } from "./bridgeBalance.js";
const V = T.Vector3,
  Q = T.Quaternion;
const clamp = T.MathUtils.clamp;
// Each mode tracks displacement and velocity. Substeps keep fast footfalls
// stable at low frame rates. Damping leaves a short ring after a walker exits.
function mode(frequency, damping, limit) {
  const w = 2 * Math.PI * frequency;
  return {
    x: 0,
    v: 0,
    advance(target, dt) {
      const n = Math.ceil(dt * 120);
      for (let i = 0; i < n; i++) {
        const h = dt / n;
        this.v += h * (w * w * (target - this.x) - 2 * damping * w * this.v);
        this.x += h * this.v;
        if (Math.abs(this.x) > limit) {
          this.x = Math.sign(this.x) * limit;
          this.v = 0;
        }
      }
    },
  };
}

export function bridgeMotion(timbers, hero, ui, top, fixed, occupied) {
  const sway = mode(0.76, 0.23, 0.235),
    sag = mode(1.61, 0.29, 0.128),
    twist = mode(1.19, 0.3, 0.064),
    wave = mode(2.38, 0.32, 0.038);
  let time = 0,
    weight = 0,
    pulse = 0,
    torque = 0,
    asym = 0,
    blend = 0,
    roll = 0;
  let reaction;
  const gait = new WeakMap(),
    p = hero.root.position;
  const shape = (x) =>
    fixed()
      ? (Math.abs(x)>=10?0:Math.cos(x*Math.PI/20))
      : clamp((10 - Math.abs(x)) / 6.5, 0, 1) ** 1.7;
  const side = (x) => shape(x) * sway.x;
  const vertical = (x) => shape(x) * (sag.x + (wave.x * x) / 5);
  const tilt = (x) => shape(x) * twist.x;
  const height = (x, z) => vertical(x) + (z - side(x)) * Math.tan(tilt(x));
  const sampleRail = (x,sign) => {
    const p=railPoint(x,sign,top,fixed(),side,vertical,tilt);
    p.y+=H;
    return p;
  };
  const severity = x => shape(x) * Math.min(1.6,
    Math.abs(sway.v)*1.8 + Math.abs(sway.x)*2.25 + Math.abs(twist.x)*8 + Math.abs(sag.v)*1.4);
  const eligible = () => !(occupied() || ui.aim || ui.equip>0 || ui.recovery || ui.chore || ui.boat?.aboard || ui.cinematic);
  // Store rest transforms once per construction stage. Each cross section
  // shares the same translation, bank angle and longitudinal tangent.
  let rest, sections;
  function capture() {
    rest = timbers.instanceMatrix.array.slice(0, timbers.count * 16);
    sections = new Map();
    for (let i = 0; i < rest.length; i += 16) {
      const x = rest[i + 12];
      if (Math.abs(x) >= 10) continue;
      if (!sections.has(x)) sections.set(x, []);
      sections.get(x).push(i);
    }
  }
  function deform() {
    const out = timbers.instanceMatrix.array;
    for (const [x, items] of sections) {
      const bank = tilt(x),
        c = Math.cos(bank),
        s = Math.sin(bank),
        base = top(x, fixed());
      const dy = vertical(x),
        dz = side(x),
        sy = (vertical(x + 0.25) - vertical(x - 0.25)) * 2,
        sz = (side(x + 0.25) - side(x - 0.25)) * 2;
      for (const i of items) {
        for (let j = i; j < i + 12; j += 4) {
          out[j + 1] = c * rest[j + 1] - s * rest[j + 2] + sy * rest[j];
          out[j + 2] = s * rest[j + 1] + c * rest[j + 2] + sz * rest[j];
        }
        const y = rest[i + 13] - base,
          z = rest[i + 14];
        out[i + 13] = base + dy + c * y - s * z;
        out[i + 14] = dz + s * y + c * z;
      }
    }
    timbers.instanceMatrix.needsUpdate = true;
  }
  function load(person, x, z, travel, mass, dt) {
    const k = shape(x);
    if (!k) return;
    const speed = Math.min(5, travel / Math.max(0.001, dt));
    const phase =
      (gait.get(person) || 0) + (Math.PI * travel) / (speed > 3 ? 0.99 : 0.77);
    gait.set(person, phase);
    const foot = Math.sin(phase) * Math.min(1, speed * 0.85);
    const force = k * mass * (1 + 0.32 * foot * foot);
    weight += force;
    asym += (force * x) / 5;
    pulse += k * mass * foot;
    torque += force * (z + 0.16 * foot);
  }
  function passenger(a, travel, dt) {
    const v = a.root.position,
      x = v.x - 49;
    const lane=v.z+82;
    const ok=fixed() && Math.abs(x)<10 && Math.abs(lane)<1.2;
    a.bridgeReaction=bridgeReaction(a.bridgeReaction,dt,ok,severity(x),lane,-sway.v || sway.x);
    a.bridgeReaction.sample=sampleRail;
    if (!ok) return;
    if (dt > 0) load(a,x,a.bridgeReaction.lateral,travel,.84,dt);
    a.deckOffset = side(x) + a.bridgeReaction.lateral - lane;
    v.z += a.deckOffset;
  }
  function advance(dt, grounded, speed) {
    const x = p.x - 49;
    if (!(dt > 0)) return;
    if (Math.abs(x) > 132 || Math.abs(p.z + 82) > 132) {
      weight = pulse = torque = asym = 0;
      reaction=bridgeReaction(reaction,dt,false,0,0,0);
      ui.bridgeReaction="steady";
      return;
    }
    dt = Math.min(dt, 0.1);
    time += dt;
    const offset = side(x),
      z = p.z + 82 - offset;
    const standing =
      grounded &&
      Math.abs(x) < 10 &&
      Math.abs(z) < 1.21 &&
      (fixed() || Math.abs(x) >= 3.5) &&
      Math.abs(p.y - top(x, fixed()) - height(x, z + offset) - H) < 0.32;
    if (standing) load(hero, x, z, speed * dt, 1, dt);
    const air = wind.value,
      dir = windDirection.value;
    const cross = air * dir.y,
      gust =
        0.74 + 0.32 * Math.sin(time * 2.6) + 0.24 * Math.sin(time * 4.26 + 0.7);
    sway.advance(
      0.075 * cross * gust +
        0.017 * air * Math.sin(time * 3.61) * dir.x +
        0.032 * pulse,
      dt,
    );
    sag.advance(-0.034 * weight + 0.009 * Math.sin(time * 4.2) * air, dt);
    twist.advance(
      -0.035 * torque + 0.014 * cross * Math.sin(time * 3.75) - 0.011 * pulse,
      dt,
    );
    wave.advance(-0.012 * asym + 0.004 * air * Math.sin(time * 6.1), dt);
    if (standing) p.z += side(x) - offset;
    const lane=p.z+82-side(x);
    const valid=standing&&fixed()&&eligible();
    reaction=bridgeReaction(reaction,dt,valid,severity(x),lane,-sway.v || sway.x);
    reaction.sample=sampleRail;
    if(valid&&reaction.phase!=="steady") p.z += clamp(reaction.lateral,-.81,.81)-lane;
    ui.bridgeReaction=reaction.phase;
    weight = pulse = torque = asym = 0;
    deform();
  }
  // Blend the shoulders independently, keeping the base gait and leg IK.
  let saved = [];
  const restore = ui.restorePose;
  ui.restorePose = () => {
    for (const [b, q] of saved) b.quaternion.copy(q);
    if (saved.length) for(const side of ["l","r"]) hero.setVisualGrip?.(side,0);
    saved = [];
    restore?.();
  };
  function balance(dt, speed, onDeck, crouch) {
    const x = p.x - 49,
      k = shape(x);
    if (!k && !blend) return;
    if (
      occupied() ||
      ui.aim ||
      ui.equip > 0 ||
      ui.recovery ||
      ui.chore ||
      ui.boat?.aboard ||
      ui.cinematic
    ) {
      blend = roll = 0;
      reaction=bridgeReaction(reaction,dt,false,0,0,0);
      return;
    }
    const phase = gait.get(hero) || 0;
    const walk = Math.min(1, speed * 0.7),
      swing = Math.sin(phase);
    const strength = Math.min(
      1,
      Math.abs(sway.v) * 1.7 + Math.abs(twist.x) * 9 + Math.abs(sag.v) * 1.5,
    );
    const active =
      onDeck &&
      Math.abs(p.y - H - top(x, fixed()) - height(x,p.z+82)) < 0.35 &&
      Math.abs(p.z + 82 - side(x)) < 1.21 &&
      (fixed() || Math.abs(x) >= 3.5);
    blend = T.MathUtils.damp(
      blend,
      active
        ? Math.min(1, k * 1.8) * (0.37 + 0.41 * walk + 0.25 * strength)
        : 0,
      8,
      dt,
    );
    if (blend < 0.001) {
      blend = 0;
      return;
    }
    const root = hero.root.quaternion,
      forward = new V(0, 0, 1).applyQuaternion(root),
      left = new V(1, 0, 0).applyQuaternion(root);
    const correction = clamp(
      -sway.v * 0.24 - sway.x * 0.48 - twist.x * 1.4,
      -0.2,
      0.2,
    );
    roll = T.MathUtils.damp(
      roll,
      correction * left.z + 0.043 * swing * walk,
      9,
      dt,
    );
    const b = hero.boneByName;
    function remember(bone) {
      if(!saved.some(([b])=>b===bone))saved.push([bone,bone.quaternion.clone()]);
    }
    function turn(bone, axis, angle) {
      remember(bone);
      const local = axis
        .clone()
        .applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert());
      bone.quaternion.premultiply(
        new Q().setFromAxisAngle(local, angle * blend),
      );
    }
    const stagger=reaction?.phase==="stumble"?Math.sin(Math.PI*clamp(reaction.time/.29,0,1)):0;
    const recover=reaction?.phase==="recover"?Math.sin(Math.PI*clamp(reaction.time/.82,0,1)):0;
    const lean=reaction?.side*(reaction.amount*.15+stagger*.22)*left.z || 0;
    turn(b.spine_02, forward, roll+lean);
    turn(
      b.spine_03,
      left,
      0.085 + correction * forward.z * 0.6 + 0.024 * Math.cos(2 * phase) * walk + .18*stagger+.08*recover,
    );
    turn(b.neck_01, forward, -roll * 0.72);
    turn(b.neck_01, left, 0.105);
    function direct(bone, end, dx, dy, dz) {
      const original=bone.quaternion.clone();
      remember(bone);
      const start = bone.getWorldPosition(new V()),
        goal = new V(dx, dy, dz).applyQuaternion(root).add(start);
      aim(bone, end, goal);
      bone.quaternion.slerp(original, 1 - blend);
    }
    for (const [name, sign] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const adjust = sign * (roll * 1.9 + 0.085 * swing * walk);
      direct(
        b["upperarm_" + name],
        b["lowerarm_" + name],
        sign,
        -0.48 + adjust + 0.23 * strength + .32*stagger - (crouch ? 0.18 : 0),
        0.09 + sign * 0.14 * swing * walk,
      );
      direct(
        b["lowerarm_" + name],
        b["hand_" + name],
        sign * 0.84,
        -0.27 + adjust,
        0.45 + sign * 0.12 * swing * walk,
      );
    }
    if(active&&fixed()&&reaction){
      const grip=applyRailGrip(b,hero.root,reaction,sampleRail,remember,hero.setVisualGrip);
      reaction.contact=grip;
    }
  }
  return { capture, side, height, passenger, advance, balance, sampleRail,
    reaction:()=>reaction, speed:()=>reaction?.speed??1 };
}
