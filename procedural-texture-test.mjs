import assert from "node:assert/strict";
import * as T from "three";
import {proceduralKinds,generateSurface,proceduralTexture,surfaceField} from "./src/proceduralTextures.js";
import {houseMaterial,setHouseMaps} from "./src/houseMaterials.js";
const hashes=[];
for(const kind of proceduralKinds){
  const a=generateSurface(kind,64),b=generateSurface(kind,64);
  assert.deepEqual(a.rgba,b.rgba);
  for(let i=0;i<17;i++){
    const v=i/17;
    for(const [a,b] of [[surfaceField(kind,0,v),surfaceField(kind,1,v)],[surfaceField(kind,v,0),surfaceField(kind,v,1)]])
      a.forEach((x,j)=>assert.ok(Math.abs(x-b[j])<1e-8,"not seamless "+kind));
  }
  assert.ok(new Set(a.rgba.filter((_,i)=>i%4===0)).size>12,"albedo variation");
  assert.ok(new Set(a.rgba.filter((_,i)=>i%4===1)).size>8,"roughness/gravel variation");
  assert.ok(a.rgba.some((v,i)=>i%4===2&&Math.abs(v-128)>10),"micro relief");
  const tex=proceduralTexture(kind,64);
  assert.equal(tex,proceduralTexture(kind,64));assert.equal(tex.colorSpace,T.NoColorSpace);
  assert.equal(tex.wrapS,T.RepeatWrapping);assert.equal(tex.generateMipmaps,true);
  hashes.push(a.rgba.join(","));
}
assert.equal(new Set(hashes).size,5);
const scan=new T.Texture();
setHouseMaps(Array.from({length:4},()=>({map:scan,normalMap:scan,roughnessMap:scan,aoMap:scan})));
const mats=houseMaterial();
for(let i=0;i<4;i++){
 const m=mats[i],s={fragmentShader:T.ShaderLib.standard.fragmentShader,vertexShader:T.ShaderLib.standard.vertexShader,uniforms:{}};
 m.onBeforeCompile(s);
 assert.equal(m.map,scan,"preserve original photographic material");
 assert.equal(s.uniforms.proceduralDetail.value.userData.proceduralSurface,m.name);
 assert.match(s.fragmentShader,/finishDetail=texture2D/);
 assert.match(s.fragmentShader,/roughnessFactor=mix\(roughnessFactor,finishDetail.g/);
 assert.match(s.fragmentShader,/normal=normalize\(normal\+tbn\*vec3/);
 assert.match(s.fragmentShader,/snowCoating/);
}
assert.equal(mats[4].userData.proceduralFinish,undefined,"plain trim and windows unchanged");
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({})})};
T.TextureLoader.prototype.load=function(_,onLoad){let t=new T.Texture();queueMicrotask(()=>onLoad?.(t));return t};
const {groundMaterial}=await import("./src/material.js");
for(const far of [false,true]){
 const m=groundMaterial(far,3),s={fragmentShader:T.ShaderLib.standard.fragmentShader,vertexShader:T.ShaderLib.standard.vertexShader,uniforms:{}};
 m.onBeforeCompile(s);
 assert.equal(s.uniforms.grit.value.userData.proceduralSurface,"terrain");
 assert.match(s.fragmentShader,/snowCoating/);assert.match(s.fragmentShader,/scorchAt/);
 if(!far)assert.match(s.fragmentShader,/scanned\*=clamp/);
}
console.log("Five seamless deterministic procedural surfaces, differentiated albedo/roughness/normal data, source PBR preservation, terrain integration, snow and fire layers verified.");
