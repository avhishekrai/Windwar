import assert from "node:assert/strict";
import * as T from "three";
import {patchWetClothing,updateSoak} from "./src/wetClothing.js";
globalThis.document={getElementById:()=>null};T.TextureLoader.prototype.load=function(u,onLoad){const t=new T.Texture();onLoad?.(t);return t;};
const {precipitation}=await import("./src/weatherEffects.js");
const {clock,rainStrength}=await import("./src/material.js");
const scene=new T.Scene(),p=new T.Vector3(20,5,20);let applied=[],covered=false;
const world={scene,sample:()=>({h:4.9}),campCovered:()=>covered};
const hero={visual:{setWetness:(...args)=>applied=args},boneByName:{head:new T.Object3D()}};
const update=precipitation(world,hero,3),state={swim:false};
const rain=scene.getObjectByName("Soft tapered rain particles");assert(rain?.isMesh&&rain.geometry.isInstancedBufferGeometry);
for(let j=0;j<240;j++){clock.value+=1/60;update(p,state,1,1/60,false)}
assert(rain.visible&&rain.geometry.instanceCount===4800);assert(applied[0]>.8);
for(const a of Object.values(rain.geometry.attributes)){assert(a.array.every(Number.isFinite))}
assert(rain.material.fragmentShader.includes("exp(-x*x*5.2)"));
covered=true;clock.value+=1;update(p,state,1,1,false);assert(applied[0]<.86);assert(rain.geometry.instanceCount<4800);
clock.value+=1;update(p,state,0,1,false);assert(!rain.visible&&rainStrength.value===0);
const mock={uniforms:{},vertexShader:"#include <begin_vertex>",fragmentShader:"#include <color_fragment>\n#include <roughnessmap_fragment>"};
patchWetClothing(mock,{value:0},{value:0},{value:0},{value:0},0);
assert(!mock.fragmentShader.includes("beadGrid"));assert(mock.fragmentShader.includes("wetRoughness"));assert(mock.fragmentShader.includes("warmSkin"));
console.log("Verified instanced rain density, finite particle geometry, gradual soaking and sheltered drying, clear weather and material shader.");
