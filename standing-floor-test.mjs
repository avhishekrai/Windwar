import assert from "node:assert/strict";
import * as T from "three";
import {shrine} from "./src/shrine.js";
import {standingFloor,recoverOverlap} from "./src/standingFloor.js";
const world={scene:new T.Scene(),landmarks:[],heightAt:()=>30.5,sample:()=>({h:30.5,slope:0}),
 blocked(x,y,z,r,h){return this.landmarks.some(([a,b,c,rad,size])=>y+h>b&&y<b+size&&(x-a)**2+(z-c)**2<(r+rad)**2)}};
shrine(world);
const p=new T.Vector3();
assert.equal(standingFloor(world,3.35,-39.48,31.4),31.055);
assert.equal(standingFloor(world,3.35,-39.48,30.5),30.5);
assert.ok(world.blocked(3.35,30.78,-39.48,.29,1.47));
assert.equal(standingFloor(world,0,-36.55,30.5),30.553);
for(let z=-40.6;z<=-36;z+=.025)
 assert.ok(!world.blocked(2.63,30.78,z,.29,1.47),"Unobstructed lane beside water bowl");
let fixed=0,failed=[];
for(let i=0;i<=36;i++)for(let j=0;j<=50;j++){
 const x=1.1+i*.08,z=-41.6+j*.08;
 p.set(x,standingFloor(world,x,z,30.5),z);
 if(!world.blocked(p.x,p.y+.28,p.z,.29,1.47))continue;
 if(!recoverOverlap(p,world,1.47))failed.push([x,z]);
 else {assert.ok(!world.blocked(p.x,p.y+.28,p.z,.29,1.47));fixed++}
}
console.log({fixed,failed:failed.length,examples:failed.slice(0,3)});
assert.equal(failed.length,0);
world.landmarks=[[0,30.5,0,.47,2]];
p.set(.7,30.5,0);
assert.ok(recoverOverlap(p,world,1.47));
assert.ok(p.x>.76);
assert.ok(!recoverOverlap(p,world,1.47));
world.houseFloor=()=>30.66;
assert.equal(standingFloor(world,8,-25,30.66),30.66);
world.campFloor=()=>31;
assert.equal(standingFloor(world,8,-25,30.66),31);
