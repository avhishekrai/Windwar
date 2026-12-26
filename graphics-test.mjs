import assert from "node:assert/strict";
import * as T from "three";
import {flowMap, displacementMap} from "./src/renderMaps.js";
import {pipeline} from "./src/post.js";
import {readFileSync} from "node:fs";
const flow=flowMap(), height=displacementMap();
for(const t of [flow,height]) {
  assert.ok(t.isDataTexture);
  assert.equal(t.image.data.length,t.image.width*t.image.height*4);
  assert.ok(new Set(t.image.data).size>10);
}
assert.ok(flow.image.data.some((c,i)=>i%4===0 && c!==flow.image.data[i+1]),"flow must have distinct directions");
const camera=new T.PerspectiveCamera(56,16/9,.075,4200);
camera.updateMatrixWorld(true);
const scene=new T.Scene(), sun=new T.Vector3(0,.18,-.9).normalize();
const renders=[],targets=[];
let target=null;
const renderer={
  extensions:{has:()=>true},getDrawingBufferSize:(v)=>v.set(1920,1080),
  getRenderTarget:()=>target,setRenderTarget:(t)=>{target=t; targets.push(t)},
  render:(obj)=>renders.push({obj,material:obj.material, target})
};
pipeline(renderer,scene,camera,0,sun)();
assert.equal(renders.length,1);
renders.length=targets.length=0;
const state={weather:0,under:false}, draw=pipeline(renderer,scene,camera,1,sun,state);
draw();
assert.equal(renders.length,5);
assert.equal(renders[0].target.width,1920);
assert.equal(renders[1].target.width,480);
assert.ok(renders[1].material.uniforms.sunPower.value>0);
assert.equal(renders.at(-1).target,null);
assert.match(renders.at(-1).material.fragmentShader,/occlusion/);
assert.match(renders[1].material.fragmentShader,/rays/);
state.renderScale=.75;state.load=2;draw();assert.equal(renders.at(-5).target.width,1440);assert.equal(renders.at(-1).material.uniforms.budget.value,2);assert.ok(renders.at(-1).material.uniforms.sharpen.value>.14);
state.under=true;
draw();
assert.equal(renders[1].material.uniforms.sunPower.value,0);
const water=readFileSync("src/water.js","utf8");
assert.match(water,/uniform sampler2D flowMap/);
assert.match(water,/getNoise\(pos-current\*phase\)/);
assert.match(readFileSync("src/textures.js","utf8"),/displacementMap: rockHeight/);
console.log("Verified procedural height/flow maps, HDR pass order, quality scaling, sunlight and underwater fallback.");
