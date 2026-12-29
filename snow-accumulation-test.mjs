import assert from "node:assert/strict";
import * as T from "three";
import {
 advanceSnowDepth,snowfallDepth,updateSnow,snowDepthFor,snowLiftAt,snowSurface,snowLayerGLSL
} from "./src/snowAccumulation.js";
let depth=0;
const snowfall={alpine:true,height:12,weather:.98,gust:0,day:.7,dt:1/30};
for(let i=0;i<6*30;i++)depth=advanceSnowDepth(depth,snowfall);
assert(depth>.04&&depth<.08,"new snowfall should build visible patches gradually");
const early=depth;
for(let i=0;i<40*30;i++)depth=advanceSnowDepth(depth,snowfall);
assert(depth>early&&depth<=.2,"snow reaches a capped depth");
let lower=depth,upper=depth;
for(let i=0;i<20*30;i++){
  lower=advanceSnowDepth(lower,{...snowfall,height:12,day:1,weather:0});
  upper=advanceSnowDepth(upper,{...snowfall,height:190,day:1,weather:0});
}
assert(lower<depth&&upper>lower+.02,"sunlit lower slopes melt more quickly");
assert.equal(advanceSnowDepth(0,{...snowfall,alpine:false,height:30}),0,"no snow deposition from lowland rain");
assert.equal(advanceSnowDepth(.1,{...snowfall,dt:0}),.1,"photo/paused tick is stable");
const world={alpineTrek:true},alpine={x:1018,y:12,z:-155},lowland={x:0,y:31,z:0};
snowfallDepth.value.set(0,0);
for(let i=0;i<10*30;i++)updateSnow(world,alpine,.98,0,1,1/30);
assert(world.snowDepth>.08&&world.snowCover>0);
const stable=world.snowDepth;
world.alpineTrek=false;
for(let i=0;i<10*30;i++)updateSnow(world,lowland,1,0,1,1/30);
assert.equal(world.snowDepth,0);
assert.equal(snowDepthFor(alpine),stable,"returning to alpine preserves deposited layer");
assert.equal(snowLiftAt({...alpine,y:-1}),0,"water is not raised");
assert.equal(snowLiftAt(alpine,.2),0,"steep surfaces do not retain piled snow");
assert(snowLiftAt(alpine)>=stable*.84&&snowLiftAt(alpine)<=stable,"ground receives nearly the full deposited depth");
snowfallDepth.value.x=.2;
assert(snowLiftAt(alpine)>=.168&&snowLiftAt(alpine)<=.2,"a 20 cm snowpack is visibly boot-deep rather than a thin paint layer");
// Shader patch is applied once, uses one shared persistent snow uniform, and
// respects both instance transforms and world-space normal for rock/roof caps.
const mat=snowSurface(new T.MeshStandardMaterial());
let shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
const key=mat.customProgramCacheKey();
assert.equal(snowSurface(mat).customProgramCacheKey(),key);
mat.onBeforeCompile(shader);
assert.equal(shader.uniforms.snowfallDepth,snowfallDepth);
assert(shader.vertexShader.includes("snowPosition=instanceMatrix*snowPosition"));
assert(shader.vertexShader.includes("vec4(transformedNormal,0.)*viewMatrix"));
assert(shader.fragmentShader.includes("snowCoating(snowWorld,snowUp"));
assert(shader.fragmentShader.includes("roughnessFactor=mix"));
assert(snowLayerGLSL.includes("smoothstep(.1,.3,p.y)"));
globalThis.document={getElementById:()=>null};
T.TextureLoader.prototype.load=function(u,onLoad){const t=new T.Texture();onLoad?.(t);return t;};
const {groundMaterial}=await import("./src/material.js");
const {houseMaterial}=await import("./src/houseMaterials.js");
const {rockMaterial}=await import("./src/textures.js");
for(const ground of [groundMaterial(false,3),groundMaterial(true,1)]){
  shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  ground.onBeforeCompile(shader);
  assert.equal(shader.uniforms.snowfallDepth,snowfallDepth);
  assert(shader.vertexShader.includes("transformed.y+=snowSurfaceLift(loc,axis.y)"));
  assert(shader.fragmentShader.includes("diffuseColor.rgb=mix(diffuseColor.rgb,freshSnow,depositSnow)"));
}
assert(houseMaterial().every(m=>m.userData.accumulatedSnow));
assert(rockMaterial(0xffffff).userData.accumulatedSnow);
snowfallDepth.value.set(0,0);
console.log("Snow accumulation: gradual drift patches, capped depth, sunny melt, mountain/valley separation, water exclusion, terrain displacement, instanced rock and roof material patches verified.");

import fs from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).replace(/^\//,""));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const {plantFeet}=await import("./src/footing.js");
const hero=await loadHero(), p=hero.root.position.set(1018,12,-155), flat={sample:()=>({h:12,slope:0})};
const boot=hero.visual.mesh,vertices=[],v=new T.Vector3();
for(let i=0;i<boot.geometry.attributes.position.count;i+=8)if(boot.geometry.attributes.position.getY(i)<.16)vertices.push(i);
snowfallDepth.value.x=.2;
const surfaceLift=snowLiftAt(p);
for(let t=0;t<100;t++){hero.animate("idle",1/60);plantFeet(hero,flat,{dt:1/60,moving:false,clip:"idle"});hero.syncVisual();}
let idleMin=Infinity;
for(const i of vertices){boot.getVertexPosition(i,v).applyMatrix4(boot.matrixWorld);idleMin=Math.min(idleMin,v.y-p.y);}
assert(idleMin>-.02&&surfaceLift-idleMin>.14,"standing boot visibly immersed without penetrating the firm ground");
let clearance=-Infinity,plant=Infinity,angles=0,prev=[];
for(let t=0;t<120;t++){
 hero.animate("walk",1/60);plantFeet(hero,flat,{dt:1/60,moving:true,clip:"walk"});hero.syncVisual();
 let lows=[Infinity,Infinity];
 for(const i of vertices){boot.getVertexPosition(i,v).applyMatrix4(boot.matrixWorld);let side=v.x<p.x?0:1;lows[side]=Math.min(lows[side],v.y-p.y);}
 clearance=Math.max(clearance,...lows);plant=Math.min(plant,...lows);
 const q=["thigh_l","calf_l","foot_l","thigh_r","calf_r","foot_r"].map(k=>hero.boneByName[k].quaternion.clone());
 if(prev.length)angles=Math.max(angles,...q.map((v,i)=>v.angleTo(prev[i])));prev=q;
}
assert(clearance>surfaceLift+.015,"swing boot rises above deep powder");
assert(plant>-.02&&plant<.035,"planted boot sinks into snow, not below soil");
assert(angles<.85,"deep-powder gait preserves continuous leg motion");
const bytes=fs.readFileSync("public/nims.glb");
const {scene:guide,animations}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
guide.position.copy(p);guide.scale.setScalar(.00945);
const climber=guide.getObjectByProperty("isSkinnedMesh",true),mixer=new T.AnimationMixer(guide);
mixer.clipAction(animations[0]).play();
let guideMin=Infinity,guideMax=-Infinity;
for(let t=0;t<60;t++){
 mixer.update(1/60);guide.updateMatrixWorld(true);let min=Infinity;
 for(let i=0;i<climber.geometry.attributes.position.count;i+=7){climber.getVertexPosition(i,v).applyMatrix4(climber.matrixWorld);min=Math.min(min,v.y-p.y);}
 guideMin=Math.min(guideMin,min);guideMax=Math.max(guideMax,min);
}
assert(guideMin>-.02&&surfaceLift-guideMax>.10,"Nims' walking feet also embed in the same snow surface");
console.log("Actual model boot contact (m):",{surfaceLift,idleMin,clearance,plant,angles,guideMin,guideMax});
snowfallDepth.value.set(0,0);