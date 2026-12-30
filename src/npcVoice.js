import {voiceSpatial} from './spatialAudio.js';
// Local, pre-recorded Nepali speech. A single Opus sprite is decoded once.
// AudioBufferSourceNode enforces clip boundaries even when rendering slows.
const FEMALE=new Set(["Aama","Maya","Sumi","Mira","Lakeside elder","Tara","Pema","Dipa"]);
export function voiceEntry(entries,speaker,en){
 const generic=FEMALE.has(speaker)?"female":"male";
 const norm=t=>String(t).replace(/[\u2018\u2019]/g,"'").replace(/\s+/g," ").trim();
 return entries?.find(x=>norm(x.en)===norm(en)&&x.speaker===speaker)
   ||entries?.find(x=>norm(x.en)===norm(en)&&[generic,"*"+generic,"*"].includes(x.speaker))||null;
}
export function voiceEnvelope(entry,time){
 if(!entry||time<0||time>=entry.duration||!entry.rms)return 0;
 const i=Math.floor(time*20),f=time*20-i;
 const a=Number(entry.rms[i]||0)/9,b=Number(entry.rms[i+1]||0)/9;
 return Math.max(0,Math.min(1,a+(b-a)*f));
}
export function splitNpcNote(text){
 // Quest notes have the same speaker delimiter as the NPC reply system.
 const m=typeof text==="string"&&text.match(/^(.+?)\s+[\u0007\u2022\u00b7]\s+(.+)$/u);
 return m?{speaker:m[1].trim(),en:m[2].trim()}:null;
}
export function makeNpcOverlay(hud){
 const panel=document.createElement("section");
 panel.id="npc-dialogue";panel.hidden=true;panel.setAttribute("aria-live","polite");
 const speaker=document.createElement("div"),ne=document.createElement("div"),en=document.createElement("div");
 speaker.className="npc-speaker";ne.className="npc-nepali";en.className="npc-english";
 panel.append(speaker,ne,en);hud.append(panel);
 return {show(name,entry,text){speaker.textContent=name;ne.textContent=entry?.ne||"";en.textContent=text;panel.hidden=false;},
  hide(){panel.hidden=true;speaker.textContent=ne.textContent=en.textContent="";}};
}
export function createNpcVoice({slider,ui,overlay,canvas,fetcher=globalThis.fetch,contextFactory=()=>new AudioContext()}){
 let entries=[],context=null,decoded=null,preparing=null,current=null,source=null,gain=null,pan=null,activeSerial=0,failed=false;
 const info=fetcher("/npc-voices.json").then(r=>{if(!r.ok)throw Error("NPC dialogue");return r.json()}).then(v=>{entries=Array.isArray(v)?v:[];return entries;}).catch(()=>[]);
 const data=fetcher("/npc-voices.ogg").then(r=>{if(!r.ok)throw Error("NPC sound");return r.arrayBuffer()}).catch(()=>null);
 const volume=()=>Math.max(0,Math.min(1,Number(slider?.value??.42)||0));
 function unlock(){
  if(!context){try{context=contextFactory();}catch{failed=true;return Promise.resolve(null)}}
  if(context.state==="suspended")context.resume().catch(()=>{});
  if(!preparing)preparing=Promise.all([info,data]).then(async ([_,bytes])=>{
   if(!bytes)throw Error("No recorded soundtrack");
   decoded=await context.decodeAudioData(bytes);return decoded;
  }).catch(()=>{failed=true;return null;});
  return preparing;
 }
 function diagnostic(s,time=0){if(canvas?.dataset){canvas.dataset.npcVoice=s;canvas.dataset.npcVoiceTime=time.toFixed(2);}}
 function stop(){
  activeSerial++;
  if(source){source.onended=null;try{source.stop()}catch{};try{source.disconnect()}catch{};source=null;}
  if(gain){try{gain.disconnect()}catch{};gain=null;}
  if(pan){try{pan.disconnect()}catch{};pan=null;}
  if(current)ui.endNpcChat?.(current.speaker);
  current=null;ui.npcSpeech=null;overlay?.hide();diagnostic("idle");if(canvas?.dataset)canvas.dataset.npcVoiceVolume="0";
 }
 function speak(conv){
  if(!conv?.speaker||!conv?.en)return false;
  if(current?.speaker===conv.speaker&&current.en===conv.en)return true;
  stop();
  ui.stopVillageChatter?.();
  // KeyY itself is a trusted activation; warm-up also starts at title click.
  const ready=unlock(),token=activeSerial;
  current={...conv,entry:voiceEntry(entries,conv.speaker,conv.en),elapsed:0,started:null,audible:false};
  ui.npcSpeech={speaker:conv.speaker,amount:0};overlay?.show(conv.speaker,current.entry,conv.en);diagnostic("loading");
  ready.then(buffer=>{
   if(token!==activeSerial||!current)return;
   const entry=current.entry=voiceEntry(entries,conv.speaker,conv.en);
   overlay?.show(conv.speaker,entry,conv.en);
   if(!buffer||!entry||!context||failed){current.started=-1;current.elapsed=0;diagnostic("subtitles");return;}
   const offset=Number(entry.at??entry.start),duration=Math.min(entry.duration,buffer.duration-offset);
   if(!Number.isFinite(offset)||offset<0||!Number.isFinite(duration)||duration<=0){current.started=-1;current.elapsed=0;return;}
   try{
    const node=context.createBufferSource();source=node;node.buffer=buffer;
    gain=context.createGain();gain.gain.value=0;
    if(context.createStereoPanner){pan=context.createStereoPanner();node.connect(gain).connect(pan).connect(context.destination);}
    else node.connect(gain).connect(context.destination);
    current.started=context.currentTime;current.duration=duration;current.audible=true;
    node.start(0,offset,duration);
    node.onended=()=>{if(token===activeSerial)stop();};
    diagnostic("playing");
   }catch{current.started=-1;current.elapsed=0;current.audible=false;diagnostic("subtitles");}
  }).catch(()=>{if(token===activeSerial&&current){current.started=-1;current.elapsed=0;}});
  return true;
 }
 function update(dt,player,blocked=false,az=0){
  if(!current)return false;
  const pos=current.position;
  if(blocked||(pos&&player&&Math.hypot(pos.x-player.x,pos.y-player.y,pos.z-player.z)>13)){stop();return false;}
  current.elapsed+=Math.max(0,Math.min(dt||0,.5));
  let t=0,amount=0;
  if(current.audible&&context){
   t=Math.max(0,context.currentTime-current.started);
   if(t>=current.duration){stop();return false;}
   amount=voiceEnvelope(current.entry,t);diagnostic("playing",t);
   if(gain){
    const spatial=pos&&player?voiceSpatial(pos,player,az,1.5,10):{level:1,pan:0};
    const level=volume()*spatial.level;
    gain.gain.setTargetAtTime(level,context.currentTime,.18);
    if(canvas?.dataset)canvas.dataset.npcVoiceVolume=level.toFixed(4);
    pan?.pan.setTargetAtTime(spatial.pan,context.currentTime,.18);
   }
  }else{
   if(current.started===null&&current.elapsed>5){current.started=-1;current.elapsed=0;diagnostic("subtitles");}
   if(current.started===-1&&current.elapsed>(current.entry?.duration||5)){stop();return false;}
  }
  ui.npcSpeech={speaker:current.speaker,amount};
  return true;
 }
 return {unlock,speak,update,stop,get ready(){return !!decoded;},get active(){return !!current;},get speaker(){return current?.speaker||null;}};
}
