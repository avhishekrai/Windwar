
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
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.quality="2";window.__perf={start:performance.now(),frames:[],ready:0};let last=0;function sample(t){if(document.getElementById('load')?.hidden){if(!window.__perf.ready)window.__perf.ready=t; if(last&&window.__perf.frames.length<1200)window.__perf.frames.push(t-last);last=t;}requestAnimationFrame(sample);}requestAnimationFrame(sample);`});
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
 await sleep(1500);

 if(!result?.hidden||errors.length)throw Error("Initial game failed: "+JSON.stringify({result,errors}));
 await evaluate("document.getElementById('menu').click(); document.getElementById('visitBoat').click(); true");
 await sleep(3500);
 let prompt=await evaluate("document.getElementById('prompt').textContent");
 console.log("Near boat prompt:",prompt);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'e',code:'KeyE',windowsVirtualKeyCode:69});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'e',code:'KeyE',windowsVirtualKeyCode:69});
 await sleep(2000);
 prompt=await evaluate("document.getElementById('prompt').textContent");
 console.log("Boarded prompt:",prompt);
 if(!/Row/i.test(prompt))throw Error("Could not board the rowboat");
 const saveShot=async name=>{const s=await call('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});await(await import('node:fs/promises')).writeFile(resolve('backup',name),Buffer.from(s.data,'base64'));};
 await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:500,y:350,deltaX:0,deltaY:-650});
 await sleep(1600);
 await saveShot('high-optimized-rowing-idle.jpg');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 await sleep(2800);
 await saveShot('high-optimized-rowing-forward.jpg');
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 await sleep(800);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
 await sleep(1900);await saveShot('high-optimized-rowing-turn-left.jpg');await call('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD',windowsVirtualKeyCode:68});
 await sleep(1900);await saveShot('high-optimized-rowing-turn-right.jpg');await call('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD',windowsVirtualKeyCode:68});
 console.log("Rowing gameplay errors:",JSON.stringify(errors));

 const layout=await evaluate(`(()=>{const a=document.querySelector('#mission-card').getBoundingClientRect(),b=document.querySelector('#kit').getBoundingClientRect();return {missionVisible:a.width>0,inventoryVisible:b.width>0,overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}})()`);console.log(JSON.stringify({layout}));
 const shot=await call('Page.captureScreenshot',{format:'jpeg',quality:74,fromSurface:true});
 try { await (await import('node:fs/promises')).writeFile(resolve('backup','high-optimized-browser.jpg'),Buffer.from(shot.data,'base64')); } catch(e){ console.log('Screenshot could not be saved:',e.code); }
 console.log(JSON.stringify({renderInfo},null,2));

 console.log(JSON.stringify({file,result,errors},null,2));if(!result?.hidden||errors.length)process.exitCode=1;
} finally {ws?.close();chrome.kill();}

