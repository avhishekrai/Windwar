import {registerCampWeatherRoof} from "./roofWeather.js";
import {inTrekRegion} from "./gokyoRoute.js";
import {cabinVegetationClear,houseVegetationClear} from "./vegetationFootprints.js";
import { market } from "./economy.js";
import {homeActions} from "./homeActions.js";
import {houseMaterial,houseGeometry,surfaceUV} from "./houseMaterials.js";
import { archeryCraft } from "./archeryCraft.js";
import {crossing} from "./bridge.js";
import {farmWork} from "./farmWork.js";
import {playerCrops} from "./playerCrops.js";
import {woodWater} from "./woodWater.js";
import {collectFires,playerFire} from "./fireDanger.js";
import {makeTorch,craftTorch,torchCost} from "./torch.js";
import {contents,takeSupplies} from "./interiors.js";
import {oldLot} from "./district.js";
import { species } from "./wildlifeAI.js";
import { recovery } from "./recovery.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { timber } from "./rowboat.js";
import { waterLevel, random } from "./land.js";
import { archery } from "./archery.js";
import {fireSite,makeFire,fireCost,fireSeconds,fuelWood,fuelSeconds,cookSeconds} from "./campfire.js";
const $ = (id) => document.getElementById(id);
const V = T.Vector3;
function cabin(level, mat) {
  const parts = [];
  function paint(g, c) {
    const color = new T.Color(c),
      rgb = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      rgb.push(...color.toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function board(x, y, z, w, h, d, c = 0xffffff, a = 0) {
    const kind=x===1.39?"stone":d>5&&w<.22?"slate":
      c===0x77a19c||c===0xfff9da?"plain":"wood";
    const boardGeometry=surfaceUV(new T.BoxGeometry(w,h,d),kind,w,h,d,parts.length,x<0);
    if(kind==="slate") c=level===3?0x93b5ba:0xbabec5;
    if(kind==="stone") c=0xece7df;
    paint(boardGeometry.rotateZ(a).translate(x,y,z),c);
  }
  const dark = 0x80583b,
    trim = 0xffdda6,
    roof = level === 3 ? 0x538482 : 0x735949;
  for (let i = 0; i < 17; i++)
    board(
      0,
      -0.08,
      -2 + i * 0.25,
      4.7,
      0.16,
      0.245,
      i % 2 ? 0xc6b196 : 0xdec8a6,
    );
  for (let s of [-1, 1]) {
    for (let z of [-1.94, 1.94]) {
      board(s * 2.18, -0.97, z, 0.25, 2, 0.25, dark);
      board(s * 2.18, 1.25, z, 0.22, 2.5, 0.22, dark);
    }
    board(s * 2.18, 2.37, 0, 0.28, 0.21, 4.98, dark);
    board(s * 0.81, 1.18, 2, 0.16, 2.36, 0.19, trim);
    for (let i = 0; i < 12; i++) {
      const y = i * 0.2 + 0.1,
        c = i % 2 ? 0xd9b893 : 0xf9e8c9;
      if (level >= 2 || i < 3) {
        board(s * 1.55, y, 2, 1.36, 0.196, 0.14, c);
        if (level === 3 && i >= 5 && i <= 9) {
          for (let k of [-1, 1])
            board(s * 2.18, y, k * 1.35, 0.155, 0.196, 1.36, c);
        } else board(s * 2.18, y, 0, 0.155, 0.196, 4.04, c);
      }
      if (s === 1) board(0, y, -2, 4.5, 0.196, 0.18, c);
    }
    if (level === 3) {
      board(s * 2.18, 1.5, 0, 0.11, 0.06, 1.42, trim);
      board(s * 2.18, 1.5, 0, 0.11, 1, 0.06, trim);
      board(s * 2.18, 0.98, 0, 0.34, 0.09, 1.5, dark);
    }
    for (let i = 0; i < 16; i++) {
      const x = 0.087 + i * 0.17;
      board(
        s * x,
        3.61 - x * 0.535,
        0,
        0.21,
        0.122,
        5.14,
        i % 2 ? roof : new T.Color(roof).multiplyScalar(0.79),
        -s * 0.491,
      );
    }
    for (const z of [-2.54, 2.54])
      board(s * 1.36, 3.54 - 0.73, z, 3.14, 0.17, 0.13, trim, -s * 0.491);
    for (let i = 0; i < 6; i++)
      board(0, 2.5 + i * 0.19, 2 * s, 4.16 - i * 0.681, 0.19, 0.16, 0xab885e);
    board(0, 2.33, s * 2, 4.68, 0.21, 0.26, dark);
  }
  board(0, 3.64, 0, 0.23, 0.16, 5.28, dark);
  for (let i = 0; i < 8; i++)
    board(0, -0.08 - i * 0.192, 2.255 + i * 0.19, 1.66, 0.17, 0.21, trim);
  if (level >= 2) {
    board(-1.42, 0.26, -0.77, 1.19, 0.4, 2.12, dark);
    board(-1.42, 0.52, -0.77, 1.14, 0.14, 2.05, 0x77a19c);
    board(-1.42, 0.66, -1.49, 0.94, 0.17, 0.44, 0xfff9da);
  }
  if (level === 3) {
    for (let i = 0; i < 22; i++)
      board(
        1.39,
        i * 0.186,
        -1.5,
        0.69,
        0.182,
        0.69,
        i % 2 ? 0x868586 : 0xb3afa4,
      );
    board(1.39, 4.04, -1.5, 0.86, 0.15, 0.86, dark);
    board(1.39, 0.42, -1.1, 0.52, 0.62, 0.13, 0x241e18);
  }
  const mesh = new T.Mesh(Array.isArray(mat)?houseGeometry(parts):mergeGeometries(parts), mat);
  parts.forEach((g) => g.dispose());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export function camp(world, camera, hero, ui, controller, fauna, canvas) {
  const key = "windward.camp.1",
    store = JSON.parse(localStorage.getItem(key) || "null") || {
      wood: 14,
      level: 0,
      bow: 0,
      arrows: 0,
      hides: 0,
      used: {},
    };
  // Re-seat older camps on the survey. Keep a dry location unchanged in X/Z.
  if(world.heightAt)for(const item of [store.site,store.fire]){
    if(!item)continue;
    const {x,z}=item,ground=world.heightAt(x,z);
    if(Math.abs(ground-item.y)<.35)continue;
    if(ground>waterLevel(x,z)+.25){item.y=ground;continue;}
    // For an inundated site, find the nearest dry shelf with room for the cabin.
    shore:for(let r=6;r<=900;r+=6)for(let i=0;i<48;i++){
      const angle=i*Math.PI/24,u=x+r*Math.cos(angle),v=z+r*Math.sin(angle);
      const y=world.heightAt(u,v);
      if(y<=waterLevel(u,v)+1||Math.abs(u)>5050||Math.abs(v)>5050)continue;
      if([[3,3],[3,-3],[-3,3],[-3,-3]].every(([a,b])=>Math.abs(world.heightAt(u+a,v+b)-y)<.85)){
        Object.assign(item,{x:u,y,z:v});break shore;
      }
    }
  }
  store.meat ??= 0;
  store.water=Math.max(0,Math.min(8,Math.floor(Number.isFinite(store.water)?store.water:0)));store.millet??=0;store.seeds??=6;
  store.stone ??= 0;store.cooked ??= 0;store.mealsCooked ??= 0;store.mealsEaten ??= 0;store.hunted ??= store.meat;store.fuel ??= 0;store.used ??= {};
  ui.campInfo=()=>({bow:store.bow,arrows:store.arrows,bridge:!!store.bridge,crossed:!!store.crossed,rope:store.rope,wood:store.wood,level:store.level,meat:store.meat,eggs:store.eggs,milk:store.milk,stone:store.stone,cooked:store.cooked,mealsCooked:store.mealsCooked,mealsEaten:store.mealsEaten,hunted:store.hunted,fire:store.fire,fuel:store.fuel,site:store.site,water:store.water,millet:store.millet,seeds:store.seeds,dokoCarrying:!!store.dokoCarrying});
  const save = () => {
    for (const id in store.used)
      if (store.used[id] <= Date.now()) delete store.used[id];
    try { localStorage.setItem(key, JSON.stringify(store)); } catch {}
  };
  store.friends??=[];
  ui.market=brain=>market(store,save,ui,brain);
  ui.knows=name=>store.friends.includes(name);
  ui.meet=name=>{if(!ui.knows(name)){store.friends.push(name);save();}};
  ui.spend=cost=>{
    for(const [k,v] of Object.entries(cost))if(!(store[k]>=v)){say("Need "+v+" "+k);return false}
    for(const [k,v] of Object.entries(cost))store[k]-=v;
    save();return true;
  };
  const wood = timber(),
    houses = ["Shelter", "Cabin", "Lodge"],
    bows = ["Ash bow", "Hunting bow", "Recurve bow"];
  const costs = [10, 12, 20], stoneCosts=[0,6,12],
    bowCost = [4, 6, 12];
  const firstBowHint = "U Craft Ash bow · " + bowCost[0] + " wood";
  let home,
    preview,
    site,
    notice = "",
    timeout = 0,
    near,
    grounded = false,
    planning = false;
  const p = hero.root.position,
    scene = world.scene;
  function say(text) {
    notice = text;
    timeout = 2.5;
  }
  ui.tradeNotice=say;
  function rebuild() {
    if (home) {
      scene.remove(home);
      home.geometry.dispose();
    }
    home = cabin(store.level, houseMaterial());
    home.position.copy(store.site);
    home.rotation.y = store.site.angle;
    scene.add(home);
    // Rebuild the local meadow on the next frame, including a loaded or upgraded cabin.
    world.gx=Infinity;
  }
  if (store.level) rebuild();
  const local = new V();
  function coords(x, z) {
    const h = store.site;
    return local
      .set(x - h.x, 0, z - h.z)
      .applyAxisAngle(T.Object3D.DEFAULT_UP, -h.angle);
  }
  registerCampWeatherRoof(world,()=>home);
  world.campCovered = (x,z,y)=>{if(!home||y>store.site.y+2.8||y<store.site.y-1)return false;const v=coords(x,z);return Math.abs(v.x)<2.3&&Math.abs(v.z)<2.13;};
  world.campFloor = (x, z, h) => {
    h=Math.max(h,world.bridgeDeck?.(x,z,p.y)??h);
    if (!home) return h;
    const v = coords(x, z);
    if (Math.abs(v.x) < 2.3 && Math.abs(v.z) < 2.13)
      return Math.max(h, store.site.y);
    if (Math.abs(v.x) < 0.84 && v.z >= 2.13 && v.z < 3.78)
      return Math.max(
        h,
        store.site.y - Math.floor((v.z - 2.13) / 0.19) * 0.192,
      );
    return h;
  };
  world.campBlock = (x, y, z, r, height) => {
    if (!home || y > store.site.y + 4.2 || y + height < store.site.y - 1.8)
      return false;
    const v = coords(x, z),
      u = Math.abs(v.x),
      d = v.z;
    if (u > 2.34 + r || Math.abs(d) > 2.16 + r) return false;
    if (height > 1 && r > 0.4) return true;
    const top = y + height - store.site.y;
    if (top > 2.34 && y > store.site.y + 1.95) return true;
    return (
      u > 2.1 - r ||
      d < -1.91 + r ||
      (d > 1.91 - r && (u > 0.73 - r || y > store.site.y + 2.1)) ||
      (store.level >= 2 && v.x < -0.82 + r && d < 0.29 + r) ||
      (store.level === 3 && v.x > 1 - r && d < -0.99 + r)
    );
  };
  function locate(az) {
    const angle = (Math.round(az / (Math.PI / 2)) * Math.PI) / 2;
    const x = p.x - 6.3 * Math.sin(az),
      z = p.z - 6.3 * Math.cos(az);
    let max = -Infinity,
      min = Infinity,
      ok = grounded;
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const a = x + i * 0.78,
          b = z + j * 0.78,
          { h, slope } = world.sample(a, b);
        if (
          h < waterLevel(a, b) + 0.15 ||
          slope > 0.68 ||
          world.blocked(a, h + 0.1, b, 0.54, 3.8) ||
          Math.hypot(a, b) < 0.7
        )
          ok = false;
        max = Math.max(max, h);
        min = Math.min(min, h);
      }
    return { x, z, y: max + 0.11, angle, ok: ok && max - min < 2 };
  }
  const ghost = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  function cancel() {
    planning = false;
    if (preview) {
      scene.remove(preview);
      preview.geometry.dispose();
      preview = null;
    }
  }
  function build() {
    if (home) {
      if (store.level === 3) return say("Lodge complete");
      if (home.position.distanceTo(p) > 10)
        return say("Move within 10 m of your home");
    } else if (!planning) {
      planning = true;
      preview = cabin(1, ghost);
      scene.add(preview);
      return;
    } else if (!site?.ok) return say("Find open, gently sloping ground");
    const cost = costs[store.level];
    if(store.stone<stoneCosts[store.level])return say("Need "+stoneCosts[store.level]+" stone - G gathers gray stone piles");
    if (store.wood < cost)
      return say("Need " + cost + " wood · G gathers fallen branches");
    if (!home) store.site = site;
    cancel();
    store.wood -= cost;
    store.stone -= stoneCosts[store.level];
    store.level++;
    rebuild();
    save();
    say(houses[store.level - 1] + " built · saved");
  }
  const pile = new T.Object3D(),
    log = new T.Object3D(),
    branch = new T.CylinderGeometry(0.042, 0.059, 1.48, 9),
    bark = new T.MeshStandardMaterial({ color: 0x976541, map: wood.map });
  const logs = new T.InstancedMesh(branch, bark, 260);
  logs.frustumCulled = false;
  logs.castShadow = logs.receiveShadow = true;
  scene.add(logs);
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(.19,0),new T.MeshStandardMaterial({color:0xa6a7a1,roughness:1}),192);
  stones.name="Collectible stone piles";stones.frustumCulled=false;stones.castShadow=stones.receiveShadow=true;scene.add(stones);
  let gatherX=Infinity,gatherZ=Infinity,gatherStamp=0;
  function gatherSites(force=false) {
    if(!force&&Date.now()-gatherStamp<220&&Math.hypot(p.x-gatherX,p.z-gatherZ)<.45)return;
    gatherX=p.x;gatherZ=p.z;gatherStamp=Date.now();
    near = null;
    logs.count = 0;stones.count=0;
    if(inTrekRegion(p.x,p.z)){logs.instanceMatrix.needsUpdate=true;stones.instanceMatrix.needsUpdate=true;return;}
    const now = Date.now();
    function visit(id, x, z) {
      if(inTrekRegion(x,z)||houseVegetationClear(world.household?.doors,x,z,.48)||world.campClear?.(x,z,.48))return;
      const d = Math.hypot(x - p.x, z - p.z);
      if ((world.farm && x>-10 && x<2 && z< -15 && z> -31) || oldLot(x,z) || d > 28 || store.used[id] > now) return;
      const { h, slope } = world.sample(x, z);
      if (
        h < waterLevel(x, z) + 0.25 ||
        slope > 0.7 ||
        world.blocked(x, h + 0.15, z, 0.3, 0.4) ||
        world.campFloor(x, z, h) > h
      )
        return;
      pile.position.set(x, h, z);
      pile.rotation.z = Math.atan(
        world.sample(x + 0.5, z).h - world.sample(x - 0.5, z).h,
      );
      pile.rotation.x = Math.atan(
        world.sample(x, z - 0.5).h - world.sample(x, z + 0.5).h,
      );
      pile.updateMatrix();
      const rand = random(Math.floor((x + z) * 12345));
      for (let i = 0; i < 5; i++) {
        log.rotation.set(0, rand() * 0.75, 1.57);
        log.scale.set(1, 0.64 + rand() * 0.5, 1);
        log.position.set(
          rand() * 0.29,
          0.06 + (i > 2 ? 0.083 : 0),
          ((i % 3) - 1) * 0.115,
        );
        log.updateMatrix();
        logs.setMatrixAt(logs.count++, log.matrix.premultiply(pile.matrix));
      }
      if (d < 3.6 && (!near || d < near.d)) near = { id, d, type:"wood" };
    }
    function stonePile(id,x,z){
 if(inTrekRegion(x,z)||houseVegetationClear(world.household?.doors,x,z,.48)||world.campClear?.(x,z,.48))return;
 const d=Math.hypot(x-p.x,z-p.z);if((world.farm && x>-10 && x<2 && z< -15 && z> -31)||oldLot(x,z)||d>28||store.used[id]>now||stones.count+3>192)return;
 const {h,slope}=world.sample(x,z);if(h<waterLevel(x,z)+.25||slope>.7||world.blocked(x,h+.15,z,.3,.4)||world.campFloor(x,z,h)>h)return;
 const rand=random(Math.floor((x-z)*78917));for(let i=0;i<3;i++){log.position.set(x+(i-1)*.18,h+.105,z+(rand()-.5)*.28);log.rotation.set(rand(),rand()*6,rand());log.scale.set(1.1,.72,1);log.updateMatrix();stones.setMatrixAt(stones.count++,log.matrix);}
 if(d<3.6&&(!near||d<near.d))near={id,d,type:"stone"};
 }
 stonePile("stone-start",-4.6,-2.5);stonePile("stone-east",5.6,-3.7);
 visit("start", 2.16, -1.1);
    visit("left", -3, -0.7);
    for (let i = Math.floor(p.x / 10) - 3; i <= Math.floor(p.x / 10) + 3; i++)
      for (
        let j = Math.floor(p.z / 10) - 3;
        j <= Math.floor(p.z / 10) + 3;
        j++
      ) {
        const rand = random(((i * 317) ^ (j * 781)) + 181);
        visit(i + "," + j, 10 * i + 2 + rand() * 6, 10 * j + 2 + rand() * 6);
        const sx=10*i+1+rand()*7,sz=10*j+1+rand()*7;if(Math.hypot(sx,sz)>4.5)stonePile("stone:"+i+","+j,sx,sz);
      }
    logs.instanceMatrix.needsUpdate = true;stones.instanceMatrix.needsUpdate=true;
  }
  const bow = archery(world, hero, camera, canvas, ui, store, save, say, fauna);
  const loot = recovery(hero, ui, world, store, bow, save, say);
  const torch=makeTorch(scene,hero,camera,ui,wood,()=>store.torch,world,cold=>{store.torch=false;save();say(cold?"Extinguished torch discarded":"Torch thrown");},()=>store.wood>=torchCost);
const chores=farmWork(world,hero,ui,store,save,say);
const crops=playerCrops(world,hero,ui,store,save,say),villageWork=woodWater(world,hero,ui,store,save,say);
ui.cancelVillageWork=(stow=true)=>{if(ui.chore?.crop)crops.cancel();villageWork.cancel();if(stow)crops.stow?.();};
ui.saveVillageWork=()=>{crops.flush?.();};
const bridge=world.crossing=crossing(world,hero,ui,store,save,say,()=>torch.active||torch.throwing||planning||cooking>0);
const crafting=archeryCraft(world,hero,ui,bow);
let ingredient="meat";
let hearth=store.fire?makeFire(scene,store.fire):null,cooking=0,fireClock=0,fuelSave=0;
world.campClear=(x,z,pad=.42)=>(!!home&&cabinVegetationClear(store.site,x,z,pad))|| (!!store.fire&&Math.hypot(x-store.fire.x,z-store.fire.z)<.98);
if(store.fire)world.gx=Infinity;
const nearFire=()=>!!hearth&&Math.hypot(p.x-store.fire.x,p.z-store.fire.z)<3&&Math.abs(p.y-store.fire.y)<2;
function tendFire(){
 if(!home)return say("Build a shelter first (B)");
 if(!hearth){
  if(home.position.distanceTo(p)>10)return say("Return within 10 m of your shelter");
  if(store.wood<fireCost.wood||store.stone<fireCost.stone)return say("Campfire needs 3 wood + 3 stone");
  const spot=fireSite(world,store.site);if(!spot)return say("Clear ground needed beside your base");
  store.wood-=fireCost.wood;store.stone-=fireCost.stone;store.fire=spot;store.fuel=fireSeconds;hearth=makeFire(scene,spot);world.gx=Infinity;save();return say("Campfire built and lit");
 }
 if(!nearFire())return say("Approach your campfire");
 if(store.wood<fuelWood)return say("Need 1 wood to feed the fire");
 if(store.fuel>=fireSeconds*2)return say("Fire has plenty of fuel");
 store.wood-=fuelWood;store.fuel=Math.min(fireSeconds*2,store.fuel+fuelSeconds);save();say("Fire fueled +120 seconds");
}
function beginCooking(){
 if(!nearFire())return say("Approach your campfire (T builds it)");
 if(store.fuel<cookSeconds)return say("Feed the fire with T");
 if(cooking>0)return say("Cooking "+ingredient+"...");
 ingredient=store.eggs?"eggs":store.milk?"milk":store.meat?"meat":"millet";
 if(!store[ingredient])return say("Collect eggs, milk, raw meat or millet first");
 if(ingredient==="millet"&&store.water<1)return say("Fetch water (5) for millet porridge");
 cooking=cookSeconds;bow.toggle(false);say((ingredient==="milk"?"Boiling ":"Cooking ")+ingredient+"... stay near the fire");
}
function updateFire(dt){
 if(!hearth)return;fireClock+=dt;
 if(store.fuel>0){store.fuel=Math.max(0,store.fuel-dt);fuelSave+=dt;if(fuelSave>8||!store.fuel){fuelSave=0;save();}}
 if(cooking>0){
  if(!grounded||!nearFire()||!store.fuel||ui.recovery){cooking=0;say("Cooking cancelled - ingredients kept");}
  else{cooking=Math.max(0,cooking-dt);if(cooking===0&&store[ingredient]>0&&(ingredient!=="millet"||store.water>0)){store[ingredient]--;if(ingredient==="millet")store.water--;store.cooked++;store.mealsCooked++;save();say("Cooked meal ready - N to eat");}}
 }
 hearth.update(fireClock,store.fuel>0,cooking>0);
}
function eatMeal(){
 if(store.cooked<1)return say("Cook eggs, milk, meat or millet at the campfire (K)");
 store.cooked--;store.mealsEaten++;combat.health=Math.min(100,combat.health+35);save();say("Meal eaten - restored up to 35 health");
}
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    if (
      ui.recovery || ui.chore || ui.cinematic ||
      e.button !== 2 ||
      ui.paused ||
      ui.photo ||
      ui.boat.aboard ||
      !grounded
    )
      return;
    e.preventDefault();
    if (!store.bow) return say(firstBowHint);
    cancel();
    crops.stow?.();
    bow.toggle(true);
  });
  ui.lowerBow = () => bow.toggle(false);
  addEventListener("keydown", (e) => {
    if (ui.paused || ui.photo || ui.cinematic || e.repeat || ui.boat.aboard) return;
    if(ui.chore?.climb)return;
    if(ui.chore?.exchange){if(e.code==="KeyX"){ui.cancelExchange?.();e.stopImmediatePropagation();}return;}
    if(ui.chore?.home){if(e.code==="KeyX"){domestic.stop();e.stopImmediatePropagation();}return;}
    if(ui.chore){if(e.code==="KeyX"){ui.cancelVillageWork();crafting.cancel();bridge.cancel();chores.cancel();e.stopImmediatePropagation();}return;}
    if (e.code === "KeyX") {
      ui.cancelRecovery();
      ui.cancelVillageWork();
      cancel();
      return;
    }
    if(inTrekRegion(p.x,p.z)&&["KeyG","KeyR","KeyB","KeyT","KeyF","KeyC","KeyU","KeyQ","KeyM","KeyL","Digit1","Digit2","Digit3","Digit4","Digit5"].includes(e.code)){e.preventDefault();return say("Trekking area: no gathering or crafting");}
    if (!grounded || ui.recovery) return;
    if(["Digit1","Digit2","Digit3","Digit4","Digit5"].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();
      if(planning||cooking||torch.active||torch.throwing)return say("Free your hands and finish your current work first");
      bow.toggle(false);torch.stow();
      if(e.code==="Digit4"||e.code==="Digit5"){crops.stow?.();villageWork.begin(e.code);}else crops.begin(e.code);
      return;
    }
    if(["KeyF","KeyB","KeyT","KeyK","KeyN","KeyQ","KeyM","KeyL","KeyC","KeyU","KeyZ","KeyR","KeyG"].includes(e.code))crops.stow?.();
    if((e.code==="KeyZ"||e.code==="KeyK")&&domestic.begin(e.code,planning||cooking||torch.active||torch.throwing||ui.aim))return;
    if(e.code==="KeyC"||e.code==="KeyU"){
      if(torch.active||torch.throwing)return say("Free your hands · Shift+F extinguishes and throws the torch");
      if(cooking||planning)return say("Finish cooking or building first");
    }
    if(["KeyQ","KeyM","KeyL"].includes(e.code)){
      if(torch.throwing||cooking)return;
      if(torch.active)return say("Free your hands · Shift+F to put out and throw");
      cancel();bow.toggle(false);torch.stow();chores.begin(e.code);return;
    }
    if (e.code === "KeyR" || e.code === "KeyG") {
      if(!torch.active&&!torch.throwing&&!planning&&!cooking&&!ui.aim&&bridge.start(e.code))return;
      const a = fauna.fallen(p);
      if (a && (e.code === "KeyR" || !a.harvested)) {
        cancel();
        timeout = 0;
        loot.begin(a, e.code === "KeyR");
        return;
      }
      if (e.code === "KeyR")
        return say("Approach a fallen animal to recover arrows");
    }
    switch (e.code) {
      case "KeyF": {
        if(torch.throwing)return;
        const owned=!!store.torch;
        if(!craftTorch(store))return say("Torch needs "+torchCost+" wood · G gathers branches");
        if(!owned)save();
        cancel();
        bow.toggle(false);
        torch.toggle(e.shiftKey);
        say(!owned?"Torch crafted · −"+torchCost+" wood":torch.throwing?e.shiftKey?"Putting out torch…":"Throwing torch…":"Lighting torch…");
        break;
      }
      case "KeyB":
        bow.toggle(false);
        build();
        break;
      case "KeyT": bow.toggle(false);tendFire();break;
      case "KeyK": beginCooking();break;
      case "KeyN": eatMeal();break;
      case "KeyG": {
        const shop=world.shopAt?.(p,store);
        if(shop){
          if(!shop.available)return say("Already searched");
          if(!shop.near)return say("Move closer to the gold supply case");
          const items=takeSupplies(shop.room,store,Date.now());
          if(items){save();world.shopAt(p,store);say("Collected · "+items);}
          return;
        }
        if (!near) return say("Look for fallen branches or gray stone piles");
        store.used[near.id] = Date.now() + 90000;
        const kind=near.type;near=null;
        if(kind==="stone"){store.stone+=3;ui.missionGather?.(3,"stone");say("+3 stone");}
        else{store.wood+=4;ui.missionGather?.(4,"wood");say("+4 wood");}
        save();gatherSites(true);
        break;}
      case "KeyC":
        if (!store.bow) return say(firstBowHint + " first");
        if (store.wood < 2) return say("Need 2 wood for 6 arrows");
        crafting.begin("arrows",store,()=>{
          store.wood-=2;
          store.arrows+=6;
          save();
          say("6 arrows stored in the quiver");
        });
        break;
      case "KeyU": {
        if (store.bow >= 3) return say("Recurve bow fully upgraded");
        const useHide = store.bow > 0 && store.hides > 0;
        const cost = bowCost[store.bow] - (useHide ? 2 : 0);
        if (store.wood < cost)
          return say("Need " + cost + " wood for " + bows[store.bow]);
        crafting.begin("bow",store,()=>{
        if (useHide) store.hides--;
        store.wood -= cost;
        store.bow++;
        say(store.bow === 1 ? "Ash bow crafted · C crafts 6 arrows for 2 wood" : bows[store.bow - 1] + " · greater range and power");
        save();
        });
        break;
      }
    }
  });
  $("returnCamp").disabled = !home;
  $("returnCamp").onclick = () => {
    if (!home) return;
    const { x, z, angle } = store.site;
    controller.reset(
      x + Math.sin(angle) * 4.6,
      z + Math.cos(angle) * 4.6,
      angle,
    );
    $("resume").click();
  };
  const combat = {
    health: 100,
    immune: 0,
    healIn: 0,
    flash: 0,
    threat: "",
    strike(damage, name, yaw) {
      if (!combat.active || combat.immune > 0) return;
      ui.cancelRecovery();
      ui.cancelVillageWork();
      crafting.cancel();
      cancel();
      combat.health = Math.max(0, combat.health - damage);
      combat.flash = 0.44;
      combat.direction = yaw;
      combat.immune = 0.86;
      combat.healIn = 9;
      say(name + " hit · −" + damage + " health");
    },
  };
  ui.combat = combat;
  const domestic=homeActions(world,hero,ui,store,save,say,bow);
  const burns=playerFire(scene,hero);
  const spine = hero.boneByName.spine_03,
    restore = ui.restorePose;
  let unhurt;
  ui.restorePose = () => {
    restore();
    if (unhurt) spine.quaternion.copy(unhurt);
    unhurt = null;
  };
  return (dt, state, day, weather=0) => {
    combat.immune = Math.max(0, combat.immune - dt);
    combat.healIn = Math.max(0, combat.healIn - dt);
    combat.flash = Math.max(0, combat.flash - dt);
    combat.active =
      !ui.boat.aboard && !state.swim && !ui.photo && !ui.cinematic && Math.hypot(p.x, p.z) > 6;
    if (!ui.chore?.home && !combat.healIn && !combat.threat)
      combat.health = Math.min(100, combat.health + dt * 5);
    grounded = state.grounded && !state.swim && !ui.boat.aboard;
    if (!grounded || ui.photo) {
      bow.toggle(false);
      cancel();
    }
    world.drying=store.fuel>0&&nearFire();
    const sources=collectFires(world,store.fuel>0?store.fire:null);
    fauna.update(
      p,
      ui.cinematic ? 0 : dt,
      state,
      controller.keys.has("ControlLeft") || controller.keys.has("ControlRight"),
      day,
      combat,
    );
    const warning=burns.update(p,state,ui.cinematic?0:dt,sources,ui.boat.aboard,combat,say);
    if(warning)combat.threat=warning;
    if (!combat.health) {
      domestic.cancel();
      burns.reset();
      bow.toggle(false);
      torch.stow();
      ui.cancelVillageWork();crafting.cancel();bridge.cancel();chores.cancel();
      controller.reset();
      combat.health = 100;
      combat.immune = 6;
      combat.threat = "";
      say("Knocked out · Returned to Sunrise Ridge · Gear retained");
    }
    $("danger").textContent = combat.threat;
    $("vitals").hidden =
      combat.health === 100 && ui.stamina>=99.99 && !ui.chore?.home && !combat.threat && !combat.flash;
    $("health").textContent = Math.ceil(combat.health) + " / 100";
    $("stamina").textContent=Math.ceil(ui.stamina)+" / 100";
    $("endurance").style.width=ui.stamina+"%";
    $("bar").style.width = combat.health + "%";
    $("wound").style.opacity = combat.flash * 1.65;
    if (combat.flash > 0 && grounded && !ui.recovery) {
      // Lean away from the source of the blow and recover before the next step.
      unhurt = spine.quaternion.clone();
      const t = 1 - combat.flash / 0.44;
      const recoil = 0.27 * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t);
      const axis = new V(
        Math.sin(combat.direction),
        0,
        -Math.cos(combat.direction),
      );
      axis.applyQuaternion(
        spine.parent.getWorldQuaternion(new T.Quaternion()).invert(),
      );
      spine.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(axis, recoil),
      );
    }
    bow.update(dt, grounded && !planning && !ui.boat.aboard);
    loot.update(dt, grounded);
    updateFire(dt);
    torch.update(dt,state,planning||cooking>0||!!ui.chore);
    chores.update(dt,grounded&&!ui.recovery&&!ui.cinematic&&!planning&&!ui.aim);
    const villageEnabled=grounded&&!ui.recovery&&!ui.cinematic&&!planning&&!ui.aim&&!ui.photo&&!torch.active&&!torch.throwing&&!cooking;
    crops.update(dt,villageEnabled,weather);villageWork.update(dt,villageEnabled);
    bridge.update(dt,grounded&&!ui.recovery&&!ui.cinematic&&!planning&&!ui.aim&&!torch.active&&!torch.throwing);
    crafting.update(dt,grounded&&!ui.cinematic&&!ui.boat.aboard&&!ui.recovery);
    domestic.update(dt,state,grounded&&!ui.cinematic&&!ui.recovery&&!ui.boat.aboard&&!planning&&!ui.photo);
    const body = grounded && fauna.fallen(p);
    gatherSites();
    timeout -= dt;
    if (planning) {
      site = locate(state.az);
      preview.position.copy(site);
      preview.rotation.y = site.angle;
      ghost.color.set(site.ok ? 0x9aefc4 : 0xff6852);
    }
    $("returnCamp").disabled = !home;
    $("kit").hidden = ui.boat.aboard || state.swim || inTrekRegion(p.x,p.z);
    $("supplies").textContent =
      store.wood + " wood  |  " + (store.rope?store.rope+" rope  |  ":"") + store.stone + " stone" +
      "    ·   " +
      store.arrows +
      " arrows" +
      (store.meat ? "   ·   " + store.meat + " raw meat" : "") +
      (store.eggs?" | "+store.eggs+" eggs":"") + (store.milk?" | "+store.milk+" milk":"") +
      (store.cooked ? "  |  "+store.cooked+" cooked" : "") +
      (store.hides ? "   ·   " + store.hides + " hide" : "");
    const farmStock=$("village-supplies");if(farmStock)farmStock.textContent="Water "+store.water+"/8   ·   "+store.seeds+" seeds   ·   "+store.millet+" millet"+(store.dokoCarrying?"   ·   Doko carried":"");
    $("equipment").textContent =
      (store.bow ? bows[store.bow - 1] : "Unarmed") + (store.torch ? (" · "+torch.status) : "") +
      (home
        ? "   /   " +
          houses[store.level - 1] +
          " · " +
          Math.round(home.position.distanceTo(p)) +
          " m"
        : "");
    $("actions").textContent = ui.aim
      ? !store.arrows ? "C Craft 6 arrows · 2 wood   |   Right-click to stow" : ui.equipping
        ? "Unslinging bow…   ·   Hold left to draw"
        : ui.nocking
          ? "Nocking arrow…   ·   Hold left to draw"
          : "Hold left to draw   ·   Release to shoot   ·   Right-click to stow"
      : planning
        ? "B confirm   ·   X cancel"
        : (!store.bow ? firstBowHint + "   ·   G gather branches" : !store.arrows ? "C Craft 6 arrows · 2 wood   |   U upgrade bow" : "Right-click to equip   |   C arrows   |   U upgrade bow") + "   ·   B " +
          (home ? "upgrade base" : "build") +
          "\nT fire   |   K cook   |   N eat   |   F " + (store.torch?(torch.active?"throw lit · Shift+F put out & throw":"light torch"):"craft torch ("+torchCost+" wood)");
    if(!ui.aim&&!planning&&(ui.cropHint||ui.woodWaterHint||store.dokoCarrying||store.millet>0))$("actions").textContent+="\n1 Plant  ·  2 Water  ·  3 Harvest/doko  ·  4 Chop  ·  5 Fetch water";
    if(ui.chore?.craft)$("actions").textContent="Crafting · "+Math.ceil(ui.chore.end-ui.chore.t)+"s";
    if (ui.recovery)
      $("actions").textContent = ui.recovery.done ? "" : "X   Cancel";
    const bodyHint =
      body && !planning
        ? [
            body.rig.shafts.length
              ? "R   Recover arrow (" + body.rig.shafts.length + ")"
              : "",
            !body.harvested ? "G   Harvest meat and hide" : "",
          ]
            .filter(Boolean)
            .join("   ·   ")
        : "";
    const shop=world.shopAt?.(p,store);
    const shopHint=shop && (shop.room.name+"  ·  "+(!shop.available?"Already searched":shop.near?"G Take "+contents(shop.room,store):"Search the gold case"));
    const fireHint=nearFire()?(cooking>0?"Cooking... "+Math.ceil(cooking)+"s":store.fuel>0?"K Cook food | T Add fuel | N Eat ("+Math.ceil(store.fuel)+"s fire)":"T Relight fire"):"";
    const hint =
      ui.recovery && !ui.recovery.done
        ? !ui.recovery.started
          ? "Moving into reach…"
          : ui.recovery.shaft
            ? ui.recovery.t < 1
              ? "Pulling arrow…"
              : "Returning arrow to quiver…"
            : "Gathering meat and hide…"
        : timeout > 0
          ? notice
          : planning
            ? site.ok
              ? "B   Build shelter · 10 wood"
              : "Move to clear, flatter ground"
            : body
              ? species[body.kind] + "   ·   " + bodyHint
              : shopHint || (fireHint && !ui.aim ? fireHint : near && !ui.aim ? (near.type==="stone"?"G Gather stone | +3 stone":"G Gather branches | +4 wood") : home && !hearth && home.position.distanceTo(p)<10 ? "T Build campfire | 3 wood + 3 stone" : "");
    if (hint && !ui.boat.aboard) $("prompt").textContent = hint;
  };
}
