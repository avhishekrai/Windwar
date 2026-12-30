import assert from "node:assert/strict";
import { guideRoute, guidePoint, station, peak } from "./src/guideRoute.js";
import { guideClimb } from "./src/guideClimb.js";
import { AXE_GRIP } from "./src/climbContacts.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { readFileSync } from "node:fs";
const guide = guideRoute(),
  dt = 0.05,
  height = (x, z) => -z;
guide.reset(1);
function stop(at, attached) {
  let step;
  for (let i = 0; i < 240; i++)
    step = guide.step(guidePoint(at), dt, attached, height);
  assert.ok(step.waiting);
  assert.ok(step.s - at < 8.5);
  return step;
}
stop(1, false);
for (let s = 1; s < station; s += 0.16)
  guide.step(guidePoint(s), dt, false, height);
assert.equal(stop(station, false).s, station);
const waiting = stop(station, true);
assert.ok(waiting.climbing);
const saved = guide.progress;
guide.reset();
guide.reset(saved);
assert.equal(guide.progress, saved);
const glb = readFileSync("public/nims.glb");
const { scene: model } = await new GLTFLoader().parseAsync(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length),
  "",
);
const actor = new T.Group(),
  scene = new T.Scene();
scene.add(actor);
actor.add(model);
model.scale.setScalar(0.00945);
const rig = guideClimb(
  { scene, sample: (x, z) => ({ h: height(x, z) }) },
  actor,
  model,
);
let step;
for (let s = station; s < peak + 6; s += 0.075) {
  step = guide.step(guidePoint(s), dt, true, height);
  if (step.climbing) {
    actor.position.set(step.x, height(step.x, step.z), step.z);
    actor.rotation.y = step.yaw;
    rig.animate(step);
    if (Math.round(s * 10) % 50 === 0) {
      scene.updateMatrixWorld(true);
      scene.traverse((o) =>
        assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
      );
      // The handle is across the fist, not at the wrist joint.
      const hand = model.getObjectByName("mixamorigRightHand");
      const palm = hand.localToWorld(new T.Vector3(0,.101/.00945,.039/.00945));
      const axe = scene.getObjectByName("Everest ice axe");
      assert(palm.distanceTo(axe.localToWorld(AXE_GRIP.clone()))<.02,"actual guide palm must grip shaft");
      const contacts=actor.userData.climbContacts;
      assert(contacts.ropeError<.12,"guide must hold the actual fixed rope");
    }
    rig.undo();
  }
}
// Slower technical pitches take longer than the synthetic moving player.
for(let i=0;i<2400&&!step.done;i++)step=guide.step(guidePoint(peak),dt,true,height);
assert.ok(step.done);
assert.equal(step.s, peak);
console.log("Guide reached summit, holds, resume, full rig and axe passed");
