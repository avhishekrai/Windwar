import {expeditionPack} from "./expeditionPack.js";
import {climbPractice,practiceURL,progressStorage} from "./climbPractice.js";
import {station as guideStation} from "./guideRoute.js";
import {key as campaignKey} from "./kirat.js";
import {chapterScene} from "./chapterScene.js";
import {shelteredByRoof} from "./roofWeather.js";
import {mountainWeather} from "./mountainSafety.js";
import {snowIntensity} from "./alpineSnow.js";
import {snowCoat} from "./snowCoat.js";
import {foothills} from "./foothills.js";
import {everest} from "./everest.js";
import {baseZ,topZ,summitAltitude,sectionAt} from "./summitRoute.js";
import {summitObjective,onSummitApproach,atClimbingLine} from "./summitGuide.js";
import {createCharacterCondition} from "./characterCondition.js";
import {gokyoSpawn,inTrekRegion,trekAltitude} from "./gokyoRoute.js";
import {trekObjective} from "./gokyoTrek.js";
import {trekkingCairns} from './trekCairns.js';
import {gokyoVillage} from "./gokyoVillage.js";
import { tradePanel } from "./tradePanel.js";
import {sleepClock} from "./night.js";
import {loadFarm} from "./farmRig.js";
import {farm} from "./farm.js";
import { loadBear } from "./bear.js";
import {exportProgress,importProgress} from "./saveTransfer.js";
import {hasProgress,newGame,archives,restoreArchive,chapterRows,checkpointKey,readCheckpoint,openGround,makeCheckpoint,recoverCheckpoint} from "./mainMenu.js";
import {readBoatSave,writeBoatSave} from "./boatSave.js";
import { realisticTree, loadRealisticTrees } from "./realisticTrees.js";
import { resolutionController,resolutionLimits,renderGovernor,nativeRatio } from "./performance.js";
import {stablePointLights} from "./lightBudget.js";
import { expedition, missions } from "./kirat.js";
import {alpineSteps,trailSteps,guideUnlocked,ropeUnlocked,trekUnlocked,alpineEvent,storyTrekObjective,createSummitClue,villageDeparture,atStation,atStorySummit} from "./everestStory.js";
import {valley} from "./valley.js";
import { createDirector } from "./cinematics.js";
import { createStorySound } from "./storySound.js";
import {createNpcVoice, makeNpcOverlay, splitNpcNote} from "./npcVoice.js";
import "./npcVoice.css";
import {createVillageChatter,makeChatterOverlay} from "./villageChatter.js";
import { loadWolf } from "./wolf.js";
import { loadDeer } from "./deer.js";
import { loadBoar } from "./boar.js";
import { camp } from "./camp.js";
import { fauna } from "./fauna.js";
import { rowboat } from "./rowboat.js";
import { shoals } from "./fish.js";
import { texturesReady,tuneSurfaceTextures,mountainAtlas,pine,rock } from "./textures.js";
import { waterLevel } from "./land.js";
import { pipeline } from "./post.js";
import { life } from "./life.js";
import {woodlandReaction} from "./woodlandReaction.js";
import {lakeExit} from "./lakeExit.js";
import {hairMotion} from "./hairMotion.js";
import {garment} from "./garment.js";
import { precipitation } from "./weatherEffects.js";
import {createEnvironmentParticles} from "./environmentParticles.js";
import { places, sites } from "./places.js";
import {createTrailMap} from "./trailMap.js";
import {navigationInfo} from "./navigation.js";
import {createMissionNavigator} from "./missionNavigation.js";
import { soundscape } from "./audio.js";
import {footstepSurface} from "./footstepAudio.js";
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
const progress=progressStorage();
const savedBoat=climbPractice||reviewMode?null:readBoatSave(progress);let boatRestored=false,lastBoatSaved=null;
const initialCheckpoint=climbPractice?{x:0,z:baseZ,heading:0}:reviewMode?null:readCheckpoint(localStorage);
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
renderer.shadowMap.type = q>=2 ? T.BasicShadowMap : T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
tuneSurfaceTextures(renderer,q);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(56, innerWidth / innerHeight, 0.12, 4200);
scene.matrixAutoUpdate=false;scene.updateMatrix();
scene.add(camera);
const localLights=stablePointLights(scene,q>=2?4:3);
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
const atmosphereState = { weather: 0, under: false, renderScale:postEnabled?scale/outputScale():1, load:0,volume:sky.volumeState };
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
const alpinePack=expeditionPack(hero);
const ui = { paused:false,photo:false,sensitivity:1,titleOpen:!reviewMode,cinematic:!reviewMode||homecomingReview,menuReplay:false };
const boat = rowboat(world, hero),
  wildlife = shoals(world, q);
ui.boat = boat;
const controller = controls(hero, camera, world, canvas, ui);
const emerge=lakeExit(hero),listenToForest=woodlandReaction(hero,world,camera);
const playerHair=hairMotion(hero.root,hero.visual.lookup.Head,hero.visual.mesh,{player:true});
const outfit=garment(hero.visual.mesh,hero.root);
const weatherEffects=precipitation(world,hero,q);
const environmentParticles=createEnvironmentParticles(world,hero,q);
const preference=(key,fallback,min,max)=>{try{const raw=localStorage.getItem("windward.pref."+key);const n=raw===null?fallback:Number(raw);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback}catch{return fallback}};
const savePreference=(key,value)=>{try{localStorage.setItem("windward.pref."+key,String(value))}catch{}};
$("sound").value=preference("sound",.42,0,1);$("sound").addEventListener("input",e=>savePreference("sound",e.target.value));
$("mouse").value=preference("mouse",1,.2,3);ui.sensitivity=Number($("mouse").value);
$("weather").selectedIndex=Math.round(preference("weather",0,0,$("weather").options.length-1));$("weather").onchange=e=>savePreference("weather",e.target.selectedIndex);
const audio = soundscape($("sound")),
  nature = life(world, audio),
  discover = places(world, ui, () => {
    ui.photo = !ui.photo;
    show();
  });
world.playerFootfall=event=>{
 const heading=Math.cos(hero.root.rotation.y-camera.rotation.y);
 audio.footstep(footstepSurface(world,event,world.footstepWeather||0),{...event,heading});
};
world.wildlifeSound=audio.animal;
world.realisticTree=realisticTree;world.workImpact=audio.impact;
world.workSurfaces={pine,rock};
const survival = camp(
  world,
  camera,
  hero,
  ui,
  controller,
  fauna(world, bearBank, wolfBank, deerBank, boarBank),
  canvas,
);
if(climbPractice){
 const summit=missions.find(m=>m.id==="everestClue");
 progress.setItem(campaignKey,JSON.stringify({i:summit.start+1,respect:0,rescue:null,introSeen:true}));
}
ui.missionSurface=(x,z)=>Math.max(world.sample(x,z).h,waterLevel(x,z));
const campaign = expedition(progress,ui);
world.farm=farm(world,stock);
const flocks=foothills(world,stock);
const coat=snowCoat(scene,hero.root,["l","r"].map(side=>["upperarm","lowerarm","hand"].map(n=>hero.boneByName[n+"_"+side])),1,hero.visual.mesh,[hero.visual.lookup.LeftArm,hero.visual.lookup.RightArm]);
ui.npcStorage=reviewMode?null:progress;
import {recoveryScene} from "./flood.js";
const valleyUpdate=valley(world,ui,audio,hero);
const shrineDiagnostics=["Dipa","Kaji"].map(name=>({name,actor:ui.cinematicActor?.(name)}));
const recoverBag=recoveryScene(world,hero,ui,camera,world.satchel);
ui.cancelSatchel=recoverBag.cancel;
import {expeditionGuide,campSpawn} from "./nims.js";
const legend=expeditionGuide(world),guideActor=scene.getObjectByName("Nims Dai");
const updateSummitCase=createSummitClue(world);
const storyComplete=()=>campaign.state.stage>=missions.length;
const guideClose=()=>!!legend.position&&Math.hypot(player.x-legend.position.x,player.z-legend.position.z)<12;
const advanceMountain=(options={})=>{const step=campaign.state.step;if(!alpineEvent(step,player,{grounded:!!currentState?.grounded,climbing:!!ui.chore?.climb,guideNear:guideClose(),...options}))return false;const result=campaign.advanceAlpine(step);if(result){missionRefresh=0;journal();savePosition(true);}return !!result;};
const gokyoUpdate=gokyoVillage(world,q);
const cairnsUpdate=trekkingCairns(world);
let trekScenic=false,trekSummit=false,panoramaMode=0;
const characterCondition=createCharacterCondition();
let trekLoading=false,trekLoadTime=0;
const summitSelected=()=>ropeUnlocked(campaign.state)&&(trekSummit||ui.chore?.climb||(!trekScenic&&(atClimbingLine(player)||onSummitApproach(player))));
const currentObjective=()=>inTrekRegion(player.x,player.z)?(storyTrekObjective(campaign.state,player,!!ui.chore?.climb,ascent.reachable(),legend.position)||(summitSelected()?summitObjective(player,!!ui.chore?.climb,ascent.reachable()):trekObjective(player,trekScenic))):campaign.objective(player,boat,ui.campInfo());
const ascent=everest(world,hero,ui,controller,$("alpine"));
let mountainAfterIntro=false,khumbuArrival=false;
function goToMountain(start=gokyoSpawn){
  legend.reset();
  $('trek-loading').firstElementChild.textContent=start===campSpawn?'EVEREST BASE CAMP · 5,364 m':'GOKYO · SOLUKHUMBU';
  controller.keys.clear();controller.reset(start.x,start.z,start.heading);hero.root.rotation.y=start.heading+Math.PI;
  trekScenic=false;trekSummit=start===campSpawn;panoramaMode=0;hour=6.8;missionStage=-1;missionRefresh=0;last=performance.now();
  trekLoading=true;trekLoadTime=performance.now();ui.cinematic=true;$("trek-loading").hidden=false;show();
}
$("climb-start").onclick=()=>{if(ready&&ui.titleOpen)location.assign(practiceURL(true));};
for(const [id,start] of [["everest-start",gokyoSpawn],["nims-start",campSpawn]])$(id).onclick=()=>{
  if(!ready||!ui.titleOpen||loadingFailed||ui.chore)return;
  if(!storyComplete()){titleMessage("Everest is unlocked through the story. Continue your current chapter.");return;}
  leaveTitle();goToMountain(start);
};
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
 const knownPeople=ui.npcLife?.().filter(n=>n.visits>0)??[];if(knownPeople.length)pages.push("People of the valley\n\n"+knownPeople.map(n=>n.name+" — "+n.role+"\nMet "+n.visits+" time"+(n.visits===1?"":"s")).join("\n\n"));
 if(s.rescue!==null)pages.push(s.rescue?"Dhanraj helped carry the seed grain home.":"Maya sent a search party for Dhanraj.");
 journalPage=(journalPage+pages.length)%pages.length;
 const header=document.createElement("b");header.textContent="ANCESTOR’S JOURNAL   ·   Respect "+s.respect;
 log.replaceChildren(header,"\nपुर्खाको बाटो  ·  "+(journalPage+1)+" / "+pages.length+"   [  ]  turn pages\n\n"+pages[journalPage]);
}

const storySound=createStorySound($("sound"));
const npcVoice=createNpcVoice({slider:$("sound"),ui,overlay:makeNpcOverlay($("hud")),canvas});
const villageChatter=createVillageChatter({slider:$("sound"),ui,overlay:makeChatterOverlay($("hud")),canvas});
ui.stopVillageChatter=()=>villageChatter.stop();
let pendingNpcQuest=null,queuedScene=null;
ui.stopNpcVoice=()=>{villageChatter.stop();npcVoice.stop();pendingNpcQuest=null;queuedScene=null;};
// Warm the sprite from the first trusted user gesture (title or gameplay).
addEventListener("pointerdown",()=>{npcVoice.unlock();villageChatter.unlock();},{once:true});
addEventListener("keydown",()=>{npcVoice.unlock();villageChatter.unlock();},{once:true});
const director = createDirector(world,camera,hero,ui,controller,{panel:$("cinematic"),title:$("cinematic-title"),subtitle:$("cinematic-subtitle"),line:$("cinematic-line"),nepali:$("cinematic-nepali"),speaker:$("cinematic-speaker"),fade:$("cinematic-fade")},onDirectorChange,storySound);
let currentState=null,checkpointTime=0,lastCheckpoint=initialCheckpoint,replayReturn=null,restoreId=null,replacePending=false;
let mapOpen=false;
const exchange=tradePanel(()=>{
  ui.paused=false;last=performance.now();controller.keys.clear();audio.pause(document.hidden);show();
  if(!document.hidden)canvas.requestPointerLock?.()?.catch?.(()=>{});
});
function canTrade(){
 return !inTrekRegion(player.x,player.z) && ui.trader && ready && !mapOpen && !ui.paused && !ui.titleOpen && !ui.cinematic && !ui.photo && !ui.aim && !ui.chore && !ui.recovery && !ui.combat?.threat && !ui.boat.aboard && !queuedScene;
}
function openTrade(){
 const trader=ui.trader;
 ui.paused=true;controller.keys.clear();villageChatter.stop();npcVoice.stop();ui.lowerBow?.();audio.pause(true);document.exitPointerLock?.();show();
 ui.meet(trader.name);exchange.show(ui.market(trader));
}
function savePosition(force=false){
  if(climbPractice||world.haul||world.slide||replacePending||reviewMode||ui.menuReplay||!campaign.state.introSeen||!currentState)return;
  ui.saveNpcBrains?.();ui.saveVillageWork?.();
  campaign.save();
  const bs=boat.snapshot(),bsKey=JSON.stringify(bs);if(bsKey!==lastBoatSaved||force){if(writeBoatSave(progress,bs))lastBoatSaved=bsKey;}
  const c=makeCheckpoint(world,player,currentState,boat,ui);
  if(c){
    if(legend.progress!=null)c.guide=legend.progress;
    if(force||!lastCheckpoint||Math.hypot(c.x-lastCheckpoint.x,c.z-lastCheckpoint.z)>1.2||Math.abs(c.heading-lastCheckpoint.heading)>.35){
      try{localStorage.setItem(checkpointKey,JSON.stringify(c));lastCheckpoint=c}catch{}
    }
  }
}
addEventListener("pagehide",()=>savePosition(true));
function titleMessage(text){$("main-message").textContent=text}
function refreshMenu(){
  const saved=hasProgress(localStorage),stage=campaign.state.stage;
  for(const id of ["nims-start","everest-start"]){const b=$(id);b.disabled=!storyComplete();b.querySelector("small").textContent=storyComplete()?(id==="nims-start"?"Revisit Base Camp and Nims Dai":"Explore the Gokyo trekking route"):"Locked • complete the story expedition";}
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
function returnToTitle(skipSave=false){
  mountainAfterIntro=false;panoramaMode=0;
  if(!skipSave&&!ui.cinematic&&!ui.titleOpen)savePosition(true);
  legend.silence();ascent.detach();ui.cancelVillageWork?.(false);director.stop();ui.stopNpcVoice?.();controller.keys.clear();ui.lowerBow?.();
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
  mountainAfterIntro=false;controller.reset();world.update(0,0);leaveTitle();campaign.markIntro();director.start("intro");show();
}
function continueGame(){
  if(!ui.titleOpen||loadingFailed)return;
  if(!hasProgress(localStorage)||!campaign.state.introSeen&&campaign.state.stage===0){beginOpening();return}
  leaveTitle();
  if(boatRestored&&savedBoat?.aboard){controller.resumeBoat();world.update(savedBoat.x,savedBoat.z);}boatRestored=false;
  if(Number.isFinite(lastCheckpoint?.guide)&&guideUnlocked(campaign.state)){
    legend.resume(lastCheckpoint.guide);trekSummit=true;trekScenic=false;
  }
  if(lastCheckpoint?.line&&!ui.chore&&ropeUnlocked(campaign.state))ascent.toggle();
}
function requestNewGame(){
  if(homecomingReview){beginOpening();return}
  if(!ui.titleOpen||loadingFailed)return;
  if(hasProgress(localStorage))$("new-game-confirm").showModal();else beginOpening();
}
function confirmNewGame(){
  try{
    const recovery=newGame(localStorage);replacePending=true;try{sessionStorage.setItem("windward.menuNotice",recovery?"Your previous journey was backed up. Select New Game to begin.":"Select New Game to begin.")}catch{}
    location.reload();
  }catch(err){$("new-game-confirm").close();titleMessage("New Game was not completed: "+err.message);refreshMenu();}
}
function showChapters(){
  if(!ui.titleOpen)return;
  const stage=campaign.state.stage,rows=chapterRows(missions,stage);
  $("chapter-summary").textContent=stage>=missions.length?"All "+missions.length+" chapters completed. Free exploration is available.":stage+" of "+missions.length+" completed · Chapter "+(stage+1)+" is your current story";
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
  startReplay(true);
}
function replayAnchor(){
  if(!currentState?.grounded||currentState.swim||boat.aboard||ui.chore||ui.recovery)return null;
  const heading=Math.atan2(Math.sin(currentState.moveAz??0),Math.cos(currentState.moveAz??0));
  const c={version:1,x:player.x,y:player.y,z:player.z,heading};
  return openGround(world,c)?c:null;
}
function startReplay(fromTitle){
  const point=replayAnchor();
  if(!point){const msg="Replay is available on stable, open ground. Return to the trail first.";if(fromTitle)titleMessage(msg);else $("saveStatus").textContent=msg;return false;}
  replayReturn={...point,fromTitle,hour};
  ui.menuReplay=true;ui.stopNpcVoice?.();
  if(fromTitle)leaveTitle();else pause(false);
  controller.reset();world.update(0,0);director.start("intro");return true;
}
function onDirectorChange(){
  if(mountainAfterIntro&&!ui.cinematic&&!ui.menuReplay){
    mountainAfterIntro=false;khumbuArrival=true;goToMountain(gokyoSpawn);return;
  }
  if(ui.menuReplay&&!ui.cinematic&&replayReturn){
    const saved=replayReturn;replayReturn=null;ui.menuReplay=false;hour=saved.hour;
    controller.reset(saved.x,saved.z,saved.heading);world.update(saved.x,saved.z);
    last=performance.now();if(saved.fromTitle)returnToTitle(true);else show();return;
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
  try{restoreArchive(localStorage,restoreId);replacePending=true;try{sessionStorage.setItem("windward.menuNotice","Recovery restored. Continue Game to resume.")}catch{}location.reload()}
  catch(err){$("restore-confirm").close();titleMessage("Could not restore: "+err.message);refreshMenu();}
};
$("cinematic-skip").onclick=()=>director.stop();
let missionStage=-1,toastTime=0,missionRefresh=0;
ui.startFood=phase=>{
  if(ui.chore||ui.aim||ui.combat?.threat||queuedScene)return false;
  npcVoice.stop();pendingNpcQuest=null;
  const started=director.start(["porridge","sanu","rupa"][phase]);
  if(started&&phase)ui.meet?.(phase===1?"Sanu":"Rupa");
  return started;
};
ui.cookForFamilies=()=>{
  if(campaign.state.step!=="meal"||campaign.state.foodPhase)return false;
  campaign.act("KeyK");return true;
};
ui.startHearth=()=>{npcVoice.stop();director.start("hearth")};
const kiratNavigator=createMissionNavigator(world);let kiratRoute=null,arrowTurn=0;
function setMissionArrow(nav){arrowTurn+=Math.atan2(Math.sin(nav.turn-arrowTurn),Math.cos(nav.turn-arrowTurn));$("mission-arrow").style.setProperty("--mission-turn",arrowTurn+"rad");}
function updateMission(dt,state){
  if(inTrekRegion(player.x,player.z)){
    kiratNavigator.clear();kiratRoute=null;
    if(!ui.cinematic&&!ui.photo&&!trekLoading&&!world.haul&&!world.slide)advanceMountain();
    missionRefresh-=dt;if(missionStage===-2&&missionRefresh>0)return;missionRefresh=.10;missionStage=-2;
    const objective=currentObjective();
    $("mission-kicker").firstChild.textContent=storyComplete()?"HIMALAYAN TREK ":"STORY • CHAPTER "+(campaign.state.stage+1)+" ";$("mission-toast").hidden=true;
    $("mission-title").textContent=objective.title;$("mission-desc").textContent=objective.desc;$("mission-detail").textContent=objective.detail;
    $("mission-count").textContent=objective.complete?"ARRIVED":objective.stage+" / "+objective.count;
    $("mission-bar").style.width=Math.round(objective.progress*100)+"%";
    const nav=navigationInfo(player,objective.target,state.az);$("mission-nav").hidden=!nav;
    if(nav){$("mission-arrow").style.opacity="1";setMissionArrow(nav);$("mission-destination").textContent=objective.destination+(objective.interaction?"":" • next bend");$("mission-distance").textContent=nav.distanceText;$("mission-heading").textContent=nav.relative+(nav.cardinal?" · "+nav.cardinal+" "+nav.heading:"");$("mission-nav").setAttribute("aria-label","Locate "+objective.destination+" next trail bend, "+nav.distanceText+". Press I to open route map.");}
    return;
  }
  if(!ui.cinematic && !ui.photo && !queuedScene){
    ui.moving=state.moving;const result=campaign.update(dt,player,boat,ui.campInfo());
    const conversation=pendingNpcQuest;pendingNpcQuest=null;
    const named=splitNpcNote(result?.note);
    const voiced=conversation&&(named&&named.speaker===conversation.speaker?{...conversation,en:named.en}:conversation);
    if(!result&&conversation)npcVoice.speak(conversation);
    if(result){
      missionRefresh=0;journal();savePosition(true);
      if(result.complete){
        $("mission-toast").hidden=true;toastTime=0;
        $("mission-log").hidden=true;
        const m=result.mission;if(m.id==="return"){npcVoice.stop();director.start("homecoming");}
        else if(m.id==="food"){savePosition(true);}
        else if(m.id==="hearth"){ui.hearthSeen=false;}
        else {
          if(m.id==="expedition")mountainAfterIntro=true;
          // Let the quest conversation finish before starting the recorded chapter.
          const next=chapterScene(m,campaign.state.stage,missions.length,campaign.state.rescue);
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
  kiratRoute=kiratNavigator.update(player,objective,{step:campaign.state.step,swim:state.swim,aboard:boat.aboard});
  const nav=navigationInfo(player,kiratRoute.target,state.az);
  $("mission-nav").hidden=!nav;
  if(nav){
    const destination=objective.destination||objective.title, routed=kiratRoute.status==="route";
    const unavailable=kiratRoute.status==="pending"||kiratRoute.status==="blocked";
    setMissionArrow(nav);$("mission-arrow").style.opacity=unavailable?".35":"1";
    $("mission-destination").textContent=destination+(routed?" • next bend":"");
    $("mission-distance").textContent=nav.distanceText;
    $("mission-heading").textContent=unavailable?(kiratRoute.status==="pending"?"Finding a safe route…":"Route blocked • I Map"):objective.interaction?"In reach / "+objective.interaction.split(" ")[0]:nav.relative+(nav.cardinal?" · "+nav.cardinal+" "+nav.heading:"");
    $("mission-nav").setAttribute("aria-label","Locate "+destination+", "+nav.distanceText+", "+$("mission-heading").textContent+". Press I to open route map.");
  }
  canvas.dataset.missionRoute=JSON.stringify(kiratRoute);
  if(missionStage!==stage){
    missionStage=stage;journal();
    $("mission-kicker").firstChild.textContent=stage<4?"I · RETURN TO THE HILLS ":stage<8?"II · SECRETS OF THE FOREST ":stage<12?"III · THE FOREST REMEMBERS ":stage<missions.length?"IV — THE HIMALAYAN EXPEDITION ":"ECHOES OF KIRAT ";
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
let restedStage=-1;
let hour = climbPractice?7.25:16.85,
  hidden = false,
  frames = 0,
  fps = 0,
  elapsed = 0, lateFrames=0,
  last = performance.now(),
  ready = false,
  hudRefresh = 0, lastCompassAz = Infinity;
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){legend.silence();npcVoice.stop();controller.keys.clear();}
  if(document.hidden)villageChatter.stop();director.pause(document.hidden);audio.pause(document.hidden||ui.paused||ui.titleOpen);last=performance.now();
});
function show() {
  $("hud").hidden = hidden || ui.photo || ui.paused || ui.cinematic || ui.titleOpen || !ready;
  $("photo").hidden = !ui.photo || hidden || ui.titleOpen;
}
function pause(value) {
  if(mapOpen||exchange.open)return;
  if(value===ui.paused)return;
  ui.paused = value;
  if(value){legend.silence();villageChatter.stop();npcVoice.stop();}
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
const trailMap=createTrailMap({atlas:mountainAtlas,panel:$("trail-map"),canvas:$("map-canvas"),summary:$("map-summary"),objective:$("map-objective"),scale:$("map-scale"),sites,read:()=>({player,heading:currentState?.moveAz??0,objective:currentObjective(),route:kiratRoute?.path,trek:inTrekRegion(player.x,player.z),site:ui.campInfo().site,boat:boat.root.position,visited:ui.discoveredSites?.()||[]})});
function openTrailMap(mode="player"){
 if(!ready||mapOpen||ui.cinematic||ui.photo||ui.titleOpen||ui.paused)return;
 mapOpen=true;legend.silence();ui.paused=true;controller.keys.clear();villageChatter.stop();npcVoice.stop();ui.lowerBow?.();audio.pause(true);document.exitPointerLock?.();
 show();$("trail-map").showModal();trailMap.open(mode==="objective"?"objective":"player");$("map-close").focus();
}
function closeTrailMap(){
 if(!mapOpen)return;
 mapOpen=false;trailMap.close();$("trail-map").close();ui.paused=false;
 last=performance.now();controller.keys.clear();audio.pause(document.hidden);show();
}
$("map-open").onclick=()=>openTrailMap("player");
$("mission-nav").onclick=()=>openTrailMap("objective");
const alignJournal=()=>{const rect=$("mission-card").getBoundingClientRect();if(rect.height)$("mission-log").style.top=(Math.round(rect.bottom)+10)+"px"};
new ResizeObserver(alignJournal).observe($("mission-card"));
$("map-close").onclick=closeTrailMap;
$("trail-map").oncancel=e=>{e.preventDefault();closeTrailMap()};
$("map-region").onclick=()=>trailMap.center("trek");
$("map-gokyo").onclick=()=>trailMap.alpine(0);
$("map-everest").onclick=()=>trailMap.alpine(1);
$("map-player").onclick=()=>trailMap.center("player");$("map-goal").onclick=()=>trailMap.center("objective");
$("map-in").onclick=()=>trailMap.zoom(-1);$("map-out").onclick=()=>trailMap.zoom(1);
$("menu").onclick = () => pause(true);
$("pause").oncancel = (e) => {
  e.preventDefault();
  pause(false);
};
$("resume").onclick = () => pause(false);
$("returnTitle").onclick=()=>climbPractice?location.assign(practiceURL(false)):returnToTitle();
if(climbPractice){
 $("returnTitle").textContent="Back to story menu";
 for(const id of ["exportSave","saveFile","importSave"])if($(id))$(id).disabled=true;
}
$("replayOpening").onclick=()=>startReplay(false);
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
$("exportSave").onclick=()=>{try{savePosition(true);const url=URL.createObjectURL(new Blob([exportProgress(localStorage)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="Windward-save.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$("saveStatus").textContent="Save exported to Downloads.";}catch(e){$("saveStatus").textContent="Could not export: "+e.message;}};
$("importSave").onclick=()=>$("saveFile").click();
$("saveFile").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>5e6)throw Error("Save file is too large");if(!confirm("Replace this browser profile’s Windward progress with the selected save? Your current journey will be backed up first."))return;savePosition(true);importProgress(localStorage,await file.text());replacePending=true;location.reload();}catch(err){$("saveStatus").textContent="Could not import: "+err.message;}finally{e.target.value="";}};
$("quality").selectedIndex = q;
$("renderResolution").value=resolutionMode;
$("renderResolution").onchange=e=>{localStorage.renderResolution=e.target.value;location.reload();};
$("quality").onchange = (e) => {
  localStorage.quality = e.target.selectedIndex;
  location.reload();
};
$("hour").oninput = (e) => (hour = +e.target.value);
$("mouse").oninput = e=>{ui.sensitivity=+e.target.value;savePreference("mouse",ui.sensitivity)};
$("full").onclick = async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$("saveStatus").textContent="Fullscreen is unavailable in this browser window."}};
$("snap").onclick = () => {
  ui.photo = true;
  pause(false);
};
canvas.onclick = () => {
  if (!ui.paused && !ui.aim && !ui.cinematic) {try{const pending=canvas.requestPointerLock?.();pending?.catch?.(()=>{})}catch{}}
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !ui.paused && !ui.cinematic && !ui.titleOpen && !mapOpen) pause(true);
};
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if(ready&&!ui.titleOpen&&!ui.paused&&!ui.photo&&!ui.cinematic){
    if(e.code==="Digit8"){e.preventDefault();if(!ropeUnlocked(campaign.state)&&!ui.chore?.climb)return;if(ui.chore?.climb||ascent.reachable()){ascent.toggle();trekSummit=true;trekScenic=false;}else if(inTrekRegion(player.x,player.z)&&!ui.chore){trekSummit=true;trekScenic=false;missionRefresh=0;}return}
    if(e.code==="Digit6"&&inTrekRegion(player.x,player.z)&&(!ui.chore||ui.chore.climb&&ui.chore.walking&&atStorySummit(player))&&!world.slide&&!world.haul){e.preventDefault();panoramaMode=(panoramaMode+1)%3;controller.keys.clear();return}
    if(e.code==="Digit7"&&storyComplete()&&inTrekRegion(player.x,player.z)&&!ui.chore){e.preventDefault();if(trekSummit){trekSummit=false;trekScenic=true;}else trekScenic=!trekScenic;missionRefresh=0;return}
    if(e.code==="Digit9"&&inTrekRegion(player.x,player.z)&&campaign.state.step==="returnClue"&&ui.chore?.climb&&atStation(player)){ascent.toggle();}
    if(e.code==="Digit9"&&inTrekRegion(player.x,player.z)&&!ui.chore&&!ui.boat.aboard){e.preventDefault();if(["summitClue","summitDescent"].includes(campaign.state.step))return;controller.keys.clear();legend.reset();trekLoading=true;trekLoadTime=performance.now();ui.cinematic=true;khumbuArrival=false;$("trek-loading").firstElementChild.textContent="RETURNING TO KIRAT";$("trek-loading").hidden=false;show();controller.reset();trekSummit=false;trekScenic=false;hour=16.85;missionStage=-1;missionRefresh=0;return}
  }
  if(exchange.open){if(e.code==="Escape"){e.preventDefault();exchange.close()}return}
  if(e.code==="Tab" && canTrade()){e.preventDefault();if(!e.repeat)openTrade();return}
  if(mapOpen){if(e.code==="KeyO"||e.code==="KeyI"||e.code==="Escape"){e.preventDefault();closeTrailMap()}return;}
  if((e.code==="KeyO"||e.code==="KeyI")&&!ui.paused&&!ui.cinematic&&!ui.titleOpen&&!ui.photo){e.preventDefault();openTrailMap(e.code==="KeyI"?"objective":"player");return;}
  if(ui.awaitingIntro){if(e.code==="Enter"){e.preventDefault();beginOpening()}return;}
  if(ui.titleOpen){if(e.code==="Escape"&&$("load").classList.contains("chapter-mode")){e.preventDefault();closeChapters()}return;}
  if(trekLoading)return;
  if(ui.cinematic){if(e.code==="Enter"||e.code==="Escape"){e.preventDefault();director.stop();}return;}
  if(!ui.paused&&!ui.photo){
    if(e.code==='KeyY'&&!queuedScene&&campaign.state.step==='summitClue'&&(!ui.chore||ui.chore.climb)){if(advanceMountain({interact:true})){e.preventDefault();return;}}
    if(e.code==='KeyY'&&!ui.chore&&!queuedScene&&guideUnlocked(campaign.state)&&legend.talk()){ui.guideFocusUntil=performance.now()+6500;advanceMountain({interact:true,talked:true,guideNear:true});trekSummit=true;trekScenic=false;missionRefresh=0;savePosition(true);e.preventDefault();return;}
    if(e.code==='KeyY'&&!ui.chore&&!queuedScene&&!inTrekRegion(player.x,player.z)){const step=campaign.state.step;const near=Math.hypot(player.x-villageDeparture[0],player.z-villageDeparture[1])<4;
      if(alpineSteps.includes(step)&&near){e.preventDefault();goToMountain(trailSteps.includes(step)?gokyoSpawn:campSpawn);return;}
      if(['fire','meal','expeditionLetter','expeditionDepart','returnClue'].includes(step)&&campaign.objective(player,boat,ui.campInfo()).interaction){campaign.act(e.code);e.preventDefault();return;}
    }
    if(!inTrekRegion(player.x,player.z)&&!ui.chore&&!queuedScene&&(e.code==="KeyY"||e.code==="KeyX")){
      npcVoice.unlock();
      const o=campaign.objective(player,boat,ui.campInfo());
      if(campaign.state.step==="bag"&&e.code==="KeyY"&&o.interaction){
        if(o.interaction&&!currentState?.swim){ui.satchelHint="";recoverBag.begin();}
        return;
      }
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
    localLights.sync(camera);render();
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
  if (document.hidden || ui.paused || (ui.titleOpen && ready)) {
    frames=elapsed=lateFrames=0;
    requestAnimationFrame(frame);
    return;
  }
  if (resizePending) {
    if(!postEnabled)resize();
    resizePending = false;
  }
  if (!ui.photo) {
    clock.value += dt;
    hour = sleepClock(hour,ui.chore,dt);
    if(ui.chore?.kind==="bed" && ui.chore.untilDawn!=null)restedStage=campaign.state.stage;
  }
  world.renderBudget=ui.photo?0:governor.level;world.update(player.x, player.z);
  canvas.dataset.terrainRadius=String(world.radius??0);canvas.dataset.terrainEvictions=String(world.evictionQueue?.size??0);
  // Keep collision steps short but recover lost travel time on slow frames.
  coat.undo();
  ui.dialogueTarget=npcVoice.active?ui.cinematicActor?.(npcVoice.speaker)?.position : (legend.speaking||(ui.guideFocusUntil||0)>performance.now())?legend.position:null;
  const travel = Math.min(real, .12);
  const steps = travel > .06 ? 2 : 1;
  let state;
  for(let step=0;step<steps;step++) state=controller.update(travel/steps);
  currentState=state;
  ui.everestUnlocked=ropeUnlocked(campaign.state);
  world.alpineTrek=inTrekRegion(player.x,player.z);ui.alpineGear=world.alpineTrek;alpinePack.visible=world.alpineTrek;
  if(!world.alpineTrek||state.moving||ui.cinematic||(ui.chore&&!(ui.chore.climb&&ui.chore.walking&&atStorySummit(player)))||world.slide||world.haul||ui.aim||["KeyW","KeyS","KeyA","KeyD"].some(k=>controller.keys.has(k)))panoramaMode=0;
  if(trekLoading){const nearby=[...world.map.entries()].filter(([id,c])=>{const [x,z]=id.split(",").map(Number);return c.group.visible&&Math.abs(x-Math.floor(player.x/160))<=1&&Math.abs(z-Math.floor(player.z/160))<=1;});if((nearby.length>=8&&performance.now()-trekLoadTime>600)||performance.now()-trekLoadTime>18000){trekLoading=false;ui.cinematic=false;$("trek-loading").hidden=true;savePosition(true);show();if(khumbuArrival){khumbuArrival=false;director.start(chapterScene(missions.find(m=>m.id==="khumbu"),14,missions.length));}}}
  if(!ui.titleOpen&&!ui.menuReplay&&!reviewMode&&!ui.cinematic&&ready){checkpointTime+=dt;if(checkpointTime>4){checkpointTime=0;savePosition()}}
  npcVoice.update(real,player,!!(ui.cinematic||ui.photo||ui.aim||ui.boat.aboard||ui.paused||ui.titleOpen||ui.awaitingIntro),state.az);
  if(queuedScene&&!npcVoice.active&&!ui.cinematic&&!ui.titleOpen&&!ui.awaitingIntro){const next=queuedScene;queuedScene=null;director.start(next);}
  director.update(director.story?Math.min(.30,real):dt);
  const chatterBlocked=!ready||ui.cinematic||ui.photo||ui.aim||ui.boat.aboard||ui.paused||ui.titleOpen||ui.awaitingIntro||!!ui.chore||!!ui.combat?.threat||!!queuedScene||!!director.story||npcVoice.active||legend.speaking||document.hidden||atmosphereState.weather>.72||inTrekRegion(player.x,player.z)||shelteredByRoof(world,player.x,player.y,player.z);
  villageChatter.update(real,player,campaign.state,hour,chatterBlocked,state.az);
  audio.duck?.(!!director.story||npcVoice.active||legend.speaking);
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
  if(world.alpineTrek&&panoramaMode&&!ui.titleOpen&&!ui.cinematic){
    if(atStorySummit(player)){const a=panoramaMode===1?-.9:2.15,dx=Math.sin(a),dz=Math.cos(a);camera.position.set(player.x-dx*12,player.y+12,player.z-dz*12);camera.lookAt(player.x+dx*350,player.y-190,player.z+dz*350);camera.updateMatrixWorld(true);}else{
    const mountain=panoramaMode===1,tx=mountain?50:655,tz=mountain?-1325:-155;
    // Optional aerial panorama reveals the whole massif rather than the nearby moraine.
    const vx=tx-player.x,vz=tz-player.z,look=Math.hypot(vx,vz)||1;
    const cx=player.x-vx/look*(mountain?220:100),cz=player.z-vz/look*(mountain?220:100);
    camera.position.set(cx,Math.max(mountain?730:420,player.y+235,world.heightAt(cx,cz)+65),cz);
    camera.lookAt(tx,mountain?world.heightAt(tx,tz)*.70:60,tz);camera.updateMatrixWorld(true);}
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
  if(world.alpineTrek&&$("weather").selectedIndex===0)target=.16+.78*Math.pow(.5-.5*Math.cos(clock.value*.013),2);
  const story=campaign.state;
  world.storyPack=!world.alpineTrek&&story.stage===4;ui.patchBoat=!world.alpineTrek&&story.step==="repair";
  if(!world.alpineTrek&&!test&&!reviewCharacter&&!ui.menuReplay){
    const pinHour=restedStage!==story.stage;
    if(story.stage===0&&$("weather").selectedIndex===0)target=.55;
    if(story.stage===4){if(pinHour)hour=17.85;target=.65}
    if(story.stage===5)target=.86;
    if(story.stage===9){target=1;if(pinHour)hour=18.5}
    if(pinHour&&story.step==="harka")hour=7;
    if(story.step==="escort"&&ui.chore?.kind!=="bed"&&hour>=18){controller.reset(-72,-48);ui.restartEscort=true;hour=7;}
    if(story.stage===11){if(pinHour)hour=16.4;target=.08}
  }
  // Refresh the cached cascades at 20–30Hz during normal motion, slower for idle scenes.
  // This keeps the actual PCSS quality without duplicating the landscape every other frame.
  const shadowMotion=state.moving||state.freeLook||ui.aim||boat.aboard||ui.cinematic||!!ui.chore;
  const shadowInterval=(q===3?(shadowMotion?3:4):[4,3,3][q])+governor.level*(q===3?1:1);
  const refreshShadows=!!test||!ready||ui.photo||shadowFrame++%shadowInterval===0;
  let { day, weather } = sky.update(
    hour,
    target,
    dt,
    camera.position.y < waterLevel(camera.position.x, camera.position.z),
    flash,
    refreshShadows,
    world.alpineTrek,
  );
  if(ready&&!ui.titleOpen&&!ui.menuReplay){
    ascent.update(ui.photo?0:dt,weather);
    if(ascent.storm>0){
      scene.fog.density+=ascent.storm*.026;
      scene.fog.color.lerp(new T.Color(0xd3e2ea),ascent.storm*day*.7);
    }
  }
  if(panoramaMode&&atStorySummit(player))scene.fog.density=Math.max(scene.fog.density,[.0020,.00165,.0014,.0012][q]);
  if(world.alpineTrek&&!ui.chore?.climb&&!ui.cinematic&&!ui.titleOpen&&!atClimbingLine(player)){$("alpine").hidden=false;$("alpine").classList.remove("low");$("alpine").textContent="HIMALAYAN TREK   •   "+trekAltitude(player.x,player.z,player.y)+" m"+(world.snowDepth>.005?"  •  "+Math.round(world.snowDepth*100)+" cm snow":"")+"\n"+(storyComplete()?"6 Panorama  |  7 Viewpoint  |  8 Summit  |  9 Kirat village":ropeUnlocked(campaign.state)?"8 Join summit route  |  I Mission map": "6 Panorama  |  I Mission map");}
  const local=mountainWeather(player,clock.value,weather,$("weather").selectedIndex===0,ascent.storm,shelteredByRoof(world,player.x,player.y,player.z));
  world.gust=world.alpineTrek?local.wind:0;
  world.snowRate=world.alpineTrek?snowIntensity(local.cover,local.snow):0;
  world.footstepWeather=world.alpineTrek?0:weather;
  if(world.alpineTrek){
    world.squall=local.snow;
    if(ready&&!ui.titleOpen&&!ui.menuReplay)ui.altitudePace=(ui.altitudePace??1)*(1-.26*local.wind-.1*world.snowRate);
    if(local.wind>.58&&!ui.chore?.climb)$("alpine").textContent+=" · Strong wind";
    if(coat.brushing)$("alpine").textContent+=" · Brushing off snow";
  }
  $("hud").classList.toggle("on-rope",!!ui.chore?.climb&&!ui.chore.walking);
  $("hud").classList.toggle("summit-route",!!ui.chore?.climb);
  canvas.dataset.summitMode=ui.chore?.climb?(ui.chore.walking?"walk":"rope"):"off";
  atmosphereState.weather = Math.max(weather,ascent.storm);
  atmosphereState.groundLevel=player.y;atmosphereState.alpine=world.alpineTrek;atmosphereState.time=clock.value;
  atmosphereState.renderScale=postEnabled?Math.min(1,scale/outputScale()):1;
  atmosphereState.load=ui.photo?0:governor.level;
  atmosphereState.under = camera.position.y < waterLevel(camera.position.x, camera.position.z);
  wildlife(player, ui.photo ? 0 : dt, day);
  water(player.x, player.z, day, hero, state, boat,governor.level);
  if(!ui.titleOpen&&!ui.menuReplay)discover(player,dt);
  if (boat.aboard)
    $("prompt").textContent =
      "W / S   Row both     ·     A / D   Steer with oars     ·     E   Leave boat";
  else if (boat.canBoard(player)) $("prompt").textContent = ui.patchBoat?"Y   Patch rowboat":"E   Board rowboat";
  if(!ui.titleOpen&&!ui.menuReplay)survival(ui.photo ? 0 : dt, state, day,weather);

  if(ui.chore?.climb&&!ui.chore.walking&&ui.chore.contacts)canvas.dataset.climbContacts=JSON.stringify(ui.chore.contacts);else delete canvas.dataset.climbContacts;
  if(ready&&!reviewMode&&!ui.titleOpen&&!ui.menuReplay)updateMission(dt,state);
  legend.update(player,ui.cinematic||ui.photo||ui.titleOpen?0:travel,!ui.cinematic&&!ui.titleOpen&&!ui.photo&&(!ui.chore||ui.chore.climb)&&!mapOpen&&!ui.aim,!!ui.chore?.climb,guideUnlocked(campaign.state),campaign.state.step==='summitDescent');
  $("hud").classList.toggle("guide-speaking",world.alpineTrek&&legend.speaking&&!ui.cinematic);
  if(guideActor?.visible&&guideActor.userData.onIce&&guideActor.userData.climbContacts)canvas.dataset.guideClimbContacts=JSON.stringify(guideActor.userData.climbContacts);else delete canvas.dataset.guideClimbContacts;
  updateSummitCase(player,campaign.state.step==="summitClue");
  gokyoUpdate(player);cairnsUpdate(player);
  if(!test&&!reviewCharacter)valleyUpdate(ui.photo?0:dt,player,campaign.state,campaign.objective(player,boat,ui.campInfo()),weather,hour,state.az);
  canvas.dataset.repairWorkers=[...world.floodRepairs.active].join(",");
  canvas.dataset.shrineSleeping=shrineDiagnostics.filter(v=>v.actor?.userData.sleeping).map(v=>v.name).join(",");
  if(!ui.photo&&recoverBag.update(dt,campaign.state.step))campaign.act("KeyY");
  if(ui.nearbyNpc){canvas.dataset.npcIntent=ui.nearbyNpc.name+":"+ui.nearbyNpc.goal;canvas.dataset.npcVisits=String(ui.nearbyNpc.visits)}else{delete canvas.dataset.npcIntent;delete canvas.dataset.npcVisits;}
  if(!ui.cinematic&&!ui.photo&&!ui.boat.aboard){
    const quest=campaign.objective(player,boat,ui.campInfo()).interaction;
    const deal=ui.chore?.exchange?ui.chore:null;
    const missionPrompt=!ui.chore&&!ui.aim?quest:"";
    const prompt=ui.satchelHint||missionPrompt|| (deal?((deal.started?(deal.t>1.22&&deal.price?"Passing payment":"Exchanging goods"):"Approaching")+" · "+deal.npc.name+(deal.paid?"":" · X Cancel")):ui.homeHint||ui.craftHint||(!ui.chore&&!ui.aim?quest:"")||[ui.cropHint,ui.woodWaterHint,ui.bridgeHint,ui.doorHint,ui.farmHint,ui.chore?"":ui.talkPrompt].filter(Boolean).join("   ·   "));
    if(inTrekRegion(player.x,player.z)&&!storyComplete()&&currentObjective().interaction)$("prompt").textContent=campaign.state.step==="meetNims"&&!$("nims-talk").hidden?"":currentObjective().interaction;
    else if(ui.chore?.climb)$("prompt").textContent="";
    else if(world.alpineTrek&&!storyComplete())$("prompt").textContent=ropeUnlocked(campaign.state)?"8 Join summit route • W Ascend • S Descend • I Map":"Follow the mission marker • I Map";
    else if(world.alpineTrek)$("prompt").textContent=panoramaMode?(panoramaMode===1?"Everest panorama":"Gokyo valley panorama")+" • 6 Change view • Move to exit":ascent.reachable()?(sectionAt(player.z).rope?"8 Clip into rope":"8 Join marked walking route")+" • Hold W to ascend • S descend":summitSelected()?"Follow the orange summit approach • I Map • 8 Join route at station • 9 Kirat village":"Follow the trail • I Map • 6 Panorama • 7 Viewpoint • 8 Summit expedition • 9 Kirat village";
    else if(prompt||canTrade())$("prompt").textContent=[prompt,!missionPrompt&&canTrade()?"Tab  Trade & requests · "+ui.trader.name:""].filter(Boolean).join("   ·   ");
  }
  flash = nature(player, state, day, world.alpineTrek?local.cover:weather, ui.photo?0:dt);
  const footAudio=audio.footsteps;
  canvas.dataset.footstepReady=String(footAudio.ready);canvas.dataset.footstepCount=String(footAudio.count);if(footAudio.last){canvas.dataset.footstepSurface=footAudio.last.surface;canvas.dataset.footstepSide=footAudio.last.side;}
  flocks(player,ui.photo?0:dt);
  if(world.alpineTrek&&!ui.photo&&!ui.cinematic&&(state.moving||ui.chore?.step)){
    ui.stamina=Math.max(0,ui.stamina-dt*(world.gust*6+world.snowRate*2))
  }
  if (!ready && world.map.size < Math.min(world.wanted.size, 110)) {
    loadProgress(.70+.29*(world.map.size/Math.max(1,Math.min(world.wanted.size,110))),"Generating the valley");
    requestAnimationFrame(frame);
    return;
  }
  if (!test) renderer.shadowMap.needsUpdate = !ready || refreshShadows;
  const exitFx=emerge.tick(ui.photo?0:dt,state,player,boat.aboard||ui.cinematic||ui.titleOpen||ui.chore||ui.recovery||ui.aim||ui.equip>.03||ui.handsBusy||coat.brushing||ui.combat?.threat);
  const reaction=listenToForest.update(ui.photo?0:dt,ui.cinematic||ui.titleOpen||ui.aim||ui.chore||ui.recovery||ui.handsBusy||ui.equip>.03||state.swim||boat.aboard||coat.brushing||exitFx.wipe||exitFx.nod||ui.combat?.threat);
  const subtitle=$("puja-line");
  const pujaText=ui.pujaLine&&!ui.cinematic&&!ui.npcSpeech?.speaker&&!ui.chore?ui.pujaLine:"";
  if(subtitle.textContent!==pujaText)subtitle.textContent=pujaText;
  const strain=characterCondition.update(ui.photo?0:dt,{alpine:world.alpineTrek,weather:world.alpineTrek?Math.min(1,world.snowRate+.4*world.gust):weather,day,altitude:player.y,oxygen:world.alpineTrek?ascent.oxygen:100,stamina:ui.stamina,moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,climbing:!!ui.chore?.climb&&!ui.chore.walking,cinematic:ui.cinematic,sleep:ui.chore?.kind==="bed",sheltered:shelteredByRoof(world,player.x,player.y,player.z)});
  canvas.dataset.cold=strain.cold.toFixed(3);canvas.dataset.fatigue=strain.fatigue.toFixed(3);canvas.dataset.shiver=strain.shiver.toFixed(3);canvas.dataset.snowDepth=(world.snowDepth||0).toFixed(3);
  hero.visual?.face?.update(ui.photo?0:dt,{...strain,wipeBlink:Math.max(exitFx.blink,reaction.blink),breathPhase:hero.visual?.breathing?.phase,sleep:ui.chore?.kind==='bed'?T.MathUtils.smoothstep(ui.chore.t,5.74,6.35):0,moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat||reaction.fear>.08,health:ui.combat?.health,hit:(ui.combat?.flash||0)/.44,cinematic:ui.cinematic,relief:toastTime>0,speech:ui.cinematicSpeech?.speaker==="Kiran"?ui.cinematicSpeech.amount:reaction.recoil*.45});
  hero.visual?.breathing?.update(ui.photo?0:dt,{...strain,moving:state.moving,fast:state.fast,swim:state.swim,rowing:boat.aboard,aim:ui.aim,threat:ui.combat?.threat,hit:(ui.combat?.flash||0)/.44});
  if(reviewCharacter&&hero.visual?.face){canvas.dataset.expression=hero.visual.face.expression;canvas.dataset.blink=hero.visual.face.blink.toFixed(3);canvas.dataset.breath=hero.visual.breathing.chest.toFixed(3);canvas.dataset.breathRate=hero.visual.breathing.rate.toFixed(3);canvas.dataset.jumpPhase=ui.jumpPhase||"ground";}
  coat.update(ui.photo?0:dt,world.snowRate,world.alpineTrek&&!ui.aim&&!ui.cinematic&&!ui.titleOpen&&!world.haul&&!world.slide&&!state.swim&&!(ui.equip>.03)&&(!ui.chore||ui.chore.climb&&ui.chore.walking));
  world.brushing=coat.brushing;
  canvas.dataset.shoulderSnow=coat.depth.toFixed(2);
  canvas.dataset.brushing=coat.brushing?'yes':'';
  canvas.dataset.avalanche=world.slide?.message||'';
  const slide=world.slide;canvas.dataset.avalancheState=slide?JSON.stringify({time:slide.time,buried:slide.buried,guided:slide.guided,ready:slide.guideReady,dig:slide.dig,moving:slide.moving,safe:slide.safe,recovered:slide.recoveredAt!==null,s:slide.s,lateral:slide.lateral,guideDig:!!guideActor?.userData.rescueDig}):"";
  canvas.dataset.rescue=world.haul?"hauling":"";
  if(coat.brushing&&ui.chore?.climb&&ui.chore.walking)ascent.axe.visible=false;
  ui.food?.pose();
  ui.hearth?.pose();
  hero.syncVisual?.();
  ui.hearth?.palms();
  emerge.pose();
  listenToForest.pose();
  const roofRain=weatherEffects(player,state,weather,ui.photo?0:dt,boat.aboard,false,exitFx);
  const particles=environmentParticles.tick(player,state,ui.photo?0:dt,{weather,day,cold:strain.cold,active:ready&&!ui.titleOpen&&!ui.cinematic&&!ui.paused,boat:boat.aboard,load:governor.level,sleep:ui.chore?.kind==="bed",climb:!!ui.chore?.climb&&!ui.chore.walking});
  canvas.dataset.environmentParticles=String(environmentParticles.pool.count);canvas.dataset.particleDust=String(particles[0]);canvas.dataset.particleSnow=String(particles[1]);canvas.dataset.particleSplash=String(particles[2]);canvas.dataset.particleLeaves=String(particles[3]);canvas.dataset.particlePollen=String(particles[4]);canvas.dataset.particleBreath=String(particles[5]);
  playerHair(ui.photo?0:dt,{flick:exitFx.flick,soak:roofRain.hairSoak,covered:roofRain.covered,gust:world.gust,resting:state.swim||ui.chore?.kind==="bed"});
  outfit(ui.photo?0:dt,{wet:roofRain.soak,covered:roofRain.covered,gust:world.gust,resting:state.swim||ui.chore?.kind==="bed"});
  canvas.dataset.roofSheltered=String(roofRain.covered);canvas.dataset.rainParticles=String(roofRain.visibleRain);canvas.dataset.nearbyRoofs=String(roofRain.roofCount);
  const finishWarmup = !ready && world.warmFire?.();
  localLights.sync(camera);
  if(ui.food?.renderKitchen)ui.food.renderKitchen(render);
  else render();
  if(finishWarmup) finishWarmup();
  test?.(now);
  if (!ready) {
    ready = true;
    if(!test&&!homecomingReview&&!npcReview)updateMission(0,state);
    if(climbPractice&&!loadingFailed){
      controller.reset(0,baseZ,0);world.update(0,baseZ);
      trekSummit=true;trekScenic=false;legend.resume(guideStation+2);
      ui.everestUnlocked=true;leaveTitle();ascent.toggle();
      canvas.dataset.mission="everest-climb";
      $("load-detail").textContent="Everest climbing practice";
    }else if(!reviewMode&&!loadingFailed){
      if(initialCheckpoint&&inTrekRegion(initialCheckpoint.x,initialCheckpoint.z)&&!trekUnlocked(campaign.state)){controller.reset();lastCheckpoint=null;world.update(0,0);}else if(initialCheckpoint&&!openGround(world,initialCheckpoint)){const nearby=recoverCheckpoint(world,initialCheckpoint);if(nearby&&inTrekRegion(nearby.x,nearby.z)===inTrekRegion(initialCheckpoint.x,initialCheckpoint.z)){controller.reset(nearby.x,nearby.z,nearby.heading);lastCheckpoint=nearby;world.update(nearby.x,nearby.z);}else{controller.reset();lastCheckpoint=null;world.update(0,0);}} if(savedBoat)boatRestored=boat.restore(savedBoat);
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
  if(real>.034)lateFrames++;
  elapsed += real;
  if (elapsed >= 1) {
    fps = Math.round(frames / elapsed);
    const lateFraction=lateFrames/Math.max(1,frames);
    frames=elapsed=lateFrames=0;
    if (!test && ready && !ui.photo) governor.sample(fps,lateFraction);
    if (!test && ready && !ui.photo && resolution.sample(fps,lateFraction)) {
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
    (world.alpineTrek?(atClimbingLine(player)?summitAltitude(player.z):trekAltitude(player.x,player.z,player.y)):Math.round(player.y)) +
    " M  /  " +
    String(Math.floor(hour)).padStart(2, "0") +
    ":" +
    String(Math.floor((hour % 1) * 60)).padStart(2, "0") +
    "  /  " +
    (weather > 0.58
      ? world.alpineTrek || player.y > 248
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
