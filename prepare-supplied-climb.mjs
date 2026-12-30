import fs from "node:fs";
import {createHash} from "node:crypto";
import * as T from "three";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
globalThis.window={URL,innerWidth:1000,innerHeight:700};
T.TextureLoader.prototype.load=()=>new T.Texture();
const file="Climbing To Top.fbx",raw=fs.readFileSync(file);
const root=new FBXLoader().parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),"");
const clip=root.animations[0];if(!clip)throw Error("Supplied FBX has no animation");
const boneNames=["Hips","Spine","Spine1","Spine2","Neck","Head","LeftShoulder","RightShoulder","LeftArm","RightArm","LeftForeArm","RightForeArm","LeftHand","RightHand","LeftUpLeg","RightUpLeg","LeftLeg","RightLeg","LeftFoot","RightFoot","LeftToeBase","RightToeBase"].map(n=>"mixamorig"+n);
const fingers=clip.tracks.map(t=>t.name.split(".")[0]).filter(n=>/Hand(Thumb|Index|Middle|Ring|Pinky)[123]$/.test(n));
const all=boneNames,bones=all.map(n=>root.getObjectByName(n));
if(bones.some(b=>!b))throw Error("Missing source Mixamo joint");
const mixer=new T.AnimationMixer(root),action=mixer.clipAction(clip).setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
const frames=[],n=Math.round(clip.duration*30)+1,round=x=>Math.round(x*1e6)/1e6;
for(let i=0;i<n;i++){
 const time=clip.duration*i/(n-1);
 mixer.setTime(time);root.updateMatrixWorld(true);
 const rotations=bones.map((b,j)=>(j<boneNames.length?b.getWorldQuaternion(new T.Quaternion()):b.quaternion).toArray().map(round));
 const hip=bones[0].getWorldPosition(new T.Vector3()).toArray().map(round);
 const foot=Math.min(root.getObjectByName("mixamorigLeftFoot").getWorldPosition(new T.Vector3()).y,root.getObjectByName("mixamorigRightFoot").getWorldPosition(new T.Vector3()).y);
 const points=[12,13,18,19].map(k=>bones[k].getWorldPosition(new T.Vector3()).toArray().map((v,i)=>Math.round((v-hip[i])*10)));
 frames.push({hip:hip.map(x=>Math.round(x*10)),points,rotations:rotations.map(q=>q.map(x=>Math.round(x*32767)))});
}
const data={source:file,sha256:createHash("sha256").update(raw).digest("hex"),sourceDuration:clip.duration,worldNames:boneNames,frames};
fs.writeFileSync("src/suppliedClimbData.js","// Sampled from the user's original Climbing To Top.fbx, quantized world rotations and relative hand/ankle paths.\nexport const suppliedClimbData="+JSON.stringify(data)+";\n");
console.log("Sampled supplied animation",file,{duration:clip.duration,frames:n,bodyJoints:boneNames.length,sha256:data.sha256});
