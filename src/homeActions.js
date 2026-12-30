import {withinChulo} from "./standingFloor.js";
import { wallRack } from "./wallRack.js";
import { bedRoutine, recline, sleepDuration } from "./bedtime.js";
import * as T from "three";
import { solveOarGrip } from "./rowingGrip.js";
const V = T.Vector3,
  Q = T.Quaternion,
  ease = T.MathUtils.smoothstep;
const pos = (b) => b.getWorldPosition(new V());
const names = [
  "pelvis",
  "spine_02",
  "head",
  ...["l", "r"].flatMap((side) =>
    ["upperarm", "lowerarm", "hand", "thigh", "calf", "foot"].map(
      (n) => n + "_" + side,
    ),
  ),
];
function rotate(b, rotation) {
  const parent = b.parent.getWorldQuaternion(new Q());
  b.quaternion.premultiply(
    parent.clone().invert().multiply(rotation).multiply(parent),
  );
}
function aim(b, end, direction, w) {
  const from = pos(end).sub(pos(b)).normalize();
  rotate(
    b,
    new Q().slerp(new Q().setFromUnitVectors(from, direction.normalize()), w),
  );
}
export function homeActions(world, hero, ui, store, save, say, bow) {
  const root = hero.root,
    b = hero.boneByName,
    p = root.position;
  const bedtime = bedRoutine(
    root,
    b,
    hero.visual?.mesh,
    true,
    hero.setVisualGrip,
  );
  const spoon = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: 0x75462a });
  const shaft = new T.Mesh(new T.CylinderGeometry(0.012, 0.016, 1, 10), wood);
  const cup = new T.Mesh(new T.SphereGeometry(0.053, 12, 8), wood);
  cup.scale.y = 0.4;
  spoon.add(shaft, cup);
  spoon.visible = false;
  world.scene.add(spoon);
  let job,
    pose,
    delay = 0;
  const restore = ui.restorePose;
  function undo() {
    if (!pose) return;
    for (const [bone, q] of pose.bones) bone.quaternion.copy(q);
    hero.setVisualGrip?.("r", 0);
    b.pelvis.position.copy(pose.hips);
    pose = null;
    spoon.visible = false;
  }
  ui.restorePose = () => {
    undo();
    restore?.();
  };
  ui.storySpoon=spoon;
  ui.storyStir=(d,t)=>animate({kind:"cook",clock:t,t:1,d});
  ui.endStir=undo;
  ui.stamina = 100;
  function nearby(key) {
    const d = world.household?.doors.find(
      (d) =>
        Math.abs(p.z - d.z) < 1.51 &&
        Math.abs(p.y - d.y - 0.16) < 0.35 &&
        p.x > d.x - 5.45 &&
        p.x < d.x + 2.06,
    );
    if (!d) return;
    const u = p.x - d.x,
      v = p.z - d.z;
    if (u < -2.75 && Math.abs(v + 0.17) < 1.22)
      return { d, kind: "bed", x: -3.99, z: -0.15, yaw: Math.PI / 2 };
    if (key!=="KeyK" && u > 0.015 && u < 1.1 && v > 0.54)
      return { d, kind: "seat", x: 0.74, z: 1.032, yaw: -Math.PI / 2 };
    if (withinChulo(p,d))
      return { d, kind: "cook", x: 0.72, z: -0.18, yaw: Math.PI / 2 };
  }
  function begin(key, blocked) {
    const site = nearby(key);
    if (!site || key !== (site.kind === "cook" ? "KeyK" : "KeyZ")) return false;
    if (blocked || ui.combat.threat) {
      say("Finish your current action and get to safety first");
      return true;
    }
    const { kind, d, x, z } = site;
    if(kind==="cook"&&d===ui.aamaHouse&&ui.cookForFamilies?.())return true;
    const ingredient = store.eggs ? "eggs" : store.milk ? "milk" : store.meat ? "meat" : "millet";
    if (kind === "cook" && !store[ingredient]) {
      say("Collect eggs, milk, raw meat or millet first");
      return true;
    }
    if(kind==="cook"&&ingredient==="millet"&&!(store.water>0)){say("Fetch water (5) for millet porridge");return true;}
    if (kind === "cook" && d.heat <= 0 && !store.wood) {
      say("Gather one wood to light the chulo");
      return true;
    }
    bow.toggle(false);
    job = ui.chore = {
      ...site,
      home: true,
      goal: new V(d.x + x, d.y + 0.16, d.z + z),
      ingredient,
      t: 0,
      wait: 0,
      started: false,
      view: 0,
    };
    if (kind === "bed" && store.bow>0) job.rack=wallRack(job,hero,bow,ui);
    if (kind === "cook") d.playerCooking = true;
    return true;
  }
  function cancel() {
    if (!job) return;
    undo();
    bedtime.clear();
    job.rack?.restore();
    job.d.playerCooking = false;
    if (ui.chore === job) ui.chore = null;
    job = null;
    ui.homeHint = "";
  }
  function stop() {
    if (!job) return;
    if(job.rack?.active){
      if(job.rack.phase==="hang") job.rack.phase="dress";
      if(job.rack.phase!=="bed")return;
      if(!job.started)return job.rack.back();
    }
    if (!job.started) return cancel();
    job.exiting = true;
  }
  function animate(j) {
    const t = j.clock,
      cook = j.kind === "cook",
      bed = j.kind === "bed";
    const w = ease(j.t, 0, 0.92),
      lie = bed ? recline(j.t) : 0;
    pose = {
      hips: b.pelvis.position.clone(),
      bones: names.map((n) => [b[n], b[n].quaternion.clone()]),
    };
    const axis = new V(1, 0, 0).applyQuaternion(root.quaternion);
    const local = (x, y, z) => new V(x, y, z).applyQuaternion(root.quaternion);
    if (cook) {
      rotate(b.spine_02, new Q().setFromAxisAngle(axis, 0.29 * w));
      rotate(b.head, new Q().setFromAxisAngle(axis, 0.26 * w));
      const bowl = new V(
        j.d.x + 1.48 + 0.096 * Math.sin(t * 3.7),
        j.d.y + 0.775 + 0.019 * Math.cos(t * 7.4),
        j.d.z - 0.18 + 0.096 * Math.cos(t * 3.7),
      );
      const handle = new V(
        j.d.x + 1.22 + 0.086 * Math.sin(t * 3.7),
        j.d.y + 1.24 + 0.045 * Math.cos(t * 3.7),
        j.d.z - 0.035 + 0.065 * Math.cos(t * 3.7),
      );
      const hand = pos(b.hand_r).lerp(handle, w);
      const dir = hand.clone().sub(bowl).normalize();
      const grip = solveOarGrip(b, "r", hand, dir, root);
      for (const [bone, q] of pose.bones)
        if (bone === b.upperarm_r || bone === b.lowerarm_r || bone === b.hand_r)
          bone.quaternion.slerp(q, 1 - w);
      aim(b.upperarm_l, b.lowerarm_l, local(0.25, -1, 0.24), w);
      aim(b.lowerarm_l, b.hand_l, local(-0.32, -0.63, 0.48), w);
      hero.setVisualGrip?.("r", 0.94 * w);
      spoon.visible = w > 0.1;
      cup.position.copy(bowl);
      shaft.position.lerpVectors(bowl, grip, 0.5).addScaledVector(dir, 0.065);
      shaft.scale.y = bowl.distanceTo(grip) + 0.13;
      shaft.quaternion.setFromUnitVectors(new V(0, 1, 0), dir);

      return;
    }
    const turn = bed ? ease(j.t, 3.32, 4.25) : 0;
    const hips = pos(b.pelvis);
    const target = new V(
      j.d.x + (bed ? -4.46 - 0.45 * turn : 1.34),
      j.d.y + 0.16 + (bed ? 0.578 + 0.039 * lie : 0.327),
      j.d.z + (bed ? -0.18 - 0.074 * lie : 1.08),
    );
    hips.lerp(target, w);
    b.pelvis.position.copy(b.pelvis.parent.worldToLocal(hips));
    if (bed) {
      rotate(
        b.pelvis,
        new Q().setFromAxisAngle(new V(0, 1, 0), -Math.PI * 0.5 * turn),
      );
      rotate(b.pelvis, new Q().setFromAxisAngle(new V(1, 0, 0), -1.555 * lie));
    }
    const bend =
      0.35 * Math.sin(w * Math.PI) +
      0.11 * w * (1 - lie) +
      0.017 * Math.sin(t * 2.2);
    rotate(b.spine_02, new Q().setFromAxisAngle(axis, bend));
    rotate(b.head, new Q().setFromAxisAngle(axis, 0.11 * w));
    for (const side of ["l", "r"]) {
      const k = side === "l" ? 1 : -1;
      const swing = bed ? ease(j.t, 3.22 + 0.13 * k, 4.47 + 0.13 * k) : 0;
      const direction = (x, y, z, dx, dy, dz, phase = lie) =>
        local(x * k, y, z).lerp(new V(dx * k, dy, dz), phase);
      aim(
        b["thigh_" + side],
        b["calf_" + side],
        direction(
          0.22,
          bed ? -0.14 + 0.42 * Math.sin(swing * Math.PI) : 0.33,
          1,
          0.06,
          0.09,
          1,
          swing,
        ),
        w,
      );
      aim(
        b["calf_" + side],
        b["foot_" + side],
        direction(0.04, -1, 0.19, 0.04, -0.1, 1, swing),
        w,
      );
      aim(
        b["foot_" + side],
        b["ball_" + side],
        direction(0.1, -0.28, 1, 0.2, 1, 0.25, swing),
        w,
      );
      aim(
        b["upperarm_" + side],
        b["lowerarm_" + side],
        direction(0.15, -1, 0.28, 0.28, 0, 1),
        w,
      );
      aim(
        b["lowerarm_" + side],
        b["hand_" + side],
        direction(-0.19, bed ? -0.55 : -0.21, 1, -0.68, 0.5, 0.31),
        w,
      );
    }
    if (bed) bedtime.update(j.t, t, j.d.quilt);
  }
  function update(dt, state, allowed) {
    const combat = ui.combat;
    ui.homeHint = "";
    if (state.moving && state.fast && !state.swim) {
      ui.stamina = Math.max(0, ui.stamina - dt * 4);
      delay = 1.15;
    } else if ((delay = Math.max(0, delay - dt)) === 0)
      ui.stamina = Math.min(100, ui.stamina + dt * (state.moving ? 3 : 6));
    if (ui.stamina <= 0) ui.winded = true;
    if (ui.stamina >= 20) ui.winded = false;
    if (!job) {
      if (!allowed || ui.chore) return;
      const site = nearby();
      if (site)
        ui.homeHint =
          site.kind === "bed"
            ? "Z Sleep until 06:00 · Recover health and stamina"
            : site.kind === "seat"
              ? "Z Sit on pirka · Rest"
              : "K Cook at chulo" + (site.d.heat > 0 ? "" : " · 1 wood");
      return;
    }
    const j = job,
      cook = j.kind === "cook",
      bed = j.kind === "bed";
    if (
      !allowed ||
      combat.threat ||
      ui.chore !== j ||
      p.distanceTo(j.goal) > (j.rack?3.5:2.1)
    )
      return cancel();
    const rack=j.rack;
    if(rack?.active)rack.place();
    if(rack && rack.phase!=="bed"){
      if(!j.started){
        ui.homeHint=rack.active?"Returning to the rack":"Walking to rack · X Cancel";
        if((j.wait+=dt)>5)return cancel();
        if(p.distanceTo(j.goal)>.11 || ui.equip>.04)return;
        j.started=true;
        rack.phase=rack.active?"dress":"hang";
      }
      pose={hips:b.pelvis.position.clone(),bones:names.map(n=>[b[n],b[n].quaternion.clone()])};
      if(rack.animate(dt))cancel();
      return;
    }
    if (!j.started) {
      j.wait += dt;
      if (j.wait > 4) {
        cancel();
        say("Move closer to the furniture");
        return;
      }
      ui.homeHint = "Moving into position · X Cancel";
      if (p.distanceTo(j.goal) > 0.11 || ui.equip > 0.04 || (cook && j.d.busy))
        return;
      j.started = true;
      if (cook && j.d.heat <= 0) {
        if (!store.wood) return cancel();
        store.wood--;
        save();
      }
    }
    if (j.exiting) {
      j.t -= dt;
      if (j.t <= 0) { bedtime.clear(); return rack?rack.back():cancel(); }
    } else j.t = Math.min(bed ? sleepDuration : 1, j.t + dt);
    j.view = ease(j.t, 0, 1);
    if (cook) {
      j.d.heat = Math.max(j.d.heat, 22);
      if (!j.exiting) {
        j.elapsed = (j.elapsed || 0) + dt;
        if (j.elapsed >= 4) {
          if (store[j.ingredient] > 0 && (j.ingredient!=="millet"||store.water>0)) {
            store[j.ingredient]--;if(j.ingredient==="millet")store.water--;
            store.cooked++;
            store.mealsCooked++;
            save();
            say("Meal ready · N Eat");
          }
          j.exiting = true;
        }
      }
    } else if (!j.exiting && j.t >= (bed ? sleepDuration : 0.98)) {
      ui.stamina = Math.min(100, ui.stamina + dt * (bed ? 26 : 15));
      combat.health = Math.min(100, combat.health + dt * (bed ? 10 : 2));
    }
    j.clock = (j.clock || 0) + dt;
    ui.homeHint =
      bed && j.t < sleepDuration
        ? j.exiting
          ? j.t > 3.45
            ? "Folding blanket"
            : j.t > 1
              ? "Putting shoes on"
              : "Getting up"
          : (j.t < 1
              ? "Sitting down"
              : j.t < 3.45
                ? "Removing shoes"
                : "Pulling up blanket") + " · X Cancel"
        : j.exiting
          ? bed
            ? "Waking up"
            : "Finishing up"
          : cook
            ? "Cooking " +
              j.ingredient +
              " · " +
              Math.ceil(4 - j.elapsed) +
              "s · X Cancel"
            : (bed ? "Sleeping until 06:00" : "Resting") +
              " · Health " +
              Math.ceil(combat.health) +
              " · Stamina " +
              Math.ceil(ui.stamina) +
              " · X " +
              (bed ? "Wake" : "Stand");
    if (!cook && !rack) {
      bow.socket.visible = bow.rig.visible = bow.quiver.mount.visible = false;
    }
    animate(j);
  }
  return { update, begin, cancel, stop };
}
