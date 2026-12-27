
import {speechEnvelope} from "./opening.js";
// HTML audio uses the trusted Begin click to comply with browser autoplay
// restrictions. Every URL is literal for the offline standalone packager.
export function createStorySound(slider){
 if(typeof Audio==="undefined")return null;
 const paths=["/intro-score.mp3","/intro-kiran-1.mp3","/intro-kiran-2.mp3","/intro-kiran-3.mp3","/home-aama.mp3","/home-kiran.mp3"];
 const bank=new Map(paths.map(path=>{
  const node=new Audio(path);node.preload="metadata";return [path,node]
 }));
 let score=null,voice=null,spoken=null,active=null,paused=false,utterance=null,failed=new Set;
 const gain=()=>Math.min(1,Math.max(0,Number(slider?.value??.42)));
 function reset(node){if(!node)return;node.pause();try{node.currentTime=0}catch{}}
 function cancelSpeech(){if(utterance&&globalThis.speechSynthesis)globalThis.speechSynthesis.cancel();utterance=null}
 function fallback(cue){
  if(utterance||!cue||typeof SpeechSynthesisUtterance==="undefined"||!globalThis.speechSynthesis)return;
  const v=globalThis.speechSynthesis.getVoices().find(v=>/^ne(?:-|$)/i.test(v.lang));
  if(!v)return; // Never substitute a Hindi or English pronunciation for Nepali.
  utterance=new SpeechSynthesisUtterance(cue.ne);utterance.voice=v;utterance.lang="ne-NP";
  utterance.rate=.90;utterance.volume=gain();
  speechSynthesis.speak(utterance);
 }
 function stop(){reset(voice);reset(score);cancelSpeech();active=score=voice=spoken=null;paused=false}
 function start(scene){
  stop();active=scene;score=bank.get(scene.score);
  if(score){score.volume=gain()*.27;score.play().catch(()=>{})}
 }
 function playCue(cue,t){
  reset(voice);cancelSpeech();voice=null;spoken=cue;
  if(!cue)return;
  const node=bank.get(cue.voice);
  if(!node||failed.has(cue.voice)){fallback(cue);return}
  voice=node;voice.volume=gain();
  const offset=Math.max(0,t-cue.at);
  try{if(offset>.15&&Number.isFinite(node.duration))node.currentTime=Math.min(offset,Math.max(0,node.duration-.05))}catch{}
  node.play().catch(()=>{if(active&&spoken===cue){failed.add(cue.voice);fallback(cue)}});
 }
 function update(cue,t){
  if(!active)return 0;
  if(score)score.volume=gain()*(cue?.15:.27);
  if(cue!==spoken)playCue(cue,t);
  if(voice)voice.volume=gain();
  if(!cue||paused)return 0;
  if(voice&&!voice.paused&&!voice.ended)return speechEnvelope(cue.at+voice.currentTime,cue);
  if(utterance||!voice)return speechEnvelope(t,cue);
  return 0;
 }
 function pause(v){
  paused=v;if(!active)return;
  if(v){score?.pause();voice?.pause();if(utterance)speechSynthesis.pause()}
  else {score?.play().catch(()=>{});if(voice&&!voice.ended)voice.play().catch(()=>{});if(utterance)speechSynthesis.resume()}
 }
 // Audio errors can happen even for a local standalone file; don't interrupt
 // the scene or lose the subtitles. Only use Nepali speech if installed.
 for(const [path,node] of bank)node.addEventListener("error",()=>{failed.add(path);if(active&&voice===node&&spoken)fallback(spoken)});
 return {start,update,stop,pause};
}
