import {sectionAt} from "./summitRoute.js";
import {guidePerformance} from './guidePerformance.js';
import {analyzeSpeech,sampleSpeech} from './speechFeatures.js';
import {nimsSpeechData} from './nimsSpeechData.js';
import { trailVoice } from "./trailVoice.js";
import { snowCoat } from "./snowCoat.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBuffer } from "./modelBuffer.js";
import { bodyBlocks } from "./peopleCollision.js";
import { trekPath } from "./gokyoRoute.js";

import {garment} from "./garment.js";
import { guideRoute, guidePoint, station as guideStation } from "./guideRoute.js";
import {nearestSummitRoute} from "./summitRoute.js";
import { guideClimb } from "./guideClimb.js";
import {guideFooting} from "./guideFooting.js";
const [cx, cz] = trekPath.at(-1);
export const campSpawn = { x: cx + 3.44, z: cz - 2.32, heading: Math.PI };
export function expeditionGuide(world) {
  const route = guideRoute();
  let rig, coat, acting, walkingFeet, previousRescue=null;
  const height = (x, z) => world.sample(x, z).h;
  const actor = new T.Group(),
    p = actor.position;
  world.leader = actor;
  actor.name = "Nims Dai";
  actor.visible = false;
  world.scene.add(actor);
  p.set(cx + 1.85, 0, cz + 0.35);
  const block = world.personBlocked;
  world.personBlocked = function (a, b, x, y, z, r, h, ignore) {
    return (
      (actor.visible &&
        route.progress === null &&
        ignore !== actor &&
        bodyBlocks(a, b, x, z, y, r, h, p)) ||
      !!block?.call(this, a, b, x, y, z, r, h, ignore)
    );
  };
  const voice = new Audio("/nims-quote.mp3"),
    caption = document.getElementById("nims-talk");
  let line="Giving up is not in the blood, sir.";
  const volume = document.getElementById("sound");
  const trail = trailVoice(volume);
  volume.addEventListener("input", () => (voice.volume = Number(volume.value)));
  let custom, customFrames;
  async function featuresFor(file){
    const ctx=new AudioContext();
    try{const buf=await ctx.decodeAudioData(await file.arrayBuffer());return {frames:analyzeSpeech(buf.getChannelData(0),buf.sampleRate),duration:buf.duration}}finally{await ctx.close()}
  }
  document.getElementById('guide-trail-audio').onchange=async(e)=>{
    let count=0;const label=document.getElementById('guide-trail-label');
    for(const file of e.target.files){const match=/^nims-story-(\d+)\./i.exec(file.name);if(!match||+match[1]>13)continue;
      try{const {frames,duration}=await featuresFor(file);if(trail.replace(+match[1],URL.createObjectURL(file),frames,duration))count++}catch(err){console.warn('Could not decode supplied dialogue',file.name,err)}
    }
    label.textContent=count?count+' trail recordings selected for this session. Unrecorded lines stay caption-only.':'No valid files. Name recordings nims-story-0 through nims-story-13.';
  };
  document.getElementById("guide-audio").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file),
      test = new Audio(url);
    const label = document.getElementById("guide-audio-label");
    test.onloadedmetadata = async () => {
      try{customFrames=(await featuresFor(file)).frames}catch{URL.revokeObjectURL(url);label.textContent='Could not decode audio for lip sync.';return}
      if (custom) URL.revokeObjectURL(custom);
      custom = url; line=file.name;
      voice.src = url;
      label.textContent = "Using " + file.name;
    };
    test.onerror = () => {
      URL.revokeObjectURL(url);
      label.textContent = "Could not play this file. Choose another recording.";
    };
  };
  function silence() {
    trail.stop();
    voice.pause();
    until = 0;
    caption.hidden = true;
  }
  function resume(s) {
    route.reset(s);
    trail.reset(s);
    if (route.progress != null) {
      const q = guidePoint(route.progress);
      p.set(q.x, height(q.x, q.z), q.z);
    }
  }
  let parka, mixer,
    idle,
    stride,
    head,
    spine,
    loading,
    near = false,
    until = 0,
    time = 0,
    target = cx - 2,
    wait = 3,
    speed = 0;
  async function load() {
    const [data, texture] = await Promise.all([
      fetch("/nims.glb").then(modelBuffer),
      new T.TextureLoader().loadAsync("/nims.jpg"),
    ]);
    const { scene, animations } = await new GLTFLoader().parseAsync(data, "");
    texture.colorSpace = T.SRGBColorSpace;
    scene.traverse((o) => {
      if (o.isMesh) {
        o.material.map = texture;
        o.material.emissiveMap = texture;
        o.material.emissive.setScalar(0.16);
        o.material.roughness = 0.84;
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    scene.scale.setScalar(0.00945);
    actor.add(scene);
    rig = guideClimb(world, actor, scene);walkingFeet=guideFooting(actor,scene);
    acting=guidePerformance(actor,scene);
    parka=garment(scene.getObjectByProperty("isSkinnedMesh",true),actor,"parka");
    coat = snowCoat(
      world.scene,
      actor,
      ["Left", "Right"].map((side) =>
        ["Arm", "ForeArm", "Hand"].map((b) =>
          scene.getObjectByName("mixamorig" + side + b),
        ),
      ),
      0.87,
      scene.getObjectByProperty("isSkinnedMesh", true),
    );
    head = scene.getObjectByName("mixamorigHead");
    spine = scene.getObjectByName("mixamorigSpine1");
    headPose.copy(head.quaternion);
    spinePose.copy(spine.quaternion);
    mixer = new T.AnimationMixer(scene);
    const walk = animations[0];
    // Keep the arms relaxed at mid-stride and return legs to the planted bind pose.
    const rest = walk.clone();
    rest.name = "Rest";
    rest.tracks = rest.tracks.filter((t) =>
      /Arm|Hand|Shoulder|Head|Spine1/.test(t.name),
    );
    for (const track of rest.tracks) {
      if (!/Arm|Shoulder/.test(track.name)) continue;
      const interp = track.createInterpolant();
      const mid = new T.Quaternion().fromArray(interp.evaluate(0));
      mid.slerp(
        new T.Quaternion().fromArray(interp.evaluate(walk.duration * 0.5)),
        0.5,
      );
      for (let i = 0; i < track.values.length; i += 4)
        mid.toArray(track.values, i);
    }
    idle = mixer.clipAction(rest).play();
    idle.paused = true;
    idle.time = walk.duration * 0.23;
    stride = mixer.clipAction(walk).play();
    stride.weight = 0;
    actor.rotation.y = Math.PI;
  }
  const headPose = new T.Quaternion(),
    spinePose = new T.Quaternion();
  function reset() {previousRescue=null;
    route.reset();
    trail.reset();
    coat?.undo();
    rig?.undo();walkingFeet?.undo();
    acting?.undo();
    actor.userData.onIce = false;actor.userData.rescueDig=false;
    silence();
    p.set(cx + 1.85, 0, cz + 0.35);
    actor.rotation.y = Math.PI;
    target = cx - 2;
    speed = until = 0;
    wait = 3;
    voice.pause();
  }
  function talk() {
    if (!near) return false;
    if (performance.now() < until) return true;
    if (route.progress === null) route.reset(Math.max(0, p.x - cx));
    trail.stop();
    until =
      performance.now() +
      (Number.isFinite(voice.duration) ? voice.duration * 1000 + 450 : 4650);
    voice.volume = Number(volume.value);
    voice.currentTime = 0;
    voice.play().catch(() => {});
    return true;
  }
  function update(player, dt, enabled, attached, available=true, descending=false) {
    if(!available){silence();near=false;actor.visible=false;coat?.undo();rig?.undo();walkingFeet?.clear();acting?.undo();return;}
    coat?.undo();
    rig?.undo();walkingFeet?.undo();
    acting?.undo();
    actor.userData.onIce = false;actor.userData.rescueDig=false;
    const d = Math.hypot(player.x - p.x, player.z - p.z);
    near = false;
    caption.hidden = true;
    if (d > 90 && (route.progress === null || d > 155)) {
      silence();
      actor.visible = false;
      coat?.update(0, 0, false);
      return;
    }
    loading ??= load().catch((err) => {
      console.error("Nims Dai", err);
      loading = null;
    });
    if (!mixer) return;
    actor.visible = true;
    if(voice.ended)until=0;
    const speaking = performance.now() < until;
    time += dt;
    const slide = world.slide?.guided ? world.slide : null;
    const previousX=p.x,previousZ=p.z;
    if(!slide&&previousRescue&&route.progress!==null){const at=nearestSummitRoute(p.x,p.z);if(at)route.reset(guideStation+at.s);previousRescue=null;}
    if(slide)previousRescue=slide;
    const guiding = route.progress !== null;
    let step;
    if (guiding) {
      step = route.step(
        player,
        speaking || slide || world.haul || coat.brushing ? 0 : dt,
        attached,
        height, descending,
      );
      if(step.climbing&&(!sectionAt(step.z).rope||slide))step.climbing=false;
      p.x = slide?.guideX ?? step.x;
      p.z = slide?.guideZ ?? step.z;
    }
    const facing = guiding
      ? speaking || step.done || (step.waiting && !step.climbing && !step.hold)
      : d < 5 || speaking;
    const yaw =
      slide?.buried && slide.guideReady
        ? Math.atan2(player.x-p.x,player.z-p.z)
        : facing
          ? Math.atan2(player.x - p.x, player.z - p.z)
          : guiding
            ? step.yaw
            : (Math.sign(target - p.x) * Math.PI) / 2;
    const delta = yaw - actor.rotation.y;
    actor.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 6);
    if(slide&&guiding&&!slide.guideReady){
      const dx=p.x-previousX,dz=p.z-previousZ;if(Math.hypot(dx,dz)>.001)actor.rotation.y=Math.atan2(dx,dz);
    }
    if (!guiding) {
      if (Math.abs(target - p.x) < 0.14) {
        target = target < cx ? cx + 1.85 : cx - 2;
        wait = 2.5;
      }
      if (!facing) wait -= dt;
      speed = T.MathUtils.damp(
        speed,
        !facing && wait < 0 && Math.cos(delta) > 0.94 ? 1 : 0,
        9,
        dt,
      );
      p.x += Math.sin(actor.rotation.y) * speed * 0.93 * dt;
    } else {
      speed = T.MathUtils.damp(
        speed,
        slide?(slide.guideReady?0:Math.min(1,Math.hypot(p.x-previousX,p.z-previousZ)/Math.max(.001,dt))):step.climbing ? 0 : Math.min(1, step.delta / Math.max(0.001, dt)),
        12,
        dt,
      );
    }
    p.y = height(p.x, p.z);
    stride.timeScale = guiding
      ? Math.min(2.25, (slide?Math.hypot(p.x-previousX,p.z-previousZ):step.delta) / Math.max(dt, 0.001) / 0.93)
      : 1;
    stride.weight = speed;
    idle.weight = 1 - speed;
    // Restore the unmodified pose even when the mixer caches a stationary track.
    head.quaternion.copy(headPose);
    spine.quaternion.copy(spinePose);
    mixer.update(dt);
    headPose.copy(head.quaternion);
    spinePose.copy(spine.quaternion);
    const anecdote = trail.update(
      step,
      d,
      enabled,
      speaking || !!world.slide || !!world.haul || step?.hold || descending,
    );
    const actualSpeech=speaking&&!voice.paused&&!voice.ended;
    const performanceState=speaking?{talking:actualSpeech,time:voice.currentTime||0,lineIndex:0,features:actualSpeech?sampleSpeech(customFrames||nimsSpeechData[0],voice.currentTime):[0,0,0,0],recorded:true}:trail.performance;
    const dialoguePose=acting.update(dt,{...performanceState,walking:speed,climbing:!!step?.climbing,urgent:!!slide||!!world.haul});
    caption.dataset.jaw=dialoguePose.jaw.toFixed(3);
    caption.dataset.gesture=dialoguePose.gesture.toFixed(3);
    caption.dataset.audioTime=performanceState.time.toFixed(2);
    head.rotation.x+=.016*Math.sin(time*1.8)+(performanceState.talking?.040*Math.sin(performanceState.time*4.1)*performanceState.features[3]:0);
    head.rotation.y+=performanceState.talking?.025*Math.sin(performanceState.time*2.2)*performanceState.features[0]:0;
    spine.rotation.x += 0.015 * Math.sin(time * 2.5);
    actor.userData.onIce = !!step?.climbing;
    actor.userData.rescueDig=!!(slide?.buried&&slide.guideReady&&slide.dig>0&&slide.dig<1);
    if (step?.climbing||actor.userData.rescueDig) {walkingFeet?.clear();rig.animate({...step,slope:step?.slope??0,delta:step?.delta??0,dt});} else {rig.axe.visible=false;rig.clear();walkingFeet?.apply(world,dt,speed>.06);}
    parka(dt,{gust:world.gust});
    coat.update(dt, world.snowRate || 0, !step?.climbing && !world.haul && !slide && !speaking && !trail.active);
    if (coat.brushing) rig.axe.visible = false;
    near = enabled && !attached && d < 4.3 && Math.abs(player.y - p.y) < 2;
    let message = "";
    if (speaking) message = "“" + line + "”";
    else if (anecdote) message = anecdote;
    else if (!guiding && near) message = "Y · Ask Nims Dai to guide you";
    else if (step?.done)
      message = d < 5 ? "Everest summit · 8,849 m" : "Waiting at the summit";
    else if (step?.hold) message = "8 · Join the orange-marked summit route";
    else if (step?.waiting)
      message = "Waiting for you · " + Math.round(d) + " m";
    else if (guiding && time % 18 < 3)
      message = step.climbing
        ? "Climb with Nims Dai · W / S"
        : "Follow Nims Dai along the orange markers";
    if (world.haul)
      message =
        world.haul.time < 1.12
          ? "Fall arrested · Rope secured"
          : "Pulling you back up";
    if(slide)message=slide.recoveredAt!==null?"You are safe now. Let us continue.":slide.buried?(slide.guideReady?"Hold on! I am digging you out.":"Stay calm, Kiran! I am coming."):slide.safe?"Stay clear of the snow.":"Move to shelter! Follow me.";
    if (enabled && message) {
      caption.firstElementChild.textContent=speaking?'NIMS DAI · SUPPLIED RECORDING':anecdote?(performanceState.recorded?'NIMS DAI · SUPPLIED DIALOGUE':'NIMS DAI · CAPTION ONLY'):'NIMS DAI · HIMALAYAN LEGEND';
      caption.hidden = false;
      caption.lastElementChild.textContent = message;
    }
  }
  return {
    update,
    talk,
    reset,
    resume,
    silence,
    get speaking() {
      return trail.active || !voice.paused;
    },
    get nearby(){return near;},
    get position(){return actor.visible?p:null;},
    get progress() {
      return route.progress;
    },
  };
}
