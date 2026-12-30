import assert from "node:assert/strict";
import * as T from "three";
import {wind,windDirection,rainStrength} from "./src/weatherUniforms.js";
import {hairMotion} from "./src/hairMotion.js";
import {waterfallExposure} from "./src/waterfallImpact.js";
import {updateSoak} from "./src/wetClothing.js";
import {impactSpray} from "./src/impactSpray.js";
function run(fps,rain=false,walk=0,covered=false){
  const actor=new T.Group(),head=new T.Group(),cap=new T.MeshStandardMaterial();
  actor.add(head);
  const tick=hairMotion(actor,head,null,{cap});
  rainStrength.value=rain?1:0;
  let tip;
  for(let i=0;i<fps*3;i++){
    actor.position.z+=walk/fps;
    tip=tick(1/fps,{covered});
  }
  const result=tip.clone();
  const tint=cap.color.r;
  for(let i=0;i<fps;i++)tick(1/fps,{covered:true});
  assert.ok(tip.length()<.001);
  assert.ok(!rain||covered||cap.color.r>tint);
  return {result,tint};
}
windDirection.value.set(1,0);wind.value=2;
const dry=run(60),wet=run(60,true);
assert.ok(dry.result.x>.008 && wet.result.x<dry.result.x*.5);
assert.ok(wet.tint<.7 && dry.tint===1);
assert.ok(run(30).result.distanceTo(run(120).result)<.001);
assert.equal(run(60,true,0,true).result.length(),0);
assert.ok(run(60,false,5,true).result.z<run(60,false,1,true).result.z);
const spray=impactSpray({value:0},{value:1},new T.Texture(),1);
assert.equal(spray.geometry.instanceCount,spray.geometry.attributes.seed.count);
assert.equal(spray.material.uniforms.dir,windDirection);
assert.ok(spray.material.transparent&&!spray.material.depthWrite);
assert.match(spray.material.fragmentShader,/mask\*mask/);
const ledge={x:-155,z:-297,y:2.06};
const exposure=waterfallExposure(ledge,0);
assert.ok(exposure>.95);
// The upper curtain curves toward the cliff. Only the stream itself soaks at this height.
assert.ok(waterfallExposure({...ledge,y:34},0)>.9);
assert.equal(waterfallExposure({...ledge,y:34,z:-289},0),0);
assert.equal(waterfallExposure({...ledge,z:-250},0),0);
const downwind=waterfallExposure({x:-142,y:1,z:-289},0);
windDirection.value.set(-1,0);
assert.ok(downwind>waterfallExposure({x:-142,y:1,z:-289},0));
let wetness={body:0,bottom:0};
for(let i=0;i<120;i++)wetness=updateSoak(wetness,0,0,false,1/60,false,exposure);
assert.ok(wetness.body>.94 && wetness.bottom>.9);
assert.ok(updateSoak(wetness,0,0,false,1).body<wetness.body);
assert.equal(updateSoak({body:0,bottom:0},0,0,false,1,true,exposure).body,0);
console.log("Hair movement, rain damping, drying, shelter, frame rates and soft spray passed.");