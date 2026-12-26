import { loadBear } from "./src/bear.js";
import { readFileSync } from "node:fs";
import { loadHero } from "./src/hero.js";
import assert from "node:assert/strict";
import * as T from "three";
import { camp } from "./src/camp.js";
import { fauna } from "./src/fauna.js";
const dom = {},
  events = new EventTarget();
globalThis.addEventListener = events.addEventListener.bind(events);
globalThis.document = {
  getElementById: (id) => (dom[id] ??= { style: { setProperty() {} } }),
  createElement: () => ({
    getContext: () => ({
      createImageData: () => ({ data: { set() {} } }),
      putImageData() {},
      stroke() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      fillRect() {},
    }),
  }),
};
let data;
globalThis.localStorage = {
  getItem: () => null,
  setItem: (_, s) => (data = JSON.parse(s)),
};
let now = 10000;
Date.now = () => now;
T.TextureLoader.prototype.load = () => new T.Texture();
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (url) =>
  String(url).startsWith("blob:")
    ? nativeFetch(url)
    : new Response(readFileSync("public" + url));
const hero = await loadHero();
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(),
  root = hero.root,
  ui = { boat: {} };
root.position.y = 20;
camera.position.set(0.73, 21.51, 2.48);
scene.add(camera, root);
const world = {
  scene,
  sample: () => ({ h: 20, slope: 0 }),
  blocked: (...args) => world.campBlock?.(...args),
};
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
const bearBank = await loadBear();
assert.equal(bearBank.clips.size, 81);
bearBank.asset.scene.traverse((m) => {
  if (m.isSkinnedMesh) assert.ok(m.material.map);
});
const animals = fauna(world, bearBank);
const update = camp(
  world,
  camera,
  hero,
  ui,
  { keys: new Set(), reset: (...args) => input.reset(...args) },
  animals,
  events,
);
function step() {
  ui.restorePose?.();
  hero.animate("idle", 0.05);
  root.rotation.y =
    Math.PI - 0.715 * T.MathUtils.smoothstep(ui.equip ?? 0, 0.48, 0.92);
  update(0.05, { grounded: true, az: 0 }, 1);
}
function key(letter, type = "keydown") {
  events.dispatchEvent(
    Object.assign(new Event(type), { code: "Key" + letter }),
  );
  step();
}
step();
const shaft = new T.Group();
scene.add(shaft);
const shot = new T.Vector3(0, 0, -1);
assert.equal(
  animals.hit(new T.Vector3(-2.8, 21, -7), shot, 3, 1, shaft).fatal,
  false,
);
const attached = shaft.position.clone();
const buck = scene.children.find((x) => x.isInstancedMesh && x.count > 0),
  before = new T.Matrix4(),
  after = new T.Matrix4();
buck.getMatrixAt(0, before);
for (let j = 0; j < 20; j++) step();
buck.getMatrixAt(0, after);
assert.ok(
  new T.Vector3()
    .setFromMatrixPosition(before)
    .distanceTo(new T.Vector3().setFromMatrixPosition(after)) > 1,
);

assert.ok(shaft.position.distanceTo(attached) > 1);
const center = new T.Vector3().setFromMatrixPosition(after);
const second = new T.Group();
scene.add(second);
const kill = animals.hit(
  center.clone().add(new T.Vector3(0, 0, 2)),
  shot,
  3,
  1,
  second,
);
assert.equal(kill?.fatal, true);
const relative = () =>
  second.position.clone().applyMatrix4(after.clone().invert());
for (let j = 0; j < 10; j++) step();
buck.getMatrixAt(0, after);
const midway = relative();
for (let j = 0; j < 30; j++) step();
buck.getMatrixAt(0, after);
const landed = new T.Vector3().setFromMatrixPosition(after);
assert.ok(landed.y > 20.16 && landed.y < 20.35);
assert.ok(Math.abs(after.elements[5]) < 0.05);
assert.equal(second.parent, scene);
assert.ok(midway.distanceTo(relative()) < 0.0001);
const settled = second.position.clone();
for (let j = 0; j < 20; j++) step();
assert.ok(second.position.distanceTo(settled) < 0.0001);
assert.equal(
  animals.hit(landed.clone().add(new T.Vector3(0, 0, 0.5)), shot, 1, 1),
  undefined,
);
function mouse(type, button) {
  events.dispatchEvent(
    Object.assign(new Event(type, { cancelable: true }), { button }),
  );
  step();
}
const caseMesh = scene.getObjectByName("Back quiver");
assert.equal(caseMesh.parent, hero.boneByName.spine_05);
const stock = caseMesh.getObjectByName("Stored shafts");
assert.equal(stock.count, 12);
const sling = scene.getObjectByName("Bow sling"),
  bow = scene.getObjectByName("Held bow");
assert.equal(bow.parent, sling);
assert.equal(bow.visible, true);
mouse("mousedown", 2);
assert.equal(ui.aim, true);
for (let i = 0; i < 5; i++) step();
assert.ok(
  bow
    .getWorldPosition(new T.Vector3())
    .distanceTo(sling.getWorldPosition(new T.Vector3())) < 0.002,
);
for (let i = 0; i < 17; i++) {
  step();
  assert.ok(
    bow
      .localToWorld(new T.Vector3(0, -0.066, 0))
      .distanceTo(hero.boneByName.hand_l.getWorldPosition(new T.Vector3())) <
      0.1,
  );
  if (i < 6) assert.equal(stock.count, 12);
}
assert.equal(stock.count, 11);
assert.equal(ui.nocking, true);
assert.equal(root.getObjectByName("Gloves").morphTargetInfluences[0], 1);
assert.ok(
  hero.boneByName.hand_r.getWorldPosition(new T.Vector3()).y >
    hero.boneByName.head.getWorldPosition(new T.Vector3()).y,
);
mouse("mousedown", 0);
mouse("mousedown", 2);
mouse("mouseup", 0);
assert.equal(ui.aim, false);
// The cancelled pickup now visibly returns to the quiver before stowing.
assert.equal(stock.count, 11);
assert.equal(data, undefined);
for (let i = 0; i < 40; i++) step();
assert.equal(stock.count, 12);
assert.equal(root.getObjectByName("Gloves").morphTargetInfluences[0], 0);
mouse("mousedown", 2);
mouse("mousedown", 0);
const rig = scene.getObjectByName("Held bow");
const pos = (n) => hero.boneByName[n].getWorldPosition(new T.Vector3());
for (let i = 0; i < 60; i++) {
  step();
  if (i > 6) {
    const grip = rig.localToWorld(new T.Vector3(0, -0.066, 0));
    const nock = scene
      .getObjectByName("Nocked arrow")
      .localToWorld(new T.Vector3(0, 0, 0.385));
    assert.ok(grip.distanceTo(pos("hand_l")) < 0.1);
    if(scene.getObjectByName("Nocked arrow").visible) assert.ok(nock.distanceTo(pos("hand_r")) < 0.115);
  }
}
const anchor = pos("hand_r");
assert.ok(anchor.distanceTo(pos("head")) < 0.23);
mouse("mouseup", 0);
assert.ok(scene.getObjectByName("Flying arrow").position.z < 0);
step();
assert.ok(pos("hand_r").z > anchor.z + 0.03);
mouse("mouseup", 0);
assert.equal(data.arrows, 11);
assert.equal(scene.getObjectByName("Nocked arrow").visible, false);
assert.equal(stock.count, 11);
for (let i = 0; i < 29; i++) step();
assert.equal(stock.count, 10);
assert.equal(ui.nocking, false);
assert.equal(scene.getObjectByName("Nocked arrow").visible, true);
assert.equal(scene.getObjectByName("First person glove").visible, false);
const countBeforeLook = data.arrows;
const normalHead = hero.boneByName.head.getWorldQuaternion(new T.Quaternion());
const savedCamera = camera.rotation.clone();
ui.bowFreeLook = true; ui.bowLookBlend = 1; ui.bowLookYaw = 0.95; ui.bowLookPitch = -0.2; ui.aimYaw = 0; ui.aimPitch = 0;
camera.rotation.y = 0.95;
step();
assert.ok(normalHead.angleTo(hero.boneByName.head.getWorldQuaternion(new T.Quaternion())) > 0.45, "head must glance toward free look");
assert.ok(rig.localToWorld(new T.Vector3(0, -0.066, 0)).distanceTo(pos("hand_l")) < 0.11, "bow grip stays attached during glance");
mouse("mousedown", 0); mouse("mouseup", 0);
for (let i = 0; i < 12; i++) step();
assert.equal(data.arrows, countBeforeLook, "free look must not fire arrows");
ui.bowFreeLook = false; ui.bowLookBlend = ui.bowLookYaw = ui.bowLookPitch = 0;
camera.rotation.copy(savedCamera);
step();
assert.ok(normalHead.angleTo(hero.boneByName.head.getWorldQuaternion(new T.Quaternion())) < 0.30, "glance returns toward aim");
ui.first = true;
step();
assert.equal(rig.parent, camera);
ui.first = false;
step();
assert.equal(rig.parent, scene);
mouse("mousedown", 2);
// Give the held arrow time to return before the bow reaches its sling.
for (let i = 0; i < 40; i++) step();
assert.equal(rig.parent, sling);
assert.equal(rig.visible, true);
assert.equal(rig.getObjectByName("Nocked arrow").visible, false);
ui.restorePose();
update(0.05, { grounded: false, swim: true, az: 0 }, 1);
assert.equal(rig.parent, sling);
assert.equal(rig.visible, true);
step();
key("C");
assert.equal(data.arrows, 17);
key("B");
key("X");
assert.equal(data.level, 0);
key("B");
key("B");
assert.equal(data.level, 1);
assert.equal(world.campBlock(0, 20.3, -4.3, 0.29, 1.47), false);
assert.equal(world.campBlock(1.5, 20.3, -4.3, 0.29, 1.47), true);
assert.ok(world.campFloor(0, -6, 20) > 20);
key("B");
assert.equal(data.level, 1);
for (let i = 0; i < 13; i++) {
  now += 91000;
  step();
  key("G");
}
// Stone is required before the cabin and lodge upgrades.
key("B");assert.equal(data.level,1);
root.position.set(-4.6,20,-2.5);
for(let i=0;i<7;i++){now+=91000;step();key("G");}
assert.ok(data.stone>=21,"stone collection must work");
root.position.set(0,20,0);step();key("B");
assert.equal(data.level, 2);
key("B");
assert.equal(data.level, 3);
key("U");
assert.equal(data.bow, 2);
key("U");
assert.equal(data.bow, 3);
const wood = data.wood;
key("U");
key("B");
assert.equal(data.wood, wood);
// Exercise the actual walking, crouch and hand animation near the fallen buck.
Object.assign(ui.boat, { root: new T.Group(), yaw: () => 0, update() {} });
ui.boat.root.position.set(0, 0, 100);
const { controls } = await import("./src/control.js");
const input = controls(hero, camera, world, events, ui);
input.reset(landed.x, landed.z + 1.6);
function frames(n) {
  for (let i = 0; i < n; i++) {
    const state = input.update(0.033);
    update(0.033, state, 1);
    const j = ui.recovery;
    if (j?.shaft && j.t > 0.65 && j.t < 1.99) {
      const hand = hero.boneByName.hand_r.localToWorld(
        new T.Vector3(-0.091, -0.024, 0),
      );
      const mesh = j.shaft.mesh;
      const diff = mesh.worldToLocal(hand);
      assert.ok(
        Math.hypot(diff.x, diff.y) < 0.085 && Math.abs(diff.z) < 0.415,
        "hand stays on shaft " + j.t + " " + diff.toArray(),
      );
    }
  }
}
const act = (letter) =>
  events.dispatchEvent(
    Object.assign(new Event("keydown"), { code: "Key" + letter }),
  );
frames(2);
assert.ok(animals.fallen(root.position));
const balance = data.arrows;
act("R");
frames(53);
assert.ok(ui.recovery?.t > 0.75);
act("X");
frames(2);
assert.equal(data.arrows, balance);
assert.ok(second.position.distanceTo(settled) < 0.001);
act("R");
frames(120);
assert.equal(data.arrows, balance + 1);
assert.equal(second.parent, null);
assert.equal(shaft.parent, scene);
act("G");
frames(120);
assert.equal(data.meat, 4);
assert.equal(data.hides, 1);
act("G");
frames(5);
assert.equal(data.meat, 4);
assert.equal(data.hides, 1);
act("R");
frames(120);
assert.equal(data.arrows, balance + 2);
assert.equal(animals.fallen(root.position), undefined);
act("R");
frames(5);
assert.equal(data.arrows, balance + 2);
animals.update(new T.Vector3(400, 20, 400), 0.05, { moving: false }, false, 1);
assert.equal(shaft.parent, null);
assert.equal(second.parent, null);
input.reset();
frames(1);
const foxArrow = new T.Group();
scene.add(foxArrow);
assert.equal(
  animals.hit(new T.Vector3(5.2, 20.47, -4.3), shot, 2, 1, foxArrow)?.species,
  "Fox",
);
frames(52);
input.reset(5.2, -4.4);
frames(2);
act("G");
frames(118);
assert.equal(data.meat, 5);
assert.equal(data.hides, 2);
assert.equal(foxArrow.parent, scene);
act("R");
frames(121);
assert.equal(foxArrow.parent, null);
assert.equal(data.arrows, balance + 3);
animals.update(new T.Vector3(400, 20, 400), 0.05, { moving: false }, false, 1);
input.reset();
frames(1);
const small = new T.Group(),
  large = new T.Group();
scene.add(small, large);
assert.deepEqual(
  animals.hit(new T.Vector3(11, 20.2, -8.7), shot, 2, 1, small),
  { fatal: true, species: "Rabbit" },
);
assert.deepEqual(
  animals.hit(new T.Vector3(-12, 20.62, 6.4), shot, 2, 2, large),
  { fatal: true, species: "Wild boar" },
);
frames(56);
for (const [x, z, meat] of [
  [11, -10, 6],
  [-12, 5, 11],
]) {
  input.reset(x, z + 1.25);
  frames(2);
  act("G");
  frames(120);
  assert.equal(data.meat, meat);
  act("R");
  frames(130);
}
assert.equal(data.hides, 4);
assert.equal(data.arrows, balance + 5);
assert.equal(small.parent, null);
assert.equal(large.parent, null);
// Approach a wild bear and remain within striking distance through a knockout.
animals.update(new T.Vector3(400, 20, 400), 0.05, { moving: false }, false, 1);
input.reset(17, 19);
let tookHit = false,
  returned = false;
const gear = JSON.stringify(data);
for (let k = 0; k < 520; k++) {
  frames(1);
  if (ui.combat.health < 100) tookHit = true;
  if (tookHit && Math.hypot(root.position.x, root.position.z) < 1) {
    returned = true;
    break;
  }
}
assert.ok(tookHit && returned, "bear attacks and ridge respawn");
assert.equal(ui.combat.health, 100);
assert.equal(JSON.stringify(data), gear);
frames(40);
assert.equal(ui.combat.health, 100);
animals.update(new T.Vector3(400, 20, 400), 0.05, { moving: false }, false, 1);
input.reset();
frames(3);
const bear = scene.getObjectByName("Brown bear");
const spine = bear.getObjectByName("RigSpine2_012");
const bearArrow = new T.Group();
scene.add(bearArrow);
function shootBear(damage, mesh) {
  const origin = spine
    .getWorldPosition(new T.Vector3())
    .add(new T.Vector3(0, 0, 2.2));
  return animals.hit(origin, shot, 3, damage, mesh);
}
assert.deepEqual(shootBear(2, bearArrow), {
  fatal: false,
  species: "Brown bear",
});
const startArrow = bearArrow.position.clone();
frames(17);
assert.ok(startArrow.distanceTo(bearArrow.position) > 0.02);
assert.deepEqual(shootBear(4), { fatal: true, species: "Brown bear" });
frames(55);
const rest = bearArrow.position.clone();
frames(10);
assert.ok(rest.distanceTo(bearArrow.position) < 0.001);
const bodyPos = spine.getWorldPosition(new T.Vector3());
assert.ok(bodyPos.y < 20.85);
input.reset(bodyPos.x, bodyPos.z + 1.25);
frames(3);
assert.equal(animals.fallen(root.position).kind, 6);
act("R");
frames(160);
assert.equal(bearArrow.parent, null);
act("G");
frames(160);
assert.equal(data.meat, 19);
assert.equal(data.hides, 5);
console.log(
  "Verified animated bear hits, fall, retrieval, predator damage, safe respawn, retrieval, harvest, embedded arrows, collapse, cleanup, deer flight, gathering, sling, equip, stow, quiver, pickup, cancellation, bow grip, draw, release, reload, camera modes, crafting, doorway, floor, costs and all upgrades.",
);

// Cook harvested food at the persistent, player-built hearth.
input.reset();frames(2);const beforeWood=data.wood,beforeStone=data.stone;
act("T");frames(2);assert.ok(data.fire,"fire built");assert.equal(data.wood,beforeWood-3);assert.equal(data.stone,beforeStone-3);
assert.ok(scene.getObjectByName("Campfire"));input.reset(data.fire.x,data.fire.z+1.3);frames(2);
const raw=data.meat;act("K");frames(120);assert.equal(data.meat,raw-1);assert.equal(data.cooked,1);assert.equal(data.mealsCooked,1);
ui.combat.health=60;act("N");frames(1);assert.equal(data.cooked,0);assert.equal(data.mealsEaten,1);assert.ok(ui.combat.health>=95);
act("K");frames(8);input.reset(0,0);frames(100);assert.equal(data.meat,raw-1,"cancelled cooking must retain meat");
console.log("Verified stone gathering and both base upgrade costs, campfire construction, timed cooking, health recovery and cancelled cooking.");
