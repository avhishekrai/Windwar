import * as T from "three";
import fs from "node:fs";
import assert from "node:assert/strict";
import { swimmingClips } from "./src/swimming.js";
const data = fs.readFileSync("public/rig.bin"),
  meta = JSON.parse(data.subarray(4, 4 + data.readUInt32LE())),
  root = new T.Group(),
  bones = [];
for (const { n, p, t, q } of meta.bones) {
  const b = new T.Bone();
  b.name = n;
  b.position.fromArray(t);
  b.quaternion.fromArray(q);
  (bones[p] || root).add(b);
  bones.push(b);
}
const clips = swimmingClips(bones);
for (const c of Object.values(clips)) {
  assert(c.validate());
  let max = 0,
    worst;
  for (const track of c.tracks.slice(1)) {
    const q = (i) =>
      new T.Quaternion().fromArray(track.values, 4 * i).normalize();
    assert(q(0).angleTo(q(48)) < 0.002);
    for (let i = 1; i <= 48; i++) {
      const angle = q(i - 1).angleTo(q(i));
      if (angle > max) {
        max = angle;
        worst = track.name;
      }
    }
  }
  console.log(c.name, "max step", max, worst);
  const mixer = new T.AnimationMixer(root);
  mixer.clipAction(c).play();
  let poses = [];
  for (let i = 0; i < 48; i++) {
    mixer.update(c.duration / 48);
    const get = (n) =>
      root.getObjectByName(n).getWorldPosition(new T.Vector3());
    poses.push([
      get("hand_l").y,
      get("hand_r").y,
      get("head").y,
      get("foot_l").z,
    ]);
  }
  assert(max < 0.5);
  if (c.name === "crawl") {
    for (let i = 0; i < 2; i++) {
      assert(Math.max(...poses.map((p) => p[i])) > 1.5);
      assert(Math.min(...poses.map((p) => p[i])) < 1.1);
    }
    assert(poses.every((p) => p[2] > 1.38));
  }
  if (c.name === "submerged") assert(poses.every((p) => p[2] < 1.38));
  console.log(
    poses[0].map((v, i) => [
      Math.min(...poses.map((p) => p[i])),
      Math.max(...poses.map((p) => p[i])),
    ]),
  );
  mixer.stopAllAction();
}
