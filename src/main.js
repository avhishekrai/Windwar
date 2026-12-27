import {loadFarm} from "./farmRig.js";
import {farm} from "./farm.js";
import { loadBear } from "./bear.js";
import {exportProgress,importProgress} from "./saveTransfer.js";
import {hasProgress,newGame,archives,restoreArchive,chapterRows,checkpointKey,readCheckpoint,openGround,makeCheckpoint} from "./mainMenu.js";
import { loadRealisticTrees } from "./realisticTrees.js";
import { resolutionController,resolutionLimits,renderGovernor,nativeRatio } from "./performance.js";
import { expedition, missions } from "./kirat.js";
import {valley} from "./valley.js";
import { createDirector } from "./cinematics.js";
import { createStorySound } from "./storySound.js";
import {createNpcVoice, makeNpcOverlay, splitNpcNote} from "./npcVoice.js";
import "./npcVoice.css";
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
const homecomingReview=location.hash==="#homecoming-preview";
const shrineReview = location.hash === "#shrine-preview";
const bridgeReview = location.hash === "#bridge-preview";
const reviewCharacter = location.hash === "#character-preview" || location.hash.startsWith("#character-portrait");
const npcReview=location.hash==="#npc-preview";
const benchmarkReview=import.meta.env.DEV&&location.search==="?benchmark";
const reviewMode=homecomingReview||shrineReview||bridgeReview||reviewCharacter||npcReview||benchmarkReview;
const initialCheckpoint=reviewMode?null:readCheckpoint(localStorage);
const elements = new Map();
const $ = (id) => { if(!elements.has(id)) elements.set(id, document.getElementById(id)); return elements.get(id); };
let loadingProgress=0,loadingFailed=false;
function loadProgress(value,status){
  if(loadingFailed)return;
  loadingProgress=Math.max(loadingProgress,Math.min(1,value));
  $("load-fill").style.width=(loadingProgress*100).toFixed(1)+"%";
  $("load-progress").setAttribute("aria-valuenow",String(Math.round(loadingProgress*100)));
  $("load-percent").textContent=Math.round(loadingProgress*100)+"%";
  $("load-status").textContent=status;
}
function loadError(message){
  loadingFailed=true;$("load").hidden=false;$("load").classList.add("load-error");
  $("load-status").textContent="Could not enter the valley.";
  $("load-detail").textContent=String(message?.message||message||"Unknown loading error");
  $("load-retry").hidden=false;$("main-menu").hidden=true;$("chapter-panel").hidden=true;$("load").classList.remove("chapter-mode");
}
$("load-retry").onclick=()=>location.reload();
window.addEventListener("error",e=>loadError(e.message));
window.addEventListener("unhandledrejection",e=>loadError(e.reason));
loadProgress(.035,"Waking the valley");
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
function warmTerrain(){ if(!warming)return; world.update(initialCheckpoint?.x??0,initialCheckpoint?.z??0); requestAnimationFrame(warmTerrain); }
requestAnimationFrame(warmTerrain);
import {loadOldTown} from "./oldTown.js";
let loadedAssets=0;
const assets=[
 ["Kiran's character",loadHero()],["Wildlife",loadBear()],["Wildlife",loadWolf()],["Wildlife",loadDeer()],["Wildlife",loadBoar()],["Village livestock",loadFarm()],
 ["Natural textures",texturesReady],["Himalayan forest",loadRealisticTrees()],["Old town",loadOldTown(world)]
];
const [hero,bearBank,wolfBank,deerBank,boarBank,stock]=await Promise.all(assets.map(async ([name,task])=>{
  const result=await task;
  loadProgress(.08+.62*(++loadedAssets/assets.length),"Loading "+name);
  return result;
}));
loadProgress(.70,"Preparing trails and mountain terrain");
warming = false;
world.treeX=undefined;
scene.add(hero.root);
const ui = { paused:false,photo:false,sensitivity:1,titleOpen:!reviewMode,cinematic:!reviewMode||homecomingReview,menuReplay:false };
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
const campaign = expedition(localStorage,ui);
world.farm=farm(world,stock);
const valleyUpdate=valley(world,ui,audio,hero);
// Explicit review-only viewpoints; normal spawn and movement are unchanged.
if(initialCheckpoint)controller.reset(initialCheckpoint.x,initialCheckpoint.z,initialCheckpoint.heading);
if(homecomingReview)controller.reset(10.4,-20.0,0);
if(npcReview)controller.reset(9.2,-18.1,0);
if(shrineReview) controller.reset(-0.5,-31,0);
if(bridgeReview && ui.campInfo().bridge){controller.reset(49,-82,Math.PI/2);hero.root.position.y=world.bridgeDeck(49,-82,Infinity);player.copy(hero.root.position);hero.root.rotation.y=Math.PI/2;}
world.denHit=()=>{campaign.disturb();journal()};
ui.drum=audio.drum;
let journalPage=0;
function journal(){
 const s=campaign.state,log=$("mission-log");
 const pages=[missions.map((m,i)=>(i<s.stage?"✓ ":i===s.stage?"› ":"○ ")+(i+1)+"  "+m.title).join("\n"),...missions.slice(0,s.stage).map(m=>m.title+"\n\n"+m.lines.join("\n\n")),...s.notes];
 pages.push("About this story\n\nThis valley and its families are fictional. The four communities have their own histories and living traditions. The encounters with Ban Jhākri belong to Kiran’s story.");
 if(s.rescue!==null)pages.push(s.rescue?"Dhanraj helped carry the seed grain home.":"Maya sent a search party for Dhanraj.");
 journalPage=(journalPage+pages.length)%pages.length;
 const header=document.createElement("b");header.textContent="ANCESTOR’S JOURNAL   ·   Respect "+s.respect;
 log.replaceChildren(header,"\nपुर्खाको बाटो  ·  "+(journalPage+1)+" / "+pages.length+"   [  ]  turn pages\n\n"+pages[journalPage]);
}

const storySound=createStorySound($("sound"));
const npcVoice=createNpcVoice({slider:$("sound"),ui,overlay:makeNpcOverlay($("hud")),canvas});
let pendingNpcQuest=null,queuedScene=null;
ui.stopNpcVoice=()=>{npcVoice.stop();pendingNpcQuest=null;queuedScene=null;};
// Warm the sprite from the first trusted user gesture (title or gameplay).
addEventListener("pointerdown",()=>npcVoice.unlock(),{once:true});
addEventListener("keydown",()=>npcVoice.unlock(),{once:true});
const director = createDirector(world,camera,hero,ui,controller,{panel:$("cinematic"),title:$("cinematic-title"),subtitle:$("cinematic-subtitle"),line:$("cinematic-line"),nepali:$("cinematic-nepali"),speaker:$("cinematic-speaker"),fade:$("cinematic-fade")},onDirectorChange,storySound);
let currentState=null,checkpointTime=0,lastCheckpoint=initialCheckpoint,replayReturn=null,restoreId=null;
function savePosition(force=false){
  if(reviewMode||ui.menuReplay||!campaign.state.introSeen||!currentState)return;
  const c=makeCheckpoint(world,player,currentState,boat,ui);
  if(c){
    if(force||!lastCheckpoint||Math.hypot(c.x-lastCheckpoint.x,c.z-lastCheckpoint.z)>1.2||Math.abs(c.heading-lastCheckpoint.heading)>.35){
      try{localStorage.setItem(checkpointKey,JSON.stringify(c));lastCheckpoint=c}catch{}
    }
  }
}
addEventListener("pagehide",()=>savePosition(true));
function titleMessage(text){$("main-message").textContent=text}
function refreshMenu(){
  const saved=hasProgress(localStorage),stage=campaign.state.stage;
  $("load-begin").hidden=false;$("load-begin").querySelector("span").textContent="New Game";
  $("load-continue").hidden=false;$("load-continue").disabled=!saved;
  $("load-chapters").hidden=false;
  $("continue-note").textContent=saved?(stage>=missions.length?"Story complete • Free exploration":"Chapter "+(stage+1)+" · "+missions[stage].title):"No saved journey yet";
  const backups=archives(localStorage);
  $("backup-list").hidden=!backups.length;
  const select=$("backup-select"),selected=select.value;
  select.replaceChildren(...backups.map(b=>{const o=document.createElement("option");o.value=b.id;o.textContent=new Date(b.created).toLocaleString()+" · "+b.reason;return o}));
  if(backups.some(b=>b.id===selected))select.value=selected;
}
function returnToTitle(){
  if(!ui.cinematic&&!ui.titleOpen)savePosition(true);
  director.stop();ui.stopNpcVoice?.();controller.keys.clear();ui.lowerBow?.();
  ui.titleOpen=true;ui.cinematic=true;ui.awaitingIntro=false;ui.paused=false;ui.photo=false;
  if($("pause").open)$("pause").close();
  document.exitPointerLock?.();audio.pause(true);
  $("load").hidden=false;$("load").classList.add("load-ready");$("load").classList.remove("chapter-mode");
  $("chapter-panel").hidden=true;$("main-menu").hidden=false;
  $("load-detail").textContent="Choose your journey.";
  refreshMenu();show();$("load-begin").focus();
}
function leaveTitle(){
  ui.titleOpen=false;ui.cinematic=false;ui.awaitingIntro=false;
  $("load").hidden=true;$("chapter-panel").hidden=true;$("load").classList.remove("chapter-mode");
  audio.pause(false);last=performance.now();controller.keys.clear();hidden=false;show();
}
function beginOpening(){
  if(loadingFailed)return;
  if(homecomingReview&&ui.awaitingIntro){ui.awaitingIntro=false;$("load").hidden=true;director.start("homecoming");show();return;}
  if(!ui.titleOpen)return;
  leaveTitle();campaign.markIntro();director.start("intro");show();
}
function continueGame(){
  if(!ui.titleOpen||loadingFailed)return;
  if(!hasProgress(localStorage)||!campaign.state.introSeen&&campaign.state.stage===0){beginOpening();return}
  leaveTitle();
}
function requestNewGame(){
  if(homecomingReview){beginOpening();return}
  if(!ui.titleOpen||loadingFailed)return;
  if(hasProgress(localStorage))$("new-game-confirm").showModal();else beginOpening();
}
function confirmNewGame(){
  try{
    const recovery=newGame(localStorage);try{sessionStorage.setItem("windward.menuNotice",recovery?"Your previous journey was backed up. Select New Game to begin.":"Select New Game to begin.")}catch{}
    location.reload();
  }catch(err){$("new-game-confirm").close();titleMessage("New Game was not completed: "+err.message);refreshMenu();}
}
function showChapters(){
  if(!ui.titleOpen)return;
  const stage=campaign.state.stage,rows=chapterRows(missions,stage);
  $("chapter-summary").textContent=stage>=missions.length?"All 12 chapters completed. Free exploration is available.":stage+" of "+missions.length+" completed · Chapter "+(stage+1)+" is your current story";
  $("chapter-list").replaceChildren(...rows.map(r=>{
    const row=document.createElement("div");row.className="chapter-row "+r.status;row.setAttribute("role","listitem");
    const num=document.createElement("span");num.className="chapter-index";num.textContent=String(r.index+1).padStart(2,"0");
    const right=document.createElement("div"),title=document.createElement("div"),status=document.createElement("div");
    title.className="chapter-row-title";title.textContent=r.title;status.className="chapter-status";status.textContent=r.status==="current"?"Current chapter":r.status==="completed"?"Completed":"Locked";
    right.append(title,status);row.append(num,right);return row;
  }));
  $("chapter-continue").textContent=stage>=missions.length?"Continue free exploration":"Continue Chapter "+(stage+1);
  $("chapter-opening").disabled=boat.aboard||!!currentState?.swim;
  $("chapter-panel").hidden=false;$("load").classList.add("chapter-mode");$("chapter-back").focus();
}
function closeChapters(){$("chapter-panel").hidden=true;$("load").classList.remove("chapter-mode");$("load-chapters").focus()}
function replayOpeningFromTitle(){
  if(!ui.titleOpen||boat.aboard||currentState?.swim)return;
  if(!hasProgress(localStorage)){beginOpening();return}
  replayReturn={x:player.x,z:player.z,heading:currentState?.moveAz??initialCheckpoint?.heading??0};
  ui.menuReplay=true;leaveTitle();controller.reset();world.update(0,0);director.start("intro");
}
function onDirectorChange(){
  if(ui.menuReplay&&!ui.cinematic&&replayReturn){
    const saved=replayReturn;replayReturn=null;ui.menuReplay=false;
    controller.reset(saved.x,saved.z,saved.heading);world.update(saved.x,saved.z);returnToTitle();return;
  }
  show();
}
$("load-begin").onclick=requestNewGame;
$("load-continue").onclick=continueGame;
$("load-chapters").onclick=showChapters;$("chapter-back").onclick=closeChapters;
$("chapter-continue").onclick=continueGame;$("chapter-opening").onclick=replayOpeningFromTitle;
$("new-game-cancel").onclick=()=>$("new-game-confirm").close();
$("new-game-confirm-yes").onclick=confirmNewGame;
$("restore-save").onclick=()=>{restoreId=$("backup-select").value;if(restoreId)$("restore-confirm").showModal()};
$("restore-cancel").onclick=()=>$("restore-confirm").close();
$("restore-yes").onclick=()=>{
  try{restoreArchive(localStorage,restoreId);try{sessionStorage.setItem("windward.menuNotice","Recovery restored. Continue Game to resume.")}catch{}location.reload()}
  catch(err){$("restore-confirm").close();titleMessage("Could not restore: "+err.message);refreshMenu();}
};
$("cinematic-skip").onclick=()=>director.stop();
let missionStage=-1,toastTime=0,missionRefresh=0;
function updateMission(dt,state){
  if(!ui.cinematic && !ui.photo && !queuedScene){
    ui.moving=state.moving;const result=campaign.update(dt,player,boat,ui.campInfo());
    const conversation=pendingNpcQuest;pendingNpcQuest=null;
    const named=splitNpcNote(result?.note);
    const voiced=conversation&&(named&&named.speaker===conversation.speaker?{...conversation,en:named.en}:conversation);
    if(!result&&conversation)npcVoice.speak(conversation);
    if(result){
      missionRefresh=0;journal();
      if(result.complete){
        $("mission-toast").hidden=true;toastTime=0;
        $("mission-log").hidden=true;
        const m=result.mission;const lines=m.id==="storm"?[campaign.state.rescue?"Maya • Dhanraj is safe. He carried the seed grain up the hill.":"Maya • I sent a search party back for Dhanraj.", "Aama • Smoke at the high shelter! That’s his fire. Go at first light, Kiran."]:m.lines;if(m.id==="return"){npcVoice.stop();director.start("homecoming");}
        else {
          const next={title:m.title,subtitle:m.id==="dance"?"UDHAULI   /   HARKA BAJE":"ECHOES OF KIRAT   /   "+(campaign.state.stage)+" OF 12",lines,range:7,duration:m.id==="dance"?17:10,finale:m.id==="dance"};
          // A recorded quest reply plays before the legacy, non-voiced chapter transition.
          // Homecoming already includes its own dialogue, so it has priority above.
          if(voiced){npcVoice.speak(voiced);queuedScene=next;}
          else{npcVoice.stop();director.start(next);}
        }
      }else{
        if(voiced)npcVoice.speak(voiced);
        if(result.note&&(!voiced||!named)){$("mission-toast").textContent=result.note;$("mission-toast").hidden=false;toastTime=7;}
      }
    }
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
  if(missionStage!==stage){
    missionStage=stage;journal();
    $("mission-kicker").firstChild.textContent=stage<4?"I · RETURN TO THE HILLS ":stage<8?"II · SECRETS OF THE FOREST ":stage<12?"III · THE FOREST REMEMBERS ":"ECHOES OF KIRAT ";
  }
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
document.addEventListener("visibilitychange",()=>{if(document.hidden)npcVoice.stop();director.pause(document.hidden);last=performance.now()});
function show() {
  $("hud").hidden = hidden || ui.photo || ui.paused || ui.cinematic || ui.titleOpen || !ready;
  $("photo").hidden = !ui.photo || hidden || ui.titleOpen;
}
function pause(value) {
  ui.paused = value;
  if(value)npcVoice.stop();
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
$("returnTitle").onclick=()=>returnToTitle();
$("replayOpening").onclick=()=>{pause(false);controller.reset();director.start("intro");};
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
  if(ui.awaitingIntro){if(e.code==="Enter"){e.preventDefault();beginOpening()}return;}
  if(ui.titleOpen){if(e.code==="Escape"&&$("load").classList.contains("chapter-mode")){e.preventDefault();closeChapters()}return;}
  if(ui.cinematic){if(e.code==="Enter"||e.code==="Escape"){e.preventDefault();director.stop();}return;}
  if(!ui.paused&&!ui.photo){
    if(!ui.chore&&!queuedScene&&(e.code==="KeyY"||e.code==="KeyX")){
      npcVoice.unlock();
      const o=campaign.objective(player,boat,ui.campInfo());
      const reply=e.code==="KeyY"&&ui.converse?.(campaign.state,o);
      const conv=e.code==="KeyY"?ui.lastConversation:null;
      if(reply&&conv){npcVoice.speak(conv);}
      else if(reply){$("mission-toast").textContent=reply;$("mission-toast").hidden=false;toastTime=5;}
      else{pendingNpcQuest=conv;campaign.act(e.code);}
    }
    if(!$("mission-log").hidden&&["BracketLeft","BracketRight"].includes(e.code)){journalPage+=e.code==="BracketRight"?1:-1;journal()}
  }
  if(e.code==="KeyJ"&&!ui.paused&&!ui.photo){journalPage=0;journal();$("mission-log").hidden=!$("mission-log").hidden;}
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
  if (ui.paused || (ui.titleOpen && ready)) {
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
  currentState=state;
  if(!ui.titleOpen&&!ui.menuReplay&&!reviewMode&&!ui.cinematic&&ready){checkpointTime+=dt;if(checkpointTime>4){checkpointTime=0;savePosition()}}
  npcVoice.update(real,player,!!(ui.cinematic||ui.photo||ui.aim||ui.boat.aboard||ui.paused||ui.titleOpen||ui.awaitingIntro),state.az);
  if(queuedScene&&!npcVoice.active&&!ui.cinematic&&!ui.titleOpen&&!ui.awaitingIntro){const next=queuedScene;queuedScene=null;director.start(next);}
  director.update(director.story?Math.min(.30,real):dt);
  audio.duck?.(!!director.story||npcVoice.active);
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
  if(shrineReview && !ui.cinematic){
    camera.position.set(-0.65,32.9,-30.75);camera.lookAt(-1.4,31.6,-38.1);camera.updateMatrixWorld(true);
  }
  if(bridgeReview && !ui.cinematic && ui.campInfo().bridge){
    const p=hero.root.position;camera.position.set(p.x-2.6,p.y+2.45,p.z+3.5);camera.lookAt(p.x,p.y+1,p.z);camera.updateMatrixWorld(true);
    const reaction=world.crossing.reaction?.();canvas.dataset.bridgePhase=reaction?.phase||"steady";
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
  if(bridgeReview)target=1;
  const story=campaign.state;
  world.storyPack=story.stage===4;ui.patchBoat=story.step==="repair";
  if(!test&&!reviewCharacter){
    if(story.stage===4){hour=17.85;target=.65}
    if(story.stage===5)target=.86;
    if(story.stage===9){target=1;hour=18.5}
    if(story.step==="harka")hour=7;
    if(story.step==="escort"&&hour>=18){controller.reset(-72,-48);ui.restartEscort=true;hour=7;}
    if(story.stage===11){hour=16.4;target=.08}
  }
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
  if(!ui.titleOpen&&!ui.menuReplay)discover(player,dt);
  if (boat.aboard)
    $("prompt").textContent =
      "W / S   Row both     ·     A / D   Steer with oars     ·     E   Leave boat";
  else if (boat.canBoard(player)) $("prompt").textContent = ui.patchBoat?"Y   Patch rowboat":"E   Board rowboat";
  if(!ui.titleOpen&&!ui.menuReplay)survival(ui.photo ? 0 : dt, state, day);
  if(ready&&!reviewMode&&!ui.titleOpen&&!ui.menuReplay)updateMission(dt,state);
  if(!test&&!reviewCharacter)valleyUpdate(ui.photo?0:dt,player,campaign.state,campaign.objective(player,boat,ui.campInfo()),weather,hour);
  if(!ui.cinematic&&!ui.photo&&!ui.boat.aboard){
    const prompt=[ui.bridgeHint,ui.doorHint,ui.farmHint,ui.chore?"":ui.talkPrompt].filter(Boolean).join("   ·   ");
    if(prompt)$("prompt").textContent=prompt;
  }
  flash = nature(player, state, day, weather, dt);
  if (!ready && world.map.size < Math.min(world.wanted.size, 110)) {
    loadProgress(.70+.29*(world.map.size/Math.max(1,Math.min(world.wanted.size,110))),"Generating the valley");
    requestAnimationFrame(frame);
    return;
  }
  if (!test) renderer.shadowMap.needsUpdate = !ready || refreshShadows;
  hero.visual?.face?.update(ui.photo?0:dt,{moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat,health:ui.combat?.health,hit:(ui.combat?.flash||0)/.44,cinematic:ui.cinematic,relief:toastTime>0,speech:ui.cinematicSpeech?.speaker==="Kiran"?ui.cinematicSpeech.amount:0});
  hero.visual?.breathing?.update(ui.photo?0:dt,{moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat,hit:(ui.combat?.flash||0)/.44});
  if(reviewCharacter&&hero.visual?.face){canvas.dataset.expression=hero.visual.face.expression;canvas.dataset.blink=hero.visual.face.blink.toFixed(3);canvas.dataset.breath=hero.visual.breathing.chest.toFixed(3);canvas.dataset.breathRate=hero.visual.breathing.rate.toFixed(3);canvas.dataset.jumpPhase=ui.jumpPhase||"ground";}
  hero.syncVisual?.();
  weatherEffects(player,state,weather,ui.photo?0:dt,boat.aboard);
  render();
  test?.(now);
  if (!ready) {
    ready = true;
    if(!test&&!homecomingReview&&!npcReview)updateMission(0,state);
    if(!reviewMode&&!loadingFailed){
      if(initialCheckpoint&&!openGround(world,initialCheckpoint)){controller.reset();lastCheckpoint=null;world.update(0,0);}
      loadProgress(1,"The valley is ready");returnToTitle();
      try{const notice=sessionStorage.getItem("windward.menuNotice");if(notice){titleMessage(notice);sessionStorage.removeItem("windward.menuNotice")}}catch{}
    }else if(homecomingReview&&!loadingFailed){
      ui.awaitingIntro=true;ui.cinematic=true;
      loadProgress(1,"The valley is ready");$("load-detail").textContent="Begin the dialogue preview.";
      $("main-menu").hidden=false;$("load-begin").querySelector("span").textContent="Begin dialogue preview";
      $("load-begin").querySelector("small").textContent="Nepali dialogue";
      $("load-begin").hidden=false;$("load-continue").hidden=true;$("load-chapters").hidden=true;
      $("load").classList.add("load-ready");$("load-begin").focus();
    }else if(!loadingFailed){loadProgress(1,"The valley is ready");$("load").hidden=true;}
    show();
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
