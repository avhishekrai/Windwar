import { loadBear } from "./src/bear.js";
import { readFileSync } from "node:fs";
import { loadHero } from "./src/hero.js";
import assert from "node:assert/strict";
import * as T from "three";
import { camp } from "./src/camp.js";
import {woodRespawn} from "./src/woodWater.js";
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
const testRack=process.argv.includes('--rack');
const testHome=testRack||process.argv.includes('--home');
let data;
globalThis.localStorage = {
  getItem: key => (testHome||process.argv.includes('--bridge')||process.argv.includes('--trade'))&&key==='windward.camp.1'?JSON.stringify({wood:14,eggs:1,level:0,bow:testRack?1:0,arrows:testRack?6:0,hides:0,used:{}}):null,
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
  // Fixed close-range archery targets in this isolated flat test scene.
  faunaSites: [
    ["ridge", -2.8, -8.7, false, 10],
    ["brush", 5.2, -5.8, true, 18],
    ["warren", 11, -10, 3, 58],
    ["oak", -12, 5, 4, 104],
    ["pine-pack", -37, -20, 5, 827],
    ["honey", 17, 16, 6, 135],
  ],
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
if (testHome || process.argv.includes("--everest") || process.argv.includes("--trade") || process.argv.includes("--bridge")) {
  const { height, crossingHeight: H } = await import("./src/land.js");
  const { valley } = await import("./src/valley.js");
  world.landmarks = [];
  world.sample = (x, z) => ({
    h: height(x, z),
    slope: Math.hypot(
      height(x + 1, z) - height(x, z),
      height(x, z + 1) - height(x, z),
    ),
  });
  world.heightAt = height;
  Object.assign(ui.boat, { root: new T.Group(), yaw: () => 0, update() {} });
  const { controls } = await import("./src/control.js");
  const input = controls(hero, camera, world, events, ui);
  const tick = valley(world, ui, {}, hero);
  if(process.argv.includes("--everest")){
    const {everest}=await import("./src/everest.js");
    const {baseZ,topZ,lineX,summitRouteLength}=await import("./src/summitRoute.js");
    const {wildlifeAllowed}=await import("./src/valleyMap.js");
    for(let z=baseZ+1;z>=topZ;z--)assert(!wildlifeAllowed(lineX(z),z));
    const hud={classList:{toggle(){}}};
    const kit=everest(world,hero,ui,input,hud);
    const frame=(weather=0)=>{const state=input.update(.05);kit.update(.05,weather);update(.05,state,1,weather);hero.syncVisual();};
    input.reset(0,baseZ+1);frame();kit.toggle();assert(ui.chore?.climb);
    const axe=scene.getObjectByName("Everest ice axe");
    input.keys.add("KeyW");
    const heights=["LeftHand","RightHand","LeftLeg","RightLeg"].map(name=>({name,samples:[]}));
    const framesSeen=new Set();
    for(let i=0;i<160;i++){
      frame();
      if(i<20)continue;
      framesSeen.add(Math.round(ui.chore.sourceFrame*10)/10);
      for(const {name,samples} of heights)samples.push(hero.visual.lookup[name].getWorldPosition(new T.Vector3()).y-root.position.y);
    }
    console.log("Source pose frame samples",framesSeen.size,heights.map(({name,samples})=>({name,range:Math.max(...samples)-Math.min(...samples)})));assert(framesSeen.size>=12&&Math.max(...framesSeen)-Math.min(...framesSeen)>34,"The supplied climbing animation must traverse its full repeating cycle");
    for(const {name,samples} of heights)assert(Math.max(...samples)-Math.min(...samples)>.06,name+" motion was lost after visual sync");
    assert(axe.visible&&root.position.z<baseZ-2&&kit.oxygen>97);
    const o=kit.oxygen;
    input.keys.clear();const z=root.position.z;frame();assert.equal(root.position.z,z);
    let steps=0;
    let walked=false,reclipped=false;
    while(root.position.z>topZ&&++steps<Math.ceil(summitRouteLength/.018)){
      ui.chore.advance(.05,1);
      if(ui.chore.walking&&!walked){frame();assert(!axe.visible);walked=true;}
      if(walked&&!ui.chore.walking&&!reclipped){frame();assert(axe.visible);reclipped=true;}
      if(steps%200===0){frame(1);assert(axe.position.toArray().every(Number.isFinite));}
    }
    assert(walked&&reclipped);assert.equal(root.position.z,topZ);frame(1);
    const {makeCheckpoint,openGround}=await import("./src/mainMenu.js");
    const save=makeCheckpoint(world,root.position,{grounded:true,az:0},ui.boat,ui);
    assert(save?.line&&openGround(world,save));
    assert(!openGround(world,{...save,x:76}));
    assert(kit.oxygen<o-45&&kit.storm>.7);assert(hud.textContent.includes("SUMMIT"));
    assert(Math.abs(root.position.x-lineX(topZ))<.1);
    input.keys.add("KeyS");for(let i=0;i<160;i++)frame();
    assert(root.position.z>topZ+1);kit.toggle();assert(!ui.chore&&!axe.visible);
    input.reset();frame();assert(!ui.chore&&kit.storm===0);
    console.log("Everest approach, gear, climbing, pause, summit, oxygen, storm, descent and clipping out passed",steps);
    process.exit(0);
  }
  if(process.argv.includes("--trade")){
    const aama=scene.getObjectByName("Aama");
    const stepTrade=()=>{
      const state=input.update(.05);update(.05,state,1);
      tick(.05,root.position,{step:"bag",stage:1},{distance:20},0,10);
      hero.syncVisual();
    };
    for(const distance of [.71,2.2]){
      input.reset(aama.position.x,aama.position.z+distance);
      stepTrade();
      assert(ui.trader,"Nearby trader available");
      const m=ui.market(ui.trader),start=m.store.wood;
      assert(m.order(m.brain,"wood",1,false,()=>m.trade("wood",false)));
      let spacing;
      for(let i=0;i<115;i++){
        stepTrade();
        if(ui.chore?.exchange && ui.chore.t>.9)spacing=root.position.distanceTo(aama.position);
      }
      assert(!ui.chore&&m.store.wood===start-1,"Sale settled");
      assert(spacing>.91&&spacing<1.17,"Trade reach "+spacing);
    }
    console.log("Close and distant trade approaches with actual player controls passed.");
    process.exit(0);
  }
  if(testHome){
  // Route from the central aisle to the new sleeping wing and test both rest actions.
  const previousBlock=world.blocked;
  world.blocked=(...args)=>world.houseBlock(...args)||previousBlock(...args);
  const interact=key=>events.dispatchEvent(Object.assign(new Event("keydown"),{code:"Key"+key}));
  const advanceHouse=n=>{for(let i=0;i<n;i++){
    const state=input.update(.05);update(.05,state,1);
    tick(.05,root.position,{step:"bag",stage:1},{distance:20},0,12);
    hero.syncVisual();
  }};
  // Walk onto the veranda from the left side, then leave by its front steps.
  input.reset(1.58,-22.76);advanceHouse(3);
  interact("D");advanceHouse(15);
  events.dispatchEvent(Object.assign(new Event("keyup"),{code:"KeyD"}));
  advanceHouse(3);
  assert(root.position.x>2.72&&root.position.x<3.32&&Math.abs(root.position.y-30.67)<.02,"Open veranda side");
  interact("S");advanceHouse(18);
  events.dispatchEvent(Object.assign(new Event("keyup"),{code:"KeyS"}));
  assert(root.position.z>-21.55,"Veranda front exit");
  assert(world.houseBlock(4.5,30.86,-21.94,.29,1.47),"Rail remains solid");
  for(let x=8;x>=4;x-=.1)assert(!world.houseBlock(x,30.94,-24.6,.29,1.47),"bedroom path");
  const guestQuilt=world.household.doors[0].quilt.mesh;
  const boots=actor=>{
    const kit=actor.getObjectByName("Bedside shoes and socks");
    return kit?.visible?kit.children.filter(o=>o.name==="Removed shoe"&&o.visible).length:0;
  };
  const originalSkin=hero.visual.mesh.geometry;
  input.reset(4.08,-25.15);advanceHouse(5);interact("Z");advanceHouse(46);
  if(testRack)assert(ui.chore?.rack?.active,"Taking gear off");else assert.equal(boots(root),1,"One shoe off at a time");
  interact("X");advanceHouse(testRack?100:55);
  assert.equal(boots(root),0);assert.equal(hero.visual.mesh.geometry,originalSkin);
  for(const [x,z,kind] of [[8.26,-24.15,"seat"],[4.64,-24.54,"bed"]]){
    input.reset(x,z);advanceHouse(6);
    ui.stamina=12;ui.combat.health=44;
    interact("Z");advanceHouse(kind==="bed"?(testRack?310:174):88);
    assert.equal(ui.chore?.kind,kind);
    if(testRack&&kind==="bed"){assert.equal(ui.chore.rack.phase,"bed");assert(world.household.doors[0].house.children.some(o=>o.visible&&Math.abs(o.position.x+2.43)<.001));}
    assert.equal(boots(root),kind==="bed"?2:0);
    assert.equal(guestQuilt.userData.cover,kind==="bed"?1:0);
    assert(ui.combat.health>44&&ui.stamina>50);
    assert(hero.root.visible,"camera keeps character in view");
    assert(Number.isFinite(hero.boneByName.head.getWorldPosition(new T.Vector3()).y));
    interact("X");advanceHouse(kind==="bed"?(testRack?285:139):56);
    assert(!ui.chore);
    assert.equal(boots(root),0);assert.equal(guestQuilt.userData.cover,0);
    assert.equal(hero.visual.mesh.geometry,originalSkin);
  }
  const {sleepClock}=await import("./src/night.js");
  let hour=20.5,sawNight=false;
  input.reset(4.08,-25.15);advanceHouse(5);interact("Z");
  for(let i=0;i<(testRack?850:555);i++){
    hour=sleepClock(hour,ui.chore,.05);
    const state=input.update(.05);update(.05,state,1);
    tick(.05,root.position,{step:"bag",stage:1},{distance:20},0,hour);
    if(testRack&&sawNight&&!ui.chore)break;
    if(hour<4&&scene.getObjectByName("Aama").userData.sleeping&&boots(scene.getObjectByName("Aama"))===2&&world.household.doors[0].beds[0].quilt.mesh.userData.cover===1)sawNight=true;
  }
  assert(sawNight&&hour>=6&&hour<(testRack?6.16:6.1)&&!ui.chore,"Sleep until morning, wake automatically");
  assert(!scene.getObjectByName("Aama").userData.sleeping);
  assert.equal(boots(scene.getObjectByName("Aama")),0);
  assert.equal(world.household.doors[0].beds[0].quilt.mesh.userData.cover,0);
  console.log("Veranda access and overnight player and resident cycle passed.");
  input.reset(8.18,-25.18);advanceHouse(5);
  interact("K");advanceHouse(34);
  assert.equal(ui.chore?.kind,"cook");
  interact("X");advanceHouse(28);
  assert.equal(data.eggs,1);assert.equal(data.cooked,0);
  interact("K");advanceHouse(130);
  assert.equal(data.eggs,0);assert.equal(data.cooked,1);assert.equal(data.mealsCooked,1);
  assert.equal(data.wood,13,"Use existing embers for second attempt");
  world.blocked=previousBlock;
  ui.combat.health=100;
  console.log("Bedroom approach, animated stool and bed, recovery and standing up passed.");
  process.exit(0);
  }
  input.reset(36, -82);
  let seen = new Set(), grips = new Set(), maxGripError=0;
  function run(n) {
    for (let i = 0; i < n; i++) {
      const state = input.update(0.05);
      update(0.05, state, 1);
      tick(
        0.05,
        root.position,
        {
          stage: data?.crossed ? 6 : 3,
          step: data?.crossed ? "landing" : "thread",
        },
        {},
        0,
        12,
      );
      for (const name of ["Bir", "Tara", "Maya", "Aama"]) {
        const actor=scene.getObjectByName(name), v=actor.position;
        if(actor.userData.bridgePose?.weight>.95){grips.add(name);maxGripError=Math.max(maxGripError,actor.userData.bridgePose.error);}
        if (v.x > 47 && v.x < 51) {
          assert.ok(v.y > 15.6);
          seen.add(name);
        }
      }
      if (ui.chore)
        assert.ok(
          Number.isFinite(
            hero.boneByName.hand_r.getWorldPosition(new T.Vector3()).x,
          ),
        );
    }
  }
  const press = (k, type = "keydown") =>
    events.dispatchEvent(Object.assign(new Event(type), { code: "Key" + k }));
  run(3);
  assert.equal(world.bridgeDeck(49, -82, H), undefined);
  press("R");
  assert.ok(!ui.chore);
  press("G");
  assert.equal(data.rope, 2);
  press("R");
  run(45);
  assert.ok(ui.chore);
  press("X");
  assert.ok(!ui.chore);
  assert.equal(data.wood, 14);
  run(610);
  press("R");
  run(60);
  assert.ok(ui.chore);
  press("X");
  run(2);
  assert.equal(data.wood, 14);
  press("R");
  run(300);

  assert.ok(data.bridge);
  assert.equal(data.wood, 4);
  assert.equal(data.rope, 0);
  const { wind, windDirection } = await import("./src/weatherUniforms.js");
  const spread = () =>
    hero.boneByName.hand_l
      .getWorldPosition(new T.Vector3())
      .distanceTo(hero.boneByName.hand_r.getWorldPosition(new T.Vector3()));
  wind.value = 1.8;
  windDirection.value.set(0, 1);
  press("D");
  run(135);
  const grab=world.crossing.reaction();
  assert.equal(grab.phase,"brace","strong sway triggers rope brace");
  assert.ok(grab.contact.weight>.95 && grab.contact.contact.distanceTo(grab.contact.target)<.025,"player palm contacts moving rope");
  hero.syncVisual();
  assert.ok(hero.visual.palm(grab.contact.hand).distanceTo(grab.contact.target)<.11,"visible main character hand follows rope");
  const mid = root.position;
  assert.ok(Math.abs(mid.y - world.bridgeDeck(mid.x, mid.z, H)) < 0.005);
  const lane=mid.z+82-world.crossing.side(mid.x-49);
  assert.ok(Math.abs(lane)>.60&&Math.abs(lane)<.85,"character steps toward accessible side rope without crossing rail");
  assert.equal(Math.abs(world.crossing.side(10)), 0);
  run(165);
  assert.ok(spread() < 0.95, "normal walk at landing");
  assert.equal(world.crossing.reaction().phase,"steady","release rope on stable bank");
  wind.value = 0;
  press("D", "keyup");
  assert.ok(data.crossed);
  assert.equal(seen.size, 2);
  assert.equal(grips.size,2,"both bridge work villagers grab ropes");
  assert.ok(maxGripError<.045,"villager palms stay within real rope radius: "+maxGripError);
  press("A");
  run(300);
  assert.ok(root.position.x < 39);
  console.log(
    "Bridge cost, cancellation, both helpers, two-way walking and crossing progress passed.",
  );
  press("A", "keyup");
  run(1800);
  assert.equal(seen.size, 4);
  const { crossing } = await import("./src/bridge.js");
  const copy = { scene: new T.Scene() };
  const unloaded = crossing(
    copy,
    hero,
    {},
    JSON.parse(JSON.stringify(data)),
    () => {},
    () => {},
  );
  assert.ok(copy.bridgeDeck(49, -82, H) > 15.6);
  const unloadedHeight = copy.bridgeDeck(49, -82, H);
  const walker = { root: new T.Group() };
  for (let i = 0; i < 30; i++) {
    walker.root.position.set(49, H, -81.6);
    // simulate an individual moving load through the public route
    walker.name = "Tara";
    walker.route = [[61, -81.6]];
    unloaded.duty(walker, 0.05, 12, 0, { stage: 3 });
    unloaded.advance(0.05, false, 0);
    walker.deckOffset = 0;
  }
  assert.ok(
    copy.bridgeDeck(49, -82, H) < unloadedHeight - 0.015,
    "villager load",
  );
  for (const direction of [1, -1]) {
    wind.value = 2;
    windDirection.value.set(0, direction);
    let drift = 0;
    for (let n = 0; n < 160; n++) {
      unloaded.advance(0.05, false, 0);
      drift += unloaded.side(0);
    }
    assert.ok(direction * drift > 5, "wind follows weather");
  }
  wind.value = 0;
  for (let i = 0; i < 180; i++) unloaded.advance(0.05, false, 0);
  assert.ok(Math.abs(unloaded.side(0)) < 0.0001);
  assert.ok(Math.abs(copy.bridgeDeck(49, -82, H) - unloadedHeight) < 0.0001);
  console.log(
    "Moving floor, balance pose, pedestrian loading, crosswinds and damping passed.",
  );
  // The same state machine used by hero and every NPC must progress through
  // stagger, reach, lock and smooth recovery even if the player stands still.
  const { bridgeReaction } = await import("./src/bridgeBalance.js");
  for(const sign of [-1,1]){
    let reaction;
    const phases=new Set();
    for(let i=0;i<45;i++){
      reaction=bridgeReaction(reaction,.033,true,.87,sign*.46,sign);
      phases.add(reaction.phase);
    }
    assert.deepEqual([...phases],["stumble","reach","brace"]);
    assert.equal(reaction.side,sign);
    assert.ok(reaction.amount>.99&&Math.abs(reaction.lateral-sign*.79)<.01);
    for(let i=0;i<80;i++){
      reaction=bridgeReaction(reaction,.033,true,0,reaction.lateral,sign);
      phases.add(reaction.phase);
    }
    assert.ok(phases.has("recover")&&phases.has("steady"),"settling deck releases and recovers");
    assert.ok(reaction.amount<.012);
    assert.ok(Math.abs(reaction.lateral-sign*.46)<.025,"returns to original footing");
  }
  console.log("Rope contact for both NPCs and player; both sides, phased stagger, brace and recovery passed.");
  const dry = new Set(),
    queue = [[64, -82]];
  while (queue.length) {
    const [x, z] = queue.pop(),
      id = x + "," + z;
    if (dry.has(id) || height(x, z) < 0) continue;
    dry.add(id);
    assert.ok(x > 48 && x < 97 && z < -47 && z > -117, "dry bypass at " + id);
    queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  console.log("Saved deck, isolated far bank and all four villagers passed.");
  process.exit(0);
}
// A new game starts without archery gear. Craft before testing the existing draw cycle.
assert.equal(ui.campInfo().bow,0);
assert.equal(ui.campInfo().arrows,0);
assert.equal(scene.getObjectByName("Back quiver").visible,false);
assert.equal(scene.getObjectByName("Bow sling").visible,false);
assert.equal(scene.getObjectByName("Held bow").visible,false);
mouse("mousedown",2);
assert.ok(!ui.aim);
key("C");
assert.equal(ui.campInfo().wood,0);
assert.equal(ui.campInfo().arrows,0);
// Supply timber for the independent archery tests.
ui.market({id:1,name:"Bir",profile:{role:"farmer"}}).store.wood=14;
// Keep the archery targets at their test positions while the crafting clock advances.
const advanceAnimals=animals.update;
animals.update=()=>{};
function finishCraft(){
  let n=0;
  while(ui.chore&&n++<160){
    step();
    if(!ui.chore)break;
    const job=ui.chore;
    const point=m=>m.getWorldPosition(new T.Vector3());
    if(job.arrows&&job.t>4.27&&job.count===0){
      const stored=scene.getObjectByName("Stored shafts");
      const matrix=new T.Matrix4();
      stored.getMatrixAt(0,matrix);
      const tip=scene.getObjectByName("Crafted shaft 1").children[0];
      assert.ok(point(tip).distanceTo(stored.localToWorld(new T.Vector3().setFromMatrixPosition(matrix)))<.002,"shaft must finish in the actual quiver slot");
    }
    if(!job.arrows&&job.t>5.35){
      assert.ok(point(scene.getObjectByName("Held bow")).distanceTo(point(scene.getObjectByName("Bow sling")))<.002,"bow must land on its mount");
    }
  }
  assert.ok(!ui.chore,"craft should finish");
  step();
}
key("U");
for(let i=0;i<24;i++)step();
assert.ok(scene.getObjectByName("Carving knife").visible);
assert.ok(scene.getObjectByName("Held bow").visible);
assert.equal(ui.campInfo().wood,14);
key("X");
assert.ok(!ui.chore);
assert.equal(ui.campInfo().bow,0);
assert.equal(ui.campInfo().wood,14);
assert.equal(scene.getObjectByName("Held bow").visible,false);
key("U");finishCraft();
assert.equal(data.bow,1);
assert.equal(data.wood,10);
assert.equal(data.arrows,0);
assert.equal(scene.getObjectByName("Back quiver").visible,true);
assert.equal(scene.getObjectByName("Stored shafts").count,0);
key("C");
for(let i=0;i<45;i++)step();
assert.equal(data.arrows,0);
assert.equal(scene.getObjectByName("Crafted shaft 6").visible,true);
key("X");
assert.equal(data.wood,10);
assert.equal(data.arrows,0);
key("C");finishCraft();
assert.equal(data.arrows,6);
assert.equal(data.wood,8);
key("C");finishCraft();
assert.equal(data.wood,6);
key("G");
key("G");
assert.equal(data.wood,6,"No ground pickups");
function harvestAt(x,z){
 root.position.set(x,20,z+1.35);step();key("G");
 assert.ok(ui.chore?.woodWater);
 root.position.copy(ui.chore.goal);
 for(let i=0;i<150&&ui.chore;i++)step();
 assert(!ui.chore);
}
harvestAt(9.5,-7.5);assert(data.axe);
harvestAt(9.5,-7.5);harvestAt(14,-5);
root.position.set(0,20,0);step();
console.log("Unarmed start, blocked equip, crafting costs and visible equipment passed.");
animals.update=advanceAnimals;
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
assert.equal(data.arrows, 12, "cancelling must not spend a crafted arrow");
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
    if (scene.getObjectByName("Nocked arrow").visible)
      assert.ok(nock.distanceTo(pos("hand_r")) < 0.115);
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
ui.bowFreeLook = true;
ui.bowLookBlend = 1;
ui.bowLookYaw = 0.95;
ui.bowLookPitch = -0.2;
ui.aimYaw = 0;
ui.aimPitch = 0;
camera.rotation.y = 0.95;
step();
assert.ok(
  normalHead.angleTo(
    hero.boneByName.head.getWorldQuaternion(new T.Quaternion()),
  ) > 0.45,
  "head must glance toward free look",
);
assert.ok(
  rig.localToWorld(new T.Vector3(0, -0.066, 0)).distanceTo(pos("hand_l")) <
    0.11,
  "bow grip stays attached during glance",
);
mouse("mousedown", 0);
mouse("mouseup", 0);
for (let i = 0; i < 12; i++) step();
assert.equal(data.arrows, countBeforeLook, "free look must not fire arrows");
ui.bowFreeLook = false;
ui.bowLookBlend = ui.bowLookYaw = ui.bowLookPitch = 0;
camera.rotation.copy(savedCamera);
step();
assert.ok(
  normalHead.angleTo(
    hero.boneByName.head.getWorldQuaternion(new T.Quaternion()),
  ) < 0.3,
  "glance returns toward aim",
);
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
key("C");finishCraft();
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
  now += woodRespawn+1000;
  harvestAt(9.5,-7.5);
}
root.position.set(0,20,0);step();
// Stone is required before the cabin and lodge upgrades.
key("B");
assert.equal(data.level, 1);
harvestAt(-4.6,-2.5);assert(data.pickaxe);
for (let i = 0; i < 7; i++) {
  now += woodRespawn+1000;
  harvestAt(-4.6,-2.5);
}
assert.ok(data.stone >= 21, "stone collection must work");
root.position.set(0, 20, 0);
step();
key("B");
assert.equal(data.level, 2);
key("B");
assert.equal(data.level, 3);
key("U");finishCraft();
assert.equal(data.bow, 2);
key("U");finishCraft();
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
input.reset();
frames(2);
const beforeWood = data.wood,
  beforeStone = data.stone;
act("T");
frames(2);
assert.ok(data.fire, "fire built");
assert.equal(data.wood, beforeWood - 3);
assert.equal(data.stone, beforeStone - 3);
assert.ok(scene.getObjectByName("Campfire"));
input.reset(data.fire.x, data.fire.z + 1.3);
frames(2);
const raw = data.meat;
act("K");
frames(120);
assert.equal(data.meat, raw - 1);
assert.equal(data.cooked, 1);
assert.equal(data.mealsCooked, 1);
ui.combat.health = 60;
act("N");
frames(1);
assert.equal(data.cooked, 0);
assert.equal(data.mealsEaten, 1);
assert.ok(ui.combat.health >= 95);
act("K");
frames(8);
input.reset(0, 0);
frames(100);
assert.equal(data.meat, raw - 1, "cancelled cooking must retain meat");
console.log(
  "Verified stone gathering and both base upgrade costs, campfire construction, timed cooking, health recovery and cancelled cooking.",
);
import { testVillagers } from "./villager-test.mjs";
testVillagers(hero);
const {testExchange}=await import("./handoff-test.mjs");testExchange(hero);