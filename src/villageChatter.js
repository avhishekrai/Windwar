import {voiceEnvelope} from './npcVoice.js';
import {voiceSpatial} from './spatialAudio.js';
// Brief, chapter-aware overheard conversations. The two participants are actual
// nearby adult villagers, not a global ambient speech loop.
const FEMALE=new Set(["Aama","Maya","Sumi","Mira","Lakeside elder","Tara","Pema","Dipa","Sanu","Rupa"]);
const ADULTS=new Set(["Aama","Maya","Sumi","Mira","Nima","Arun","Lakeside elder","Tara","Bir","Lakpa","Nawang","Sanu","Rupa"]);
export function chatterTopics(state){
 if(state.step==="bag")return ["satchel","flood","repair"];
 if(state.step==="aama")return ["flood","repair"];
 if(["build","fire","dry"].includes(state.step))return ["hearth","flood","repair"];
 if(state.step==="meal")return ["food","repair"];
 if(state.step==="thread"||state.step==="hut")return ["thread","recover"];
 if(state.stage<3)return ["repair"];
 return ["recover"];
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const chatterRange=18;
export function chatterPair(actors,player){
 let best=null,score=Infinity;
 const pool=actors.filter(a=>ADULTS.has(a.name)&&a.available&&a.position&&distance(a.position,player)<=14);
 for(const f of pool.filter(a=>FEMALE.has(a.name)))for(const m of pool.filter(a=>!FEMALE.has(a.name))){
  const gap=distance(f.position,m.position);
  if(gap<.65||gap>6.5||Math.abs(f.position.y-m.position.y)>1.15)continue;
  const weight=Math.max(distance(f.position,player),distance(m.position,player))+.44*gap;
  if(weight<score){score=weight;best={female:f.name,male:m.name};}
 }
 return best;
}
export function makeChatterOverlay(hud){
 const panel=document.createElement("div");panel.className="villager-overheard";panel.hidden=true;
 const speaker=document.createElement("div"),ne=document.createElement("div"),en=document.createElement("div");
 speaker.className="npc-speaker";ne.className="npc-nepali";en.className="npc-english";
 panel.append(speaker,ne,en);hud.append(panel);
 return {show(name,line){speaker.textContent=name+" · overheard";ne.textContent=line.ne;en.textContent=line.en;panel.hidden=false;},hide(){panel.hidden=true;}};
}
export function createVillageChatter({slider,ui,overlay,canvas,fetcher=globalThis.fetch,contextFactory=()=>new AudioContext(),random=Math.random}){
 let entries=[],context=null,decoded=null,preparing=null,session=null,source=null,gain=null,pan=null,waiting=3,seen=new Set(),lastStep="",gap=0;
 const releasing=new Set(); const manifest=fetcher("/village-chatter.json").then(r=>r.ok?r.json():[]).catch(()=>[]);
 const media=fetcher("/village-chatter.ogg").then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
 function unlock(){
  if(!context){try{context=contextFactory();}catch{return Promise.resolve(null)}}
  if(context.state==="suspended")context.resume().catch(()=>{});
  if(!preparing)preparing=Promise.all([manifest,media]).then(async ([lines,bytes])=>{
   if(!bytes||!Array.isArray(lines))return null;entries=lines;decoded=await context.decodeAudioData(bytes);return decoded;
  }).catch(()=>null);
  return preparing;
 }
 function diagnostics(value,topic=""){
  if(canvas?.dataset){canvas.dataset.villageChatter=value;canvas.dataset.villageChatterTopic=topic;}
 }
  function clearAudio(fade=false){
  if(fade&&source&&gain&&context){
   const old={source,gain,pan};source=null;gain=null;pan=null;
   releasing.add(old);
   const finish=()=>{releasing.delete(old);try{old.source.disconnect();old.gain.disconnect();old.pan?.disconnect()}catch{}};
   old.source.onended=finish;
   try{old.gain.gain.cancelScheduledValues?.(context.currentTime);old.gain.gain.setTargetAtTime(0,context.currentTime,.12);old.source.stop(context.currentTime+.55);}
   catch{finish();}
   return;
  }
  for(const old of releasing){try{old.source.stop();old.source.disconnect();old.gain.disconnect();old.pan?.disconnect()}catch{}}
  releasing.clear();
  if(source){source.onended=null;try{source.stop()}catch{};try{source.disconnect()}catch{};source=null;}
  if(gain){try{gain.disconnect()}catch{};gain=null;}if(pan){try{pan.disconnect()}catch{};pan=null;}
 }
 function stop(delay=12,reason="interrupted"){if(canvas?.dataset)canvas.dataset.villageChatterStop=reason;
  clearAudio(reason==="participants moved"||reason==="out of range");session=null;ui.villageChatter=null;overlay?.hide();gap=0;waiting=Math.max(waiting,delay);diagnostics("idle");if(canvas?.dataset)canvas.dataset.chatterVolume="0";
 }
 function findActor(name){return ui.cinematicActor?.(name);}
 function publish(amount=0){
  if(!session)return;
  const line=session.lines[session.turn],speaker=session.pair[line.gender],listener=session.pair[line.gender==="female"?"male":"female"];
  ui.villageChatter={speaker:gap>0?null:speaker,listener,participants:[speaker,listener],amount};
 }
 function startTurn(){
  if(!session||!decoded||!context)return;
  const line=session.lines[session.turn];
  if(!line){stop(30+random()*24);return;}
  const duration=Math.min(line.duration,decoded.duration-line.at);
  if(duration<=0){stop();return;}
  clearAudio();gap=0;
  try{
   source=context.createBufferSource();source.buffer=decoded;gain=context.createGain();gain.gain.value=0;
   if(context.createStereoPanner){pan=context.createStereoPanner();source.connect(gain).connect(pan).connect(context.destination);}
   else source.connect(gain).connect(context.destination);
   session.started=context.currentTime;session.duration=duration;session.caption=false;source.start(0,line.at,duration);diagnostics("playing",session.topic);
   publish();
  }catch{stop(20);}
 }
 function update(dt,player,state,hour,blocked=false,az=0){
  dt=Math.min(.5,Math.max(0,dt||0));
  if((blocked||hour<6||hour>=18.0||!player||Number(slider?.value??.4)<=0)){if(session||releasing.size)stop(8,"blocked");return false;}
  if(!decoded||!context||context.state!=="running")return false;
  const allowed=chatterTopics(state);
  if(lastStep!==state.step){lastStep=state.step;if(session&&!allowed.includes(session.topic))stop(3);waiting=Math.min(waiting,2.5);}
  if(!session){
   if(!allowed.length)return false;
   waiting-=dt;if(waiting>0)return false;waiting=1.5;
   const pair=chatterPair(ui.villageChatterActors?.(state)||[],player);if(!pair)return false;
   const topic=allowed.find(t=>!seen.has(t));if(!topic)return false; // once per chapter session; no looping chatter.
   const lines=entries.filter(e=>e.topic===topic);if(lines.length!==2)return false;
   session={pair,topic,lines,turn:0,started:0,duration:0};startTurn();return !!session;
  }
  const f=findActor(session.pair.female),m=findActor(session.pair.male);
  if(!f?.visible||!m?.visible||f.userData?.sleeping||m.userData?.sleeping||distance(f.position,m.position)>7.5||Math.min(distance(f.position,player),distance(m.position,player))>chatterRange+4){stop(10,"participants moved");return false;}
  // Both actors remain available and physically present; emergency or interior
  // routines can take them away from an exchange without forcing their poses.
  const allowedActors=ui.villageChatterActors?.(state)||[];
  if(!allowedActors.some(a=>a.name===session.pair.female&&(a.continuing??a.available))||!allowedActors.some(a=>a.name===session.pair.male&&(a.continuing??a.available))){stop(10,"participants moved");return false;}
  if(gap>0){gap-=dt;overlay?.hide();publish();if(gap<=0)startTurn();return true;}
  const line=session.lines[session.turn],actor=line.gender==="female"?f:m;
  const t=context.currentTime-session.started;
  if(t>=session.duration){
   clearAudio();overlay?.hide();session.turn++;
   if(session.turn>=session.lines.length){seen.add(session.topic);stop(28+random()*22,"complete");return false;}
   gap=.58+random()*.48;publish();return true;
  }
  const spatial=voiceSpatial(actor.position,player,az,1.5,chatterRange),d=spatial.distance;
  const level=Math.max(0,Math.min(1,Number(slider?.value??.4)||0))*.66*spatial.level;
  gain?.gain.setTargetAtTime(level,context.currentTime,.23);
  if(canvas?.dataset)canvas.dataset.chatterVolume=level.toFixed(4);
  pan?.pan.setTargetAtTime(spatial.pan,context.currentTime,.20);
  if(d<9&&!session.caption){overlay?.show(ui.villageChatter.speaker,line);session.caption=true;}
  else if(d>=9&&session.caption){overlay?.hide();session.caption=false;}
  publish(voiceEnvelope(line,t));return true;
 }
 return {unlock,update,stop,reset(){seen.clear();lastStep="";stop(3);waiting=3;},get active(){return !!session;},get ready(){return !!decoded;}};
}
