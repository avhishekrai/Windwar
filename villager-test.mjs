import * as T from "three";
import assert from "node:assert/strict";
import { villagers } from "./src/villagers.js";
import { expedition } from "./src/kirat.js";
export function testVillagers(hero) {
  const ui = {
    boat: { aboard: false },
    spend() {
      throw Error("Unexpected payment");
    },
  };
  const world = {
    scene: new T.Scene(),
    heightAt: () => 25,
    blocked: () => false,
  };
  const { person, tick } = villagers(world, ui, hero);
  const aama = person([9, -21], 0, "Aama", "sweep"),
    tara = person([-4, -12], 0, "Tara", "carry");
  const p = new T.Vector3(0, 25, 0),
    b = ui.boat,
    c = {};
  const story = expedition(
      {
        getItem() {
          return null;
        },
        setItem() {},
      },
      ui,
    ),
    objective = () => story.objective(p, b, c);
  const frame = (hour = 16) =>
    tick(0.05, p, story.state, hour, 0.2, objective());
  for (let i = 0; i < 80; i++) frame();
  assert(aama.position.z > -20 && tara.position.x !== -4);
  for (const root of [aama, tara]) {
    root.updateMatrixWorld(true);
    const skin = root.getObjectByName("Body3");
    skin.computeBoundingBox();
    assert(
      skin.boundingBox.max.y < 2 && skin.boundingBox.min.y > 0.41,
      "Skin should remain on the rig with the bow equipped",
    );
  }
  p.copy(tara.position);
  frame();
  assert.match(ui.converse(story.state, objective()), /Tara/);
  assert.equal(story.state.step, "bag");
  p.set(-2, .6, -117);
  story.act("KeyY");
  story.update(0.05, p, b, c);
  frame();
  assert.equal(story.state.step, "aama");
  assert.deepEqual(objective().target, [aama.position.x, aama.position.z]);
  story.act("KeyY");
  assert(!story.update(0.05, p, b, c));
  p.copy(aama.position);
  p.z += 1;
  frame();
  assert.match(ui.talkPrompt, /Aama/);
  assert.equal(ui.converse(story.state, objective()), undefined);
  story.act("KeyY");
  assert.equal(story.update(0.05, p, b, c).complete, true);
  assert.equal(story.state.step, "build");
  p.set(0, 25, 0);
  for (let i = 0; i < 170; i++) frame(22);
  assert(aama.position.distanceTo(new T.Vector3(9, 25, -21)) < 0.1);
  console.log(
    "Villager skin, work routes, conversations, moving objectives and evening return passed.",
  );
}
