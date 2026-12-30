import { wildfire } from "./wildfire.js";
import { rainStrength } from "./weatherUniforms.js";
import * as T from "three";
import { waterLevel } from "./land.js";
import { makeFlames } from "./campFlames.js";

export const burnSeconds = 20;
const up = new T.Vector3(0, 1, 0);
export function groundTorches(world, stick, hot) {
  const pool = [];
  world.droppedTorches = pool;
  const spread = wildfire(world);
  // Share one point light between nearby embers to keep the shader cost fixed.
  const glow = new T.PointLight(0xff9d55, 0, 5.2, 2);
  glow.name = "Ground torch glow";
  world.scene.add(glow);
  function allocate() {
    const body = stick.clone(),
      wick = hot.clone(),
      fire = new T.Group();
    body.name = "Thrown torch";
    fire.name = "Ground flame";
    body.children.forEach((m) => {
      if (m.material === hot) m.material = wick;
    });
    world.scene.add(body, fire);
    const item = {
      body,
      wick,
      fire,
      effect: makeFlames(fire,"torch"),
      v: new T.Vector3(),
      dir: new T.Vector3(),
      spin: new T.Vector3(),
    };
    pool.push(item);
    return item;
  }
  const spare = allocate();
  spare.body.visible = spare.fire.visible = spare.live = false;
  function launch(forward,cold=false) {
    const a = pool.find((v) => !v.live) ?? allocate();
    a.body.visible = a.fire.visible = a.live = true;
    a.cold=cold;
    a.fire.visible=!cold;
    a.wick.emissiveIntensity=cold?0:2.45;
    a.body.position.copy(stick.position);
    a.body.quaternion.copy(stick.quaternion);
    a.dir.copy(up).applyQuaternion(stick.quaternion);
    a.spin.crossVectors(up, forward).normalize();
    a.v.copy(forward).multiplyScalar(4.6);
    a.v.y = 0.45;
    a.left = burnSeconds;
    a.hit = false;
    a.seeded = false;
    a.bounced = false;
    a.age = 0;
  }
  function floor(x, z) {
    const y = world.heightAt(x, z);
    return world.campFloor?.(x, z, y) ?? y;
  }
  function settle(a) {
    const p = a.body.position,
      d = a.dir;
    d.y = 0;
    if (d.lengthSq() < 0.001) d.set(1, 0, 0);
    d.normalize();
    const h = (k) => floor(p.x + d.x * k, p.z + d.z * k);
    const tail = h(-0.18) + 0.029,
      tip = h(0.49) + 0.068;
    d.y = (tip - tail) / 0.67;
    d.normalize();
    p.y = Math.max(
      tail + 0.18 * d.y,
      tip - 0.49 * d.y,
      h(0) + 0.03,
      h(0.25) + 0.04 - 0.25 * d.y,
    );
  }
  function advance(a, dt) {
    const p = a.body.position,
      d = a.dir,
      v = a.v;
    a.age += dt;
    if (a.hit) {
      if (rainStrength.value > 0.002) a.left = Math.min(a.left, 3.6);
      a.left -= dt * (1 + rainStrength.value * 2);
      return;
    }
    // Sweep the rotating shaft in small steps, even at low frame rates.
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps && !a.hit; i++) {
      const h = dt / steps;
      v.y -= 9.81 * h;
      const x = p.x + h * v.x,
        z = p.z + h * v.z;
      if (world.blocked(x, p.y - 0.06, z, 0.1, 0.14)) {
        v.x *= -0.2;
        v.z *= -0.2;
      } else {
        p.x = x;
        p.z = z;
      }
      p.y += h * v.y;
      if (!a.bounced) d.applyAxisAngle(a.spin, h * 2.1);
      else {
        d.y *= Math.exp(-12 * h);
        d.normalize();
      }
      let depth = -Infinity;
      for (const k of [-0.18, 0, 0.25, 0.49]) {
        const u = p.x + d.x * k,
          w = p.z + d.z * k,
          y = p.y + d.y * k;
        if (y <= waterLevel(u, w)) {
          a.left = 0;
          return;
        }
        depth = Math.max(depth, floor(u, w) + (k > 0.3 ? 0.067 : 0.028) - y);
      }
      if (depth >= 0) {
        p.y += depth;
        if (!a.bounced && v.y < -0.9) {
          a.bounced = true;
          v.y *= -0.21;
          v.x *= 0.33;
          v.z *= 0.33;
        } else {
          a.hit = true;
          settle(a);
        }
      }
    }
    a.body.quaternion.setFromUnitVectors(up, d);
  }
  function update(dt, player) {
    let nearest = Infinity;
    glow.intensity = 0;
    for (const a of pool) {
      if (!a.live) continue;
      advance(a, dt);
      if (a.left <= 0) {
        a.body.visible = a.fire.visible = a.live = false;
        continue;
      }
      if(a.cold)continue;
      const heat = T.MathUtils.smoothstep(a.left, 0, 4);
      a.fire.position.copy(a.body.position).addScaledVector(a.dir, 0.515);
      if (a.hit && !a.seeded) {
        spread.ignite(a.fire.position);
        a.seeded = true;
      }
      a.fire.scale.setScalar((a.hit ? .33 : .26) * Math.sqrt(heat));
      a.wick.emissiveIntensity = 2.45 * heat;
      a.effect.update(a.age, true);
      const distance = a.fire.position.distanceToSquared(player);
      if (distance < nearest) {
        nearest = distance;
        glow.position.copy(a.fire.position).addScaledVector(up, 0.32);
        glow.intensity =
          heat * (2.7 + .32 * Math.sin(a.age * 12) + .15 * Math.sin(a.age * 21));
      }
    }
    spread.update(dt, player);
  }
  return { launch, update };
}
