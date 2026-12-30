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
  const houseMesh = scene.getObjectByName("Hillside house");
  assert.deepEqual(houseMesh.geometry.groups.map(group => houseMesh.material[group.materialIndex].name),
    ["wood","plaster","stone","slate","plain"]);
  assert.equal(houseMesh.geometry.groups.reduce((n,group)=>n+group.count,0),houseMesh.geometry.index.count);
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
      c.wood=c.stone=0;
      assert(!update());assert.equal(ui.aamaHouse.owner,"Aama");
    }
    if (step==="fire"||step==="dry"){
      p.set(ui.aamaHouse.x,ui.aamaHouse.y,ui.aamaHouse.z+2);
      assert(!act(),"Doorway must not count as tending the chulo");
      assert(!c.fire&&!c.level&&!c.site);
    }
    if(step==="meal"){
      assert(ui.aamaHouse.heat>0);
      assert.equal(c.wood+c.stone,0);
      c.wood=20;c.stone=5;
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
    missions.slice(0,12).map((m) => m.id),
  );
  assert.equal(engine.state.rescue, rescue);
  assert.equal(c.cooked, 0);
  assert.equal(engine.state.stage, 12);
  assert.equal(engine.state.respect, rescue ? 60 : 55);
  console.log("All chapters and save round trips passed. Rescue", rescue);
}

// Exercise the same clock, doorway and collision checks as the village update.
{
 const scene=new T.Scene(),world={scene,heightAt:()=>5,landmarks:[]};
 let known=false;
 const ui={knows:()=>known},p=new T.Vector3(8,5,-22.5);
 const tick=valley(world,ui,{drum(){}});
 const aama=scene.getObjectByName("Aama"),door=scene.getObjectByName("Aama door");
 const run=(hour,n,step="bag")=>{
 for(let i=0;i<n;i++)tick(.05,p,{stage:1,step},{distance:40},0,hour);
 };
 const blocked=()=>world.houseBlock(8,5.28,-23.34,.29,1.47);
 run(16,150);
 assert(scene.getObjectByName("Communal hearth").getObjectByName("Glowing charcoal").parent.visible,"Fire under Aama's communal pot");
 p.x=9.05; // Stand beside the doorway, not in the resident's path.
 run(18.4,300);
 assert.ok(aama.position.distanceTo(new T.Vector3(8.76,5.16,-25.18))<.06);
 assert.ok(scene.getObjectByName("Chulo glow").intensity>0);
 assert.ok(blocked(),"A visitor needs to meet the resident");
 known=true;run(18.4,24);
 assert.ok(door.rotation.y>1.45&&!blocked());
 assert.equal(world.houseFloor(8,-25,5),5.16);
 assert.ok(world.houseBlock(9.35,5.44,-25,.29,1.47));
 run(22,500);
 assert.ok(aama.userData.sleeping&&aama.position.z<-27,"Aama sleeps in the private bedroom");
 const d=world.household.doors.find(d=>d.owner==="Dipa");
 assert.equal(d.beds.length,2);
 assert.notEqual(d.beds[0].room,d.beds[1].room);
 assert(scene.getObjectByName("Dipa").userData.sleeping&&scene.getObjectByName("Kaji").userData.sleeping);
 assert.equal(scene.getObjectByName("Chulo glow").intensity,0);
 run(9,400);
 assert(!aama.userData.sleeping);
 assert.ok(aama.position.z>-23.1,"Returns to outdoor work");
 console.log("Indoor cooking, door access, raised floor, hearth, rest and morning departure passed.");
}


{
 const {sleepClock}=await import("./src/night.js");
 for(const start of [7,18.5,23,0,5.99]){
   let hour=start;const job={kind:"bed",t:6.35};
   for(let i=0;i<300&&!job.exiting;i++)hour=sleepClock(hour,job,.05);
   assert.equal(hour,6);assert(job.exiting&&job.morning);
 }
 assert(sleepClock(21,{kind:"bed",exiting:true,t:2},.05)<21.01);
}
