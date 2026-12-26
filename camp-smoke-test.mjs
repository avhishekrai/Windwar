import assert from "node:assert/strict";
import * as T from "three";
globalThis.document={getElementById:()=>null};T.TextureLoader.prototype.load=function(u,onLoad){const t=new T.Texture();onLoad?.(t);return t;};
const {makeFire}=await import("./src/campfire.js");
const {wind}=await import("./src/material.js");
const scene=new T.Scene(),fire=makeFire(scene,{x:7,y:10,z:14});
const smoke=scene.getObjectByName("Soft rolling campfire smoke"),g=smoke.geometry;
assert(smoke.material.transparent&&smoke.material.depthTest&&!smoke.material.depthWrite);
assert.equal(g.instanceCount,0);
wind.value=.4;
for(let i=1;i<=300;i++)fire.update(i/60,true,false);
assert(g.instanceCount>20&&g.instanceCount<=40);
const n=g.instanceCount,center=g.getAttribute("puffCenter"),age=g.getAttribute("puffAge"),look=g.getAttribute("puffLook");
let young=0,old=0,ycount=0,ocount=0;
for(let i=0;i<n;i++){
 assert(Number.isFinite(center.getX(i))&&Number.isFinite(center.getY(i))&&Number.isFinite(center.getZ(i)));
 assert(look.getX(i)>0&&look.getY(i)>=0&&look.getY(i)<.4);
 if(age.getX(i)<.25){young+=look.getX(i);ycount++;}
 if(age.getX(i)>.6){old+=look.getX(i);ocount++;}
}
assert(ycount&&ocount&&old/ocount>young/ycount*1.8);
wind.value=2;
for(let i=301;i<=660;i++)fire.update(i/60,true,false);
assert(Math.max(...Array.from({length:g.instanceCount},(_,i)=>center.getX(i)))>1.8);
for(let i=661;i<=690;i++)fire.update(i/60,false,false);
assert(smoke.visible&&g.instanceCount>0);
for(let i=691;i<=1020;i++)fire.update(i/60,false,false);
assert(!smoke.visible&&g.instanceCount===0);
for(let i=1021;i<=1150;i++)fire.update(i/60,true,false);
assert(smoke.visible&&g.instanceCount>0);
const tex=smoke.material.uniforms.densityMap.value.image.data;
assert(tex.some((v,i)=>i%4===3&&v>100)&&tex.some((v,i)=>i%4===3&&v===0));
console.log("Verified one batched soft smoke plume, generated feathered billow texture, expanding particles, strong-wind drift, gradual extinction, relight.");
