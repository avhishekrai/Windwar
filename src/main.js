import { loadBear } from "./bear.js";
import {exportProgress,importProgress} from "./saveTransfer.js";
import { loadRealisticTrees } from "./realisticTrees.js";
import { resolutionController,resolutionLimits,renderGovernor,nativeRatio } from "./performance.js";
import { expedition, missions } from "./campaign.js";
import { createDirector } from "./cinematics.js";
import { loadWolf } from "./wolf.js";
import { loadDeer } from "./deer.js";
import { loadBoar } from "./boar.js";
import { camp } from "./camp.js";
import { fauna } from "./fauna.js";
import { rowboat } from "./rowboat.js";
import { shoals } from "./fish.js";
import { texturesReady,tuneSurfaceTextures } from "./textures.js";
import { waterLevel } from "./land.js";
import { pipeline } from "./post.js";
import { life } from "./life.js";
import { precipitation } from "./weatherEffects.js";
import { places } from "./places.js";
import { soundscape } from "./audio.js";
import * as T from "three";
import { loadHero } from "./hero.js";
import { World } from "./world.js";
import { controls } from "./control.js";
import { atmosphere } from "./sky.js";
import { waters } from "./water.js";
import { clock, player as playerUniform } from "./material.js";
const player = playerUniform.value;
const reviewCharacter = location.hash === "#character-preview" || location.hash.startsWith("#character-portrait");
const elements = new Map();
const $ = (id) => { if(!elements.has(id)) elements.set(id, document.getElementById(id)); return elements.get(id); };
window.addEventListener("error", (e) => {
  $("load").hidden = false;
  $("load").textContent = e.message;
});
window.addEventListener("unhandledrejection", (e) => {
  $("load").hidden = false;
  $("load").textContent = e.reason;
});
if(location.hash==="#rtx-ultra"&&localStorage.quality==null)localStorage.quality="3";
const q = Math.max(0,Math.min(3,Math.round(Number(localStorage.quality ?? 1)) || 0));
const renderer = new T.WebGLRenderer({
  antialias: q > 0,
  powerPreference: "high-performance",
});
renderer.debug.onShaderError = (gl, program, v, f) => {
  throw Error(
    gl.getProgramInfoLog(program) +
      gl.getShaderInfoLog(v) +
      gl.getShaderInfoLog(f),
  );
};
const canvas = renderer.domElement;
document.body.prepend(canvas);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
tuneSurfaceTextures(renderer,q);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(56, innerWidth / innerHeight, 0.12, 4200);
scene.add(camera);
// Ground clutter is rendered in the main view, not the expensive planar mirror.
camera.layers.enable(1);
const world = new World(scene, q),
  sky = atmosphere(scene, camera, renderer, q),
  water = waters(scene, sky.sun, q, world, renderer);
const resolutionMode=["auto","native","balanced"].includes(localStorage.renderResolution)?localStorage.renderResolution:"auto";
const postEnabled=q>0&&renderer.extensions.has("EXT_color_buffer_float");
const outputScale=()=>nativeRatio(devicePixelRatio,innerWidth,innerHeight);
const limits=()=>resolutionLimits(q,devicePixelRatio,innerWidth,innerHeight,resolutionMode);
const initial=limits(),resolution=resolutionController(initial.maximum,initial.minimum),governor=renderGovernor();
let scale = resolution.scale;
function resize() {
  const b=limits();scale=resolution.setBounds(b.maximum,b.minimum);
  // Keep the final canvas native and upscale only the 3D render target when Balanced is selected.
  renderer.setPixelRatio(postEnabled?outputScale():scale);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  sky.resize();
}
resize();
addEventListener("resize", resize);
const atmosphereState = { weather: 0, under: false, renderScale:postEnabled?scale/outputScale():1, load:0 };
const render = pipeline(renderer, scene, camera, q, sky.sun, atmosphereState);
// Generate nearby terrain concurrently with the character and textures.
let warming = true;
function warmTerrain(){ if(!warming)return; world.update(0,0); requestAnimationFrame(warmTerrain); }
requestAnimationFrame(warmTerrain);
import {loadOldTown} from "./oldTown.js";
const [hero, bearBank, wolfBank, deerBank, boarBank] = await Promise.all([
  loadHero(),
  loadBear(),
  loadWolf(),
  loadDeer(),
  loadBoar(),
  texturesReady,
  loadRealisticTrees(),
  loadOldTown(world),
]);
warming = false;
world.treeX=undefined;
scene.add(hero.root);
const ui = { paused: false, photo: false, sensitivity: 1 };
const boat = rowboat(world, hero),
  wildlife = shoals(world, q);
ui.boat = boat;
const controller = controls(hero, camera, world, canvas, ui);
const weatherEffects=precipitation(world,hero,q);
const audio = soundscape($("sound")),
  nature = life(world, audio),
  discover = places(world, ui, () => {
    ui.photo = !ui.photo;
    show();
  });
world.wildlifeSound=audio.animal;
const survival = camp(
  world,
  camera,
  hero,
  ui,
  controller,
  fauna(world, bearBank, wolfBank, deerBank, boarBank),
  canvas,
);
const campaign = expedition(localStorage);
ui.missionGather = (n,type) => campaign.gather(n,type);
const director = createDirector(world,camera,hero,ui,controller,{panel:$("cinematic"),title:$("cinematic-title"),subtitle:$("cinematic-subtitle"),line:$("cinematic-line")},show);
let missionStage=-1,toastTime=0,missionRefresh=0;
function updateMission(dt,state){
  if(!ui.cinematic && !ui.photo){
    const result=campaign.update(dt,player,boat,ui.campInfo());
    if(result){$("mission-toast").textContent="CHAPTER COMPLETE  |  "+result.mission.title;$("mission-toast").hidden=false;toastTime=3.5; if(result.mission.scene) director.start(result.mission.scene);}
    if(toastTime>0){toastTime-=dt;if(toastTime<=0)$("mission-toast").hidden=true;}
  }
  const stage=campaign.state.stage;
  missionRefresh-=dt;
  if(missionStage===stage && missionRefresh>0)return;
  missionRefresh=.10;
  const objective=campaign.objective(player,boat,ui.campInfo());
  $("mission-title").textContent=objective.title;$("mission-desc").textContent=objective.desc;$("mission-detail").textContent=objective.detail;
  $("mission-count").textContent=stage>=missions.length?"COMPLETE":(stage+1)+" / "+missions.length;
  $("mission-bar").style.width=Math.round(objective.progress*100)+"%";
  $("mission-nav").hidden=!objective.target;
  if(objective.target){const dx=objective.target[0]-player.x,dz=objective.target[1]-player.z;const a=state.az;const rx=Math.cos(a)*dx-Math.sin(a)*dz,rz=Math.sin(a)*dx+Math.cos(a)*dz;$("mission-arrow").style.setProperty("--mission-turn",Math.atan2(rx,-rz)+"rad");$("mission-distance").textContent=Math.round(objective.distance)+" m";}
  if(missionStage!==stage){missionStage=stage;const log=$("mission-log");log.replaceChildren();const header=document.createElement("b");header.textContent="EXPEDITION JOURNAL  ["+campaign.state.completed.length+"/"+missions.length+"]";log.append(header);missions.forEach((m,i)=>{const row=document.createElement("div");row.textContent=(campaign.state.completed.includes(m.id)?"\u2713 ":i===stage?"\u25b8 ":"\u25cb ")+(i+1)+". "+m.title;row.style.opacity=i!==stage&&!campaign.state.completed.includes(m.id)?".48":"1";log.append(row);});}
}
const test =
  import.meta.env.DEV && location.search === "?benchmark"
    ? (await import("./benchmark.js")).benchmark(
        scene,
        renderer,
        world,
        controller,
        player,
      )
    : null;
let resizePending = false;
let shadowFrame = 0;
renderer.shadowMap.autoUpdate = !!test;
let flash = 0;
let hour = 16.85,
  hidden = false,
  frames = 0,
  fps = 0,
  elapsed = 0,
  last = performance.now(),
  ready = false,
  hudRefresh = 0, lastCompassAz = Infinity;
function show() {
  $("hud").hidden = hidden || ui.photo || ui.paused || ui.cinematic || !ready;
  $("photo").hidden = !ui.photo || hidden;
}
function pause(value) {
  ui.paused = value;
  audio.pause(value);
  controller.keys.clear();
  if (value) {
    ui.lowerBow();
    document.exitPointerLock();
    $("pause").showModal();
    $("hour").value = hour;
  } else $("pause").close();
  show();
}
$("menu").onclick = () => pause(true);
$("pause").oncancel = (e) => {
  e.preventDefault();
  pause(false);
};
$("resume").onclick = () => pause(false);
$("home").onclick = () => {
  controller.reset();
  pause(false);
};
import {district,oldTown} from "./district.js";
$("visitOldTown").onclick=()=>{
 controller.reset(oldTown.x-19,oldTown.z+32);
 pause(false);
};
$("visitCity").onclick = () => {
  controller.reset(district.x,district.z+62);
  pause(false);
};
$("visitBoat").onclick = () => {
  controller.visitBoat();
  pause(false);
};
$("exportSave").onclick=()=>{try{const url=URL.createObjectURL(new Blob([exportProgress(localStorage)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="Windward-save.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$("saveStatus").textContent="Save exported to Downloads.";}catch(e){$("saveStatus").textContent="Could not export: "+e.message;}};
$("importSave").onclick=()=>$("saveFile").click();
$("saveFile").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>5e6)throw Error("Save file is too large");if(!confirm("Replace this browser profile’s Windward progress with the selected save?"))return;importProgress(localStorage,await file.text());location.reload();}catch(err){$("saveStatus").textContent="Could not import: "+err.message;}finally{e.target.value="";}};
$("quality").selectedIndex = q;
$("renderResolution").value=resolutionMode;
$("renderResolution").onchange=e=>{localStorage.renderResolution=e.target.value;location.reload();};
$("quality").onchange = (e) => {
  localStorage.quality = e.target.selectedIndex;
  location.reload();
};
$("hour").oninput = (e) => (hour = +e.target.value);
$("mouse").oninput = (e) => (ui.sensitivity = +e.target.value);
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("snap").onclick = () => {
  ui.photo = true;
  pause(false);
};
canvas.onclick = () => {
  if (!ui.paused && !ui.aim && !ui.cinematic) canvas.requestPointerLock?.()?.catch(() => {});
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !ui.paused && !ui.cinematic) pause(true);
};
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if(ui.cinematic){if(e.code==="Enter"||e.code==="Escape"){e.preventDefault();director.stop();}return;}
  if(e.code==="KeyJ"&&!ui.paused&&!ui.photo)$("mission-log").hidden=!$("mission-log").hidden;
  if (e.code === "Escape" && !ui.paused && !document.pointerLockElement) {
    e.preventDefault();
    pause(true);
  }
  if (ui.paused) return;
  if (e.code === "KeyP") ui.photo = !ui.photo;
  if (e.code === "KeyH") hidden = !hidden;
  if (e.code === "Enter" && ui.photo) {
    render();
    const a = document.createElement("a");
    a.download = "Windward.png";
    a.href = canvas.toDataURL();
    a.click();
  }
  show();
});
const ticks = Array.from({ length: 72 }, (_, i) => {
  let t = document.createElement("span");
  t.textContent =
    i % 9 ? "" : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][i / 9];
  $("ticks").append(t);
  return t;
});
function frame(now) {
  let real = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.06, real);
  last = now;
  if (ui.paused) {
    requestAnimationFrame(frame);
    return;
  }
  if (resizePending) {
    if(!postEnabled)resize();
    resizePending = false;
  }
  if (!ui.photo) {
    clock.value += dt;
    hour = (hour + dt / 90) % 24;
  }
  world.update(player.x, player.z);
  let state = controller.update(dt);
  director.update(dt);
  if(reviewCharacter && !ui.cinematic){
    const portrait=location.hash.startsWith("#character-portrait");
    const reviewAngle=location.hash.endsWith("-back")?Math.PI:location.hash.endsWith("-side")?Math.PI/2:0;
    const breathView=location.hash.includes("-breath"),handsView=location.hash.includes("-hands"),jumpView=location.hash.includes("-jump");
    const heading=hero.root.rotation.y+reviewAngle, y=jumpView?.95:handsView?.91:breathView?1.22:portrait?1.67:1.02, distance=jumpView?2.50:handsView?.95:breathView?1.40:portrait?.84:2.70;
    const top=location.hash.endsWith("-top");
    const nearTop=top?.22:distance;
    camera.position.set(hero.root.position.x+Math.sin(heading)*nearTop,hero.root.position.y+(top?2.65:y),hero.root.position.z+Math.cos(heading)*nearTop);
    camera.lookAt(hero.root.position.x,hero.root.position.y+y,hero.root.position.z);
    hero.root.visible=true;
    camera.updateMatrixWorld(true);
  }
  $("freelook").hidden = !state.freeLook;
  let target = [
    Math.pow(0.5 - 0.5 * Math.cos(clock.value * 0.013), 2),
    0,
    0.28,
    0.49,
    0.65,
    0.86,
    1,
  ][$("weather").selectedIndex];
  const refreshShadows=!!test || !ready || shadowFrame++ % ([4,3,3,2][q]+governor.level*(q===3?2:1)) === 0;
  let { day, weather } = sky.update(
    hour,
    target,
    dt,
    camera.position.y < waterLevel(camera.position.x, camera.position.z),
    flash,
    refreshShadows,
  );
  atmosphereState.weather = weather;
  atmosphereState.renderScale=postEnabled?Math.min(1,scale/outputScale()):1;
  atmosphereState.load=governor.level;
  atmosphereState.under = camera.position.y < waterLevel(camera.position.x, camera.position.z);
  wildlife(player, ui.photo ? 0 : dt, day);
  water(player.x, player.z, day, hero, state, boat,governor.level);
  discover(player, dt);
  if (boat.aboard)
    $("prompt").textContent =
      "W / S   Row both     ·     A / D   Steer with oars     ·     E   Leave boat";
  else if (boat.canBoard(player)) $("prompt").textContent = "E   Board rowboat";
  survival(ui.photo ? 0 : dt, state, day);
  if(ready && !test) updateMission(dt,state);
  flash = nature(player, state, day, weather, dt);
  if (!ready && world.map.size < Math.min(world.wanted.size, 110)) {
    requestAnimationFrame(frame);
    return;
  }
  if (!test) renderer.shadowMap.needsUpdate = !ready || refreshShadows;
  hero.visual?.face?.update(ui.photo?0:dt,{moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat,health:ui.combat?.health,hit:(ui.combat?.flash||0)/.44,cinematic:ui.cinematic,relief:toastTime>0});
  hero.visual?.breathing?.update(ui.photo?0:dt,{moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat,hit:(ui.combat?.flash||0)/.44});
  if(reviewCharacter&&hero.visual?.face){canvas.dataset.expression=hero.visual.face.expression;canvas.dataset.blink=hero.visual.face.blink.toFixed(3);canvas.dataset.breath=hero.visual.breathing.chest.toFixed(3);canvas.dataset.breathRate=hero.visual.breathing.rate.toFixed(3);canvas.dataset.jumpPhase=ui.jumpPhase||"ground";}
  hero.syncVisual?.();
  weatherEffects(player,state,weather,ui.photo?0:dt,boat.aboard);
  render();
  test?.(now);
  if (!ready) {
    ready = true;
    $("load").hidden = true;
    show();
    if(!test){updateMission(0,state);if(!campaign.state.introSeen){campaign.markIntro();director.start("intro");}}
  }
  frames++;
  elapsed += real;
  if (elapsed >= 1) {
    fps = Math.round(frames / elapsed);
    frames = elapsed = 0;
    if (!test && ready && !ui.photo) governor.sample(fps);
    if (!test && ready && !ui.photo && resolution.sample(fps)) {
      scale=resolution.scale; resizePending=true;
    }
  }
  hudRefresh -= real;
  if(hudRefresh<=0){
  hudRefresh=.075;
  if(Math.abs(state.az-lastCompassAz)>.002){
  lastCompassAz=state.az;
  ticks.forEach(
    (t, i) =>
      (t.style.left =
        145 +
        (((((i * 5 + (state.az * 180) / Math.PI) % 360) + 540) % 360) - 180) *
          3 +
        "px"),
  );
  }
  $("meta").textContent =
    Math.round(player.y) +
    " M  /  " +
    String(Math.floor(hour)).padStart(2, "0") +
    ":" +
    String(Math.floor((hour % 1) * 60)).padStart(2, "0") +
    "  /  " +
    (weather > 0.58
      ? player.y > 248
        ? "SNOW"
        : "RAIN"
      : weather > 0.21
        ? "CLOUDY"
        : "CLEAR");
  $("renderStatus").textContent=Math.round(innerWidth*scale)+" × "+Math.round(innerHeight*scale)+" scene  |  "+Math.round(scale/outputScale()*100)+"% native";
  $("stats").textContent = $("monitor").checked
    ? fps +
      " FPS · " +
      player.toArray().map(Math.round).join(" / ") +
      " · " +
      world.map.size +
      " tiles  /  " + Math.round(scale/outputScale()*100) + "% render"
    : "";
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
