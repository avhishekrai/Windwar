import {spawnSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {analyzeSpeech} from "./src/speechFeatures.js";
const files=["nims-quote.mp3",...Array.from({length:14},(_,i)=>"nims-story-"+i+".m4a")];
const clips=files.map(name=>{
 const result=spawnSync("ffmpeg",["-v","error","-i","public/"+name,"-ac","1","-ar","16000","-f","f32le","pipe:1"],{maxBuffer:16000000});
 if(result.status!==0)throw Error(result.stderr.toString());
 const b=result.stdout,pcm=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 return analyzeSpeech(pcm,16000);
});
writeFileSync("src/nimsSpeechData.js","// Recorded clip features sampled at 40 Hz (mouth, rounding, spread, emphasis).\nexport const nimsSpeechData="+JSON.stringify(clips)+";\n");
console.log("Analyzed",clips.length,"dialogues;",clips.reduce((s,c)=>s+c.length,0),"frames");
