import assert from "node:assert/strict";
import { expedition, missions } from "./src/kirat.js";
import { exportProgress, importProgress } from "./src/saveTransfer.js";
import { height, waterLevel } from "./src/land.js";
import { valley } from "./src/valley.js";
import * as T from "three";
for (const rescue of [true, false]) {
  const data = new Map(),
    storage = {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    };
  const p = new T.Vector3(),
    b = { root: { position: new T.Vector3(0, 0, -122.5) }, aboard: false },
    c = { level: 0, wood: 20, stone: 5, cooked: 0 };
  const ui = {
    gap: 2,
    spend(cost) {
      if (Object.keys(cost).some((k) => c[k] < cost[k])) return false;
      for (const k in cost) c[k] -= cost[k];
      return true;
    },
  };
  let engine = expedition(storage, ui);
  const scene = new T.Scene(),
    tick = valley({ scene, heightAt: height, landmarks: [] }, ui, {
      drum() {},
    });
  const update = () => engine.update(0.05, p, b, c);
  const act = () => {
    engine.act("KeyY");
    return update();
  };
  assert.equal(act(), undefined);
  const completed = [];
  for (let n = 0; n < 50 && engine.state.stage < 12; n++) {
    const { step } = engine.state;
    if (step === "build") {
      assert(!update());
      c.level = 1;
      c.site = { x: 5, z: 3 };
    }
    if (step === "fire") {
      c.fire = { x: 6, z: 3, y: height(6, 3) };
      c.fuel = 130;
    }
    if (step === "meal") {
      assert(!act());
      c.cooked = 4;
    }
    if(step==="thread"){
      assert.deepEqual(engine.objective(p,b,c).target,[36,-82]);
      p.set(36,16.4,-82);
      assert.equal(act(),undefined);
      c.bridge=true;
      assert.deepEqual(engine.objective(p,b,c).target,[61,-82]);
      p.set(61,16.4,-82);
      assert.equal(act(),undefined);
      c.crossed=true;
    }
    if (step === "row") {
      b.aboard = true;
      update();
      for (let j = 0; j < 1400 && engine.state.step === "row"; j++) {
        p.copy(b.root.position);
        b.root.position.x -= 0.13;
        b.root.position.z -= 0.083;
        update();
      }
      assert.equal(engine.state.step, "landing");
      b.aboard = false;
      continue;
    }
    const o = engine.objective(p, b, c);
    if (o.target) {
      const [x, z] = o.target;
      p.set(x, height(x, z), z);
      if (!["listen", "cave", "repair"].includes(step))
        assert(p.y > waterLevel(x, z), step);
    }
    tick(0.05, p, engine.state, o, 0.86, 17.8);
    if (step === "escort") ui.gap = 2;
    engine.act(step === "choice" && !rescue ? "KeyX" : "KeyY");
    for (let i = 0; i < 180 && engine.state.step === step; i++) {
      const r = update();
      if (r?.complete) completed.push(r.mission.id);
    }
    assert.notEqual(step, engine.state.step, step);
    if (step === "landing" || step === "choice") {
      const copy = exportProgress(storage);
      data.clear();
      importProgress(storage, copy);
      engine = expedition(storage, ui);
    }
  }
  assert.deepEqual(
    completed,
    missions.map((m) => m.id),
  );
  assert.equal(engine.state.rescue, rescue);
  assert.equal(c.cooked, 0);
  assert.equal(engine.state.stage, 12);
  assert.equal(engine.state.respect, rescue ? 60 : 55);
  console.log("All chapters and save round trips passed. Rescue", rescue);
}
