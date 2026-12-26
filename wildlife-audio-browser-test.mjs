
import { spawn } from "node:child_process";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const profile=resolve("backup","audio-browser-"+Date.now());
await mkdir(profile,{recursive:true});
const chrome=spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",["--headless=new","--no-first-run","--no-default-browser-check","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{windowsHide:true,stdio:"ignore"});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let port;for(let i=0;i<100&&!port;i++){try{port=(await readFile(resolve(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0]}catch{await sleep(200)}}
 if(!port)throw Error("Browser debug port unavailable");const pages=await(await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 ws=new WebSocket(pages.find(p=>p.type==="page").webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});let serial=0;const pending=new Map();
 ws.onmessage=({data})=>{const m=JSON.parse(data);const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}};
 const call=(method,params={})=>new Promise((res,rej)=>{const id=++serial;pending.set(id,{resolve:res,reject:rej});ws.send(JSON.stringify({id,method,params}))});
 const manifest=JSON.parse(await readFile("wildlife-audio.json","utf8")),results=[];
 for(const {file} of manifest){const b64=(await readFile("public/wildlife-audio/"+file)).toString("base64");
 const expr="(async()=>{const c=new AudioContext();const b=Uint8Array.from(atob("+JSON.stringify(b64)+"),c=>c.charCodeAt(0));const audio=await c.decodeAudioData(b.buffer);const d=audio.duration;const chans=audio.numberOfChannels;await c.close();return {duration:d,channels:chans}})()";
 const r=await call("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true});
 if(r.exceptionDetails||!r.result?.value?.duration)throw Error(file+":"+JSON.stringify(r.exceptionDetails||r.result));
 results.push({file,...r.result.value});}
 console.log(JSON.stringify({profile,results},null,2));
} finally {ws?.close();chrome.kill();}
