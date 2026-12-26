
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
 await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.quality="${process.env.TEST_QUALITY||3}";if("${process.env.TEST_MODE||""}")localStorage.renderResolution="${process.env.TEST_MODE||""}";window.__perf={start:performance.now(),frames:[],ready:0,decoded:[]};const orig=AudioContext.prototype.decodeAudioData;AudioContext.prototype.decodeAudioData=function(b,...args){return orig.call(this,b,...args).then(r=>{window.__perf.decoded.push(r.duration);return r;});};let last=0;function sample(t){if(document.getElementById('weather'))document.getElementById('weather').selectedIndex=6;if(document.getElementById('load')?.hidden){if(!window.__perf.ready)window.__perf.ready=t;window.dispatchEvent(new KeyboardEvent("keydown",{code:"Enter"})); if(last&&window.__perf.frames.length<1200)window.__perf.frames.push(t-last);last=t;}requestAnimationFrame(sample);}requestAnimationFrame(sample);`});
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
 await sleep(900);
 await call("Input.dispatchKeyEvent",{type:"keyDown",key:"w",code:"KeyW",windowsVirtualKeyCode:87});
 await sleep(1600);
 const walk=await call("Page.captureScreenshot",{format:"png",fromSurface:true});
 await (await import("node:fs/promises")).writeFile(resolve("backup","ecosystem-rain-walking.png"),Buffer.from(walk.data,"base64"));
 await call("Input.dispatchKeyEvent",{type:"keyUp",key:"w",code:"KeyW",windowsVirtualKeyCode:87});
 await sleep(1300);
 const audioDecoded=await evaluate("window.__perf?.decoded");console.log("Animal audio decoded",JSON.stringify(audioDecoded));
 const layout=await evaluate(`(()=>{const a=document.querySelector('#mission-card').getBoundingClientRect(),b=document.querySelector('#kit').getBoundingClientRect();return {missionVisible:a.width>0,inventoryVisible:b.width>0,overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}})()`);console.log(JSON.stringify({layout}));
 const res=await evaluate(`({viewport:[innerWidth,innerHeight],buffer:[document.querySelector('canvas').width,document.querySelector('canvas').height],render:document.querySelector('#renderStatus')?.textContent||null,quality:localStorage.quality})`);console.log('Resolution',JSON.stringify(res));
 const shot=await call('Page.captureScreenshot',{format:'png',fromSurface:true});
 try { await (await import('node:fs/promises')).writeFile(resolve('backup',process.env.SHOT||'ultra-browser.jpg'),Buffer.from(shot.data,'base64')); } catch(e){ console.log('Screenshot could not be saved:',e.code); }
 console.log(JSON.stringify({renderInfo},null,2));

 console.log(JSON.stringify({file,result,errors},null,2));if(!result?.hidden||errors.length||audioDecoded.length!==7)process.exitCode=1;
} finally {ws?.close();chrome.kill();}

