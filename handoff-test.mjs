import assert from "node:assert/strict";
import * as T from "three";
import { market } from "./src/economy.js";
import { villagers } from "./src/villagers.js";
import { demand } from "./src/villageTrade.js";
export function testExchange(hero) {
  const world = {
    scene: new T.Scene(),
    heightAt: () => 5,
    blocked: () => false,
  };
  const ui = { boat: { aboard: false }, combat: {} },
    store = { wood: 4, rupees: 20 };
  const { person, tick } = villagers(world, ui, hero);
  const p = hero.root.position;
  p.set(0, 5, 0);
  hero.root.rotation.y = 0;
  world.scene.add(hero.root);
  const a = person([0, 1.04], 0, "Aama", "sweep", 0),
    b = person([3, 1.04], 0, "Arun", "carry", 4);
  ui.market = (brain) => market(store, () => {}, ui, brain);
  const frames = (n, h = 9) => {
    for (let i = 0; i < n; i++) {
      ui.restorePose();
      hero.animate("idle", 0.05, 1);
      tick(0.05, p, { step: "bag", stage: 1 }, h, 0, { distance: 22 });
      hero.syncVisual();
    }
  };
  frames(2);
  assert.equal(ui.trader.name, "Aama");
  const m = ui.market(ui.trader),
    other = ui.market(b.userData.brain);
  const order = () =>
    m.order(m.brain, "wood", 3, true, () => m.trade("wood", true));
  assert(order());
  frames(20);
  const item = world.scene.getObjectByName("Exchange · wood");
  assert(
    item.visible &&
      item.position.distanceTo(new T.Vector3(0, 6.18, 0.52)) < 0.28,
  );
  ui.cancelExchange();
  assert(!item.visible);
  assert.equal(store.rupees, 20);
  assert(order());
  frames(44);
  assert.equal(store.wood, 4);
  assert(world.scene.getObjectByName("Exchange · money").visible);
  frames(4);
  assert.equal(store.wood, 5);
  assert.equal(store.rupees, 17);
  frames(32);
  assert(!ui.chore);
  a.position.set(0, 5, 1.04);
  assert(m.order(m.brain, "wood", 1, false, () => m.trade("wood", false)));
  frames(75);
  assert.equal(store.wood, 4);
  assert.equal(store.rupees, 18);
  p.set(0, 5, -6);
  a.position.set(0, 5, 1);
  b.position.set(3, 5, 1);
  const total = m.m.funds + other.m.funds,
    initial = m.m.funds;
  assert.equal(demand(other.brain, 9)[0], "rope");
  assert.equal(demand(other.brain, 12)[0], "cooked");
  frames(120, 20);
  assert.equal(m.m.funds, initial);
  a.position.set(0, 5, 1);
  b.position.set(3, 5, 1);
  let seen = false;
  for (let i = 0; i < 300; i++) {
    frames(1, 12);
    if (world.scene.getObjectByName("Exchange · cooked")?.visible) seen = true;
  }
  assert(seen);
  assert.equal(Math.abs(m.m.funds - initial), 12);
  assert.equal(m.m.funds + other.m.funds, total);
  assert.equal(store.rupees, 18);
  console.log(
    "Player purchase, sale, cancellation, visible item and coin transfer, nighttime and NPC lunch trade passed.",
  );
}
