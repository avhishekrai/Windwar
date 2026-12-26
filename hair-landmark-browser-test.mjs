
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const profile=resolve('backup','perf-browser-'+Date.now());
await mkdir(profile,{recursive:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--force_high_performance_gpu','--no-first-run','--disk-cache-size=1','--media-cache-size=1','--disable-gpu-shader-disk-cache','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-sync','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1300,800','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],{windowsHide:true,stdio:'ignore'});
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
 await call('Emulation.setDeviceMetricsOverride',{width:1300,height:800,deviceScaleFactor:1,mobile:false});

 const url=pathToFileURL(resolve('backup','hair-'+process.argv[2]+'-landmarks.html')).href;
 await call('Page.navigate',{url});
 let done=false;for(let i=0;i<60;i++){await sleep(300);const r=await call('Runtime.evaluate',{expression:'!!window.done',returnByValue:true});if(r.result.value){done=true;break;}if(errors.length)break;}
 console.log({done,errors});
 const shot=await call('Page.captureScreenshot',{format:'png',fromSurface:true});await(await import('node:fs/promises')).writeFile(resolve('backup','hair-'+process.argv[2]+'-landmarks.png'),Buffer.from(shot.data,'base64'));
 if(!done||errors.length)process.exitCode=1;
} finally {ws?.close();chrome.kill();}
