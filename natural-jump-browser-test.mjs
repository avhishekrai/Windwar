
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const profile=resolve('backup','perf-browser-'+Date.now());
await mkdir(profile,{recursive:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--force_high_performance_gpu','--no-first-run','--disk-cache-size=1','--media-cache-size=1','--disable-gpu-shader-disk-cache','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-sync','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1600,900','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],{windowsHide:true,stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try {
 let port;
 for(let i=0;i<100&&!port;i++){try{port=(await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{await sleep(200);}}
 if(!port) throw Error('Browser debug port unavailable');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
 let serial=0;const pending=new Map(),errors=[];
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Runtime.enable');await call('Page.enable');await call('Browser.setDownloadBehavior',{behavior:'deny'});await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.quality="3";localStorage.setItem("windward.camp.1",JSON.stringify({wood:24,stone:12,level:0,bow:1,arrows:12,hides:1,used:{},meat:3,cooked:0,hunted:3,site:{x:0,y:36.1,z:-6.3,angle:0},fire:{x:1.8,y:37.28,z:-.5},fuel:240}));localStorage.setItem("windward.expedition.2",JSON.stringify({completed:["wood","stone","shelter","fire","hunt"],gathered:4,stone:6,rowed:0,introSeen:true}));window.__perf={start:performance.now(),frames:[],ready:0};let last=0;function sample(t){if(document.getElementById('load')?.hidden){if(!window.__perf.ready)window.__perf.ready=t;if(!document.getElementById("cinematic")?.hidden)window.dispatchEvent(new KeyboardEvent("keydown",{code:"Enter"})); if(last&&window.__perf.frames.length<1200)window.__perf.frames.push(t-last);last=t;}requestAnimationFrame(sample);}requestAnimationFrame(sample);`});
 const file=resolve(process.argv[2]||'peak_survival_3d_mountain_climbing_survival_game.html');
 await call('Page.navigate',{url:pathToFileURL(file).href+(process.env.GAME_HASH||'')});
 const start=Date.now(),evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 let state={};
 while(Date.now()-start<90000){await sleep(1500);try{state=await evaluate(`({ready:window.__perf?.ready,frames:window.__perf?.frames?.length,load:document.getElementById('load')?.textContent,hidden:document.getElementById('load')?.hidden,cinematic:document.getElementById('cinematic')?.hidden})`);}catch{}if(state?.ready&&state.frames>=Number(process.env.PERF_FRAMES||100))break;if(errors.length)break;}
 const result=await evaluate(`(()=>{let a=window.__perf?.frames?.slice(-150)||[];let s=[...a].sort((x,y)=>x-y);return {readyMs:window.__perf?.ready,frames:a.length,meanFPS:a.length?1000*a.length/a.reduce((x,y)=>x+y,0):null,p95FrameMs:s[Math.floor(s.length*.95)],load:document.getElementById('load')?.textContent,hidden:document.getElementById('load')?.hidden,cinematic:document.getElementById('cinematic')?.hidden,webgl:!!document.querySelector('canvas')}})()`);

 console.log(JSON.stringify({file,result,errors},null,2));
 const renderInfo=await evaluate(`(()=>{const g=document.querySelector('canvas')?.getContext('webgl2');const e=g?.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):null})()`);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 await sleep(800);






 const shot=async name=>{const img=await call('Page.captureScreenshot',{format:'png',fromSurface:true});await(await import('node:fs/promises')).writeFile(resolve('backup',name+'.png'),Buffer.from(img.data,'base64'));};
 await evaluate(`(()=>{let style=document.createElement("style");style.textContent="#pause {visibility:hidden!important} #pause::backdrop {background:transparent!important}";document.head.append(style);return true;})()`);
 const phase=()=>evaluate('document.querySelector("canvas").dataset.jumpPhase');
 const waitFreeze=async(p,frames=1)=>{
  await evaluate(`(()=>{window.__jumpFrozen=false;let count=0;const watch=()=>{if(document.querySelector("canvas").dataset.jumpPhase===${JSON.stringify(p)}){if(++count>=${frames}){window.__jumpFrozen=true;document.getElementById("menu").click();return;}}else count=0;requestAnimationFrame(watch);};requestAnimationFrame(watch);return true;})()`);
 };
 const awaitFreeze=async()=>{let ready=false;for(let k=0;k<40&&!ready;k++){await sleep(100);ready=await evaluate('window.__jumpFrozen');}if(!ready)throw Error("Jump phase not captured");};
 const jump=async()=>{await call("Input.dispatchKeyEvent",{type:"keyDown",key:" ",code:"Space",windowsVirtualKeyCode:32});await call("Input.dispatchKeyEvent",{type:"keyUp",key:" ",code:"Space",windowsVirtualKeyCode:32});};
 const resume=()=>evaluate('document.getElementById("resume").click()');
 await evaluate('location.hash="#character-portrait-jump-side"');await sleep(350);
 const phases=["jump_prepare","jump_up","jump_loop","jump_down"],observed=[];
 for(let i=0;i<phases.length;i++){
  await waitFreeze(phases[i],i===2?3:1);
  if(i===0)await jump();else await resume();
  await awaitFreeze();observed.push(await phase());await shot("natural-"+phases[i]);
 }
 await resume();await sleep(600);await shot("natural-jump-recovered");
 await evaluate('location.hash="#character-portrait-jump"');await sleep(350);
 await waitFreeze("jump_loop",4);await jump();await awaitFreeze();const front=await phase();await shot("natural-jump-front-air");
 await resume();await sleep(750);
 await evaluate('location.hash="#character-portrait-jump-top"');await sleep(350);
 await waitFreeze("jump_loop",3);await jump();await awaitFreeze();const top=await phase();await shot("natural-jump-overhead");await resume();
 const status=await evaluate('({loaded:document.getElementById("load").hidden,canvas:[document.querySelector("canvas").width,document.querySelector("canvas").height]})');
 console.log(JSON.stringify({observed,front,top,status,renderInfo,errors},null,2));
 if(!status.loaded||errors.length||observed.join(",")!==phases.join(",")||front!=="jump_loop"||top!=="jump_loop")process.exitCode=1;
} finally {ws?.close();chrome.kill();}

