import assert from 'node:assert/strict';
import * as T from 'three';
import {valley} from './src/valley.js';
import {height} from './src/land.js';
import {clearing} from './src/valleyMap.js';

const world={scene:new T.Scene(),heightAt:height,landmarks:[]};
valley(world,{},{}); world.scene.updateMatrixWorld(true);
const houses=world.household.doors.map(d=>({d,b:new T.Box3().setFromObject(d.house)}));
assert.equal(houses.length,12);
function gap(a,b){
  return Math.hypot(Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x),Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z));
}
for(let i=0;i<houses.length;i++)for(let j=i+1;j<houses.length;j++){
  const a=houses[i],b=houses[j];
  assert(gap(a.b,b.b)>=2.5,`Crowded building footprints: ${a.d.owner} and ${b.d.owner}`);
}
const aama=houses.find(h=>h.d.owner==='Aama'),bir=houses.find(h=>h.d.owner==='Bir');
assert(aama.b.max.x+5.5<bir.b.min.x,'Keep the inter-house passage open');
const fields=world.scene.children.filter(o=>o.name==='Millet terrace').map(o=>new T.Box3().setFromObject(o));
for(const {b,d} of houses)for(const field of fields)if(Math.abs(field.getCenter(new T.Vector3()).x-d.x-4.5)>.08)assert(gap(b,field)>.6,`Field touches house ${d.owner}`);
for(let z=-33;z<=-14.5;z+=.25){
  const x=15.4,y=height(x,z);
  assert(!world.houseBlock(x,y+.15,z,.35,1.65),'Walking lane must be clear');
  for(const b of [...houses.map(h=>h.b),...fields])assert(x<b.min.x-.35||x>b.max.x+.35||z<b.min.z-.35||z>b.max.z+.35,'Walking lane intersects geometry');
}
for(let x=bir.b.min.x;x<=bir.b.max.x;x+=.25)for(let z=bir.b.min.z;z<=bir.b.max.z;z+=.25){
  assert(Math.abs(height(x,z)-bir.d.y)<.02,'Bir house needs level ground');
  assert(clearing(x,z),'Forest placement must avoid the relocated house');
}
const home=world.scene.getObjectByName('Bir').position;
assert(home.distanceTo(new T.Vector3(21.5,30.5,-15.7))<.01);
assert(!world.houseBlock(home.x,home.y+.15,home.z,.3,1.65));
assert.equal(bir.d.hinge.position.x,bir.d.x-.745);
assert.equal(bir.d.hinge.position.z,bir.d.z+1.66);
assert(Math.abs(world.houseFloor(bir.d.x,bir.d.z,0)-(bir.d.y+.16))<.001);
console.log('12 separate house footprints, clear 5.6m roof gap, walking lane, fields, level terrace, Bir spawn, doorway and floor verified.');