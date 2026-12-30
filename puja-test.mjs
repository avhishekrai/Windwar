import assert from "node:assert/strict";
import * as T from "three";
import {woodlandReaction} from "./src/woodlandReaction.js";
import {villagePuja} from "./src/villagePuja.js";

const hero={root:new T.Group(),visual:{lookup:{}}};
const camera=new T.PerspectiveCamera(65,1.5,.01,120);
camera.position.set(0,1.6,-2);camera.lookAt(0,1.6,12);
const world={heightAt:()=>0,blocked:()=>false,drumCue:{x:7,z:10}};
const actor=woodlandReaction(hero,world,camera);
for(let n=0;n<15;n++)actor.update(1/60,false);
assert.ok(actor.fx.yaw>.4&&!actor.fx.fear);
world.drumCue=null;
world.forestFigure={position:new T.Vector3(2,0,11),userData:{forestFade:1}};
world.blocked=()=>true;
assert.equal(actor.update(.1,false).fear,0);
world.blocked=()=>false;
world.forestFigure.position.z=-10;
assert.equal(actor.update(.1,false).fear,0);
world.forestFigure.position.z=11;
actor.update(.02,false);
assert.ok(actor.update(.15,false).recoil>.94);
for(let n=0;n<250;n++)actor.update(1/60,false);
assert.equal(actor.fx.fear,0);
assert.equal(actor.update(.05,true).yaw,0);

world.heightAt=()=>30;
const ui={},beats=[],puja=villagePuja(world,ui,{drum(...args){beats.push(args)}},()=>.01);
const p=new T.Vector3(0,30,-29);
const crowd=["Aama","Bir","Tara","Sanu","Lakpa"].map((name,i)=>({name,pt:[i,-17],root:{position:new T.Vector3(i,30,-17)},brain:{goal:"work",profile:{}}}));
const words=new Set();
let joined=0;
for(let n=0;n<2900;n++){
  puja.update(.05,p,12,0,.1,false);
  for(const a of crowd)puja.duty(a,.05,()=>{},"Aama");
  if(ui.pujaSpeaker)words.add(ui.pujaLine);
  joined=Math.max(joined,[...puja.visitors.values()].filter(r=>r.arrived).length);
}
assert.equal(joined,4);assert.equal(words.size,3);
assert.ok(beats.length>10);assert.equal(puja.visitors.size,0);
for(const a of crowd)assert.ok(Math.hypot(a.pt[0]-a.root.position.x,a.pt[1]-a.root.position.z)<.3);
console.log("Sound direction, occlusion, one flinch, puja attendance, household dialogue, mission priority and departure passed.");