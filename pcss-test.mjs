import assert from "node:assert/strict";
import * as T from "three";
import {CSM} from "three/addons/csm/CSM.js";
import {applyPCSS,pcssShader,pcssTexelScale,pcssPenumbra} from "./src/pcss.js";
import {readFileSync} from "node:fs";
const camera=new T.PerspectiveCamera(56,16/9,.075,4200);
const csm=new CSM({camera,parent:new T.Scene(),cascades:2,maxFar:145,shadowMapSize:1536,mode:"practical"});
const near=pcssTexelScale(csm.lights[0].shadow.camera,1536,.023);
const far=pcssTexelScale(csm.lights[1].shadow.camera,1536,.023);
assert.ok(near>far&&far>0);
const radii=[0,1,4,10,40].map(m=>pcssPenumbra(.5+m/1999,.5,near,10));
assert.ok(radii[0]===.8&&radii[1]>radii[0]&&radii[2]>radii[1]&&radii[3]>radii[2]&&radii[4]===10);
assert.ok(pcssTexelScale(csm.lights[0].shadow.camera,1536,.045)>near);
for(const q of [0,1,2,3]){
 const s={fragmentShader:T.ShaderLib.standard.fragmentShader};
 const applied=applyPCSS(s,T.ShaderChunk.lights_fragment_begin,q);
 assert.equal(applied,q>=2);
 if(q>=2){
  assert.match(s.fragmentShader,/blockerSum\/blockerCount/);
  assert.match(s.fragmentShader,/gap\*separationScale/);
  assert.match(s.fragmentShader,/windwardPCSS\( directionalShadowMap\[ i \]/);
  assert.match(s.fragmentShader,/getShadow\( spotShadowMap/);
  assert.match(s.fragmentShader,/shouldFadeLastCascade/);
  assert.match(s.fragmentShader,/SHADOWMAP_TYPE_BASIC/);
 }else assert.equal(s.fragmentShader,T.ShaderLib.standard.fragmentShader);
}
assert.match(readFileSync("src/main.js","utf8"),/q>=2 \? T.BasicShadowMap : T.PCFShadowMap/);
assert.match(readFileSync("src/sky.js","utf8"),/applyPCSS\(s,T.ShaderChunk.lights_fragment_begin,q\)/);
console.log("PCSS angular source, blocker distance and penumbra growth:",radii.map(x=>x.toFixed(2)).join(", "),"texels; cascades and lower-quality fallback verified.");
