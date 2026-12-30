import assert from "node:assert/strict";
import * as T from "three";
import {river,height} from "./src/land.js";
import {basinVelocity,worldCurrent,buildWorldFlow,createWorldFlow,flowPhase,worldFlowGLSL,FLOW_MAX} from "./src/worldFlow.js";
import {readFileSync} from "node:fs";
const lake=worldCurrent(0,-320,4),riverCurrent=worldCurrent(river(-70),-70,4),fall=worldCurrent(-140,-290,4),glacier=worldCurrent(800,-200,4);
assert.ok(Math.hypot(...lake.slice(0,2))<.3);
assert.ok(riverCurrent[1]<-.7);
assert.ok(fall[0]>.7&&fall[1]>0);
assert.ok(Math.hypot(...glacier.slice(0,2))<.25);
assert.deepEqual(worldCurrent(0,-320,0),[0,0,0]);
assert.ok(Math.hypot(...worldCurrent(0,-320,.12).slice(0,2))<Math.hypot(...lake.slice(0,2))*.2);
const open=worldCurrent(-140,-290,.8),bank=worldCurrent(-140,-290,.8,-1,0);
assert.ok(bank[0]<open[0]*.55,"shore deflects current away from land");
const n=192,oX=0,oZ=-320,depths=new Uint8Array(n*n);
for(let z=0;z<n;z++)for(let x=0;x<n;x++){depths[z*n+x]=x<80?0:Math.round(Math.min(255,(x-80)*.4*26));}
const a=buildWorldFlow(depths,n,oX,oZ,96),b=buildWorldFlow(depths,n,oX,oZ,96);
assert.deepEqual(a,b);assert.equal(a.length,96*96*4);
assert.equal(a[(48*96+10)*4+3],0);
assert.ok(a[(48*96+70)*4+3]>250);
const field=createWorldFlow();
field.publish(depths,n,oX,oZ);
assert.equal(field.ready,1);assert.equal(field.updates,1);assert.equal(field.texture.wrapS,T.ClampToEdgeWrapping);
const land=field.sample(-70,-320),water=field.sample(43,-320);
assert.ok(Math.hypot(...land)<.02&&Math.hypot(...water)>.1);
const offset=field.sample(10000,0);assert.deepEqual(offset,basinVelocity(10000,0));
for(let x=-220;x<=1200;x+=11)for(let z=-1100;z<=50;z+=31){
 const v=basinVelocity(x,z);assert.ok(Math.hypot(...v)<=FLOW_MAX+1e-8);
 assert.ok(flowPhase(x,z)>=0&&flowPhase(x,z)<=1);
}
const waterShader=readFileSync("src/water.js","utf8"),sierra=readFileSync("src/sierraSurface.js","utf8");
assert.match(waterShader,/currentField.publish\(data,N,nx,nz\)/);
assert.match(waterShader,/sampleWorldCurrent\(worldPosition.xz,opticalUV,opticalColumn\)/);
assert.match(sierra,/bent-advection\*phaseB/);
assert.match(worldFlowGLSL,/smoothstep\(.36,.49,edge\)/);
console.log("World current direction, waterfall plume, slow glacial/shore water, bank deflection, RG vector field, deterministic map and Sierra advection verified.");
