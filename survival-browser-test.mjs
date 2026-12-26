
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const profile=resolve('backup','perf-browser-'+Date.now());
await mkdir(profile,{recursive:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-first-run','--disk-cache-size=1','--media-cache-size=1','--disable-gpu-shader-disk-cache','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-sync','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1000,700','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],{windowsHide:true,stdio:'ignore'});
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
 await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
 await call('Emulation.setDeviceMetricsOverride',{width:1000,height:700,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.quality="1";localStorage.setItem("windward.camp.1",JSON.stringify({wood:24,stone:12,level:1,bow:1,arrows:12,hides:1,used:{},meat:3,cooked:0,hunted:3,site:{x:0,y:36.1,z:-6.3,angle:0},fire:{x:1.8,y:37.28,z:-.5},fuel:240}));localStorage.setItem("windward.expedition.2",JSON.stringify({completed:["wood","stone","shelter","fire","hunt"],gathered:4,stone:6,rowed:0,introSeen:true}));window.__perf={start:performance.now(),frames:[],ready:0};let last=0;function sample(t){if(document.getElementById('load')?.hidden){if(!window.__perf.ready)window.__perf.ready=t;window.dispatchEvent(new KeyboardEvent("keydown",{code:"Enter"})); if(last&&window.__perf.frames.length<1200)window.__perf.frames.push(t-last);last=t;}requestAnimationFrame(sample);}requestAnimationFrame(sample);`});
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
 const key=async(k,code,vk)=>{await call('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk});await call('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk});};
 const read=()=>evaluate('JSON.parse(localStorage.getItem("windward.camp.1"))');
 const before=await read();console.log("Camp before cooking",before.meat,before.cooked);
 await key('k','KeyK',75);
 let meal=await read();
 for(let i=0;i<25&&meal.cooked<1;i++){await sleep(650);meal=await read();}
 console.log("Cooked from key press",meal.meat,meal.cooked,meal.mealsCooked);
 if(meal.meat!==2||meal.cooked!==1)throw Error("Cooking did not complete in browser");
 const shotFire=await call('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});await(await import('node:fs/promises')).writeFile(resolve('backup','survival-fire-cooked.jpg'),Buffer.from(shotFire.data,'base64'));
 await key('n','KeyN',78);await sleep(900);const eaten=await read();console.log("Eaten from key press",eaten.cooked,eaten.mealsEaten);
 if(eaten.cooked!==0||eaten.mealsEaten!==1)throw Error("Eating did not complete in browser");
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await sleep(1700);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 const layout=await evaluate(`(()=>{const a=document.querySelector('#mission-card').getBoundingClientRect(),b=document.querySelector('#kit').getBoundingClientRect();return {missionVisible:a.width>0,inventoryVisible:b.width>0,overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}})()`);console.log(JSON.stringify({layout}));
 const shot=await call('Page.captureScreenshot',{format:'jpeg',quality:74,fromSurface:true});
 try { await (await import('node:fs/promises')).writeFile(resolve('backup',process.env.SHOT||'ultra-browser.jpg'),Buffer.from(shot.data,'base64')); } catch(e){ console.log('Screenshot could not be saved:',e.code); }
 console.log(JSON.stringify({renderInfo},null,2));

 console.log(JSON.stringify({file,result,errors},null,2));if(!result?.hidden||errors.length)process.exitCode=1;
} finally {ws?.close();chrome.kill();}

