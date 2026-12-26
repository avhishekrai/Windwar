import fs from "node:fs";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

// Optional authoring step. The checked-in game asset builds without FFmpeg.
const raw=fs.readFileSync("abandoned_city_street_for_games.glb");
const end=20+raw.readUInt32LE(12);
const model=JSON.parse(raw.subarray(20,end));
const bin=raw.subarray(end+8);
const chunks=[bin.subarray(0,model.bufferViews[4].byteOffset)];
let offset=chunks[0].length;
assert.equal(model.images.length,8);
for(const [i,image] of model.images.entries()){
 const view=model.bufferViews[image.bufferView];
 assert.equal(image.bufferView,4+i);
 const original=bin.subarray(view.byteOffset,view.byteOffset+view.byteLength);
 const png=i===5;
 const width=Number(process.argv[2]||1024);
 const edge=png||i===7?512:width;
 const args=["-v","error","-i","pipe:0","-vf","scale='min("+edge+",iw)':-2:flags=lanczos","-frames:v","1","-c:v",png?"png":"mjpeg","-pix_fmt",png?"rgba":"yuvj444p","-q:v","4","-f","image2pipe","pipe:1"];
 const result=spawnSync("ffmpeg",args,{input:original,maxBuffer:16*1024*1024,windowsHide:true});
 if(result.status!==0)throw Error(result.error||result.stderr.toString());
 const bytes=result.stdout;
 assert(bytes.length>256);
 image.mimeType=png?"image/png":"image/jpeg";
 view.byteOffset=offset;view.byteLength=bytes.length;
 const pad=Buffer.alloc((-bytes.length)&3);
 chunks.push(bytes,pad);offset+=bytes.length+pad.length;
 console.log(i,bytes.length);
}
model.buffers[0].byteLength=offset;
const data=Buffer.from(JSON.stringify(model));
const json=Buffer.concat([data,Buffer.alloc((-data.length)&3,32)]);
const head=Buffer.from(raw.subarray(0,20)),body=Buffer.alloc(8);
head.writeUInt32LE(28+json.length+offset,8);head.writeUInt32LE(json.length,12);
body.writeUInt32LE(offset);body.writeUInt32LE(0x004e4942,4);
const file=Buffer.concat([head,json,body,...chunks]);
console.log("Old Quarter GLB bytes",file.length);
fs.writeFileSync("old-quarter.glb",file);
