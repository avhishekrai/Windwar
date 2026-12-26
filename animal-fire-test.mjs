import assert from "node:assert/strict";
import * as T from "three";
import {animalExposure,findShore,animalFireVisuals} from "./src/animalFire.js";
import {fleeFire} from "./src/fireDanger.js";
import {steer} from "./src/wildlifeAI.js";
import {createImpactRig} from "./src/animalImpact.js";
const make=(kind)=>{
 const rig=createImpactRig();rig.visible=true;
 rig.parts=[{matrix:new T.Matrix4().makeTranslation(0,3,0),rotation:new T.Euler(),length:1}];
 return {kind,x:0,y:2,z:0,yaw:Math.PI,speed:0,phase:0,hp:[2,2,1,1,2,3,6][kind],rig,scale:[1,.88,.51,.31,.94,.91,1.36][kind]};
};
const fire={x:0,y:2,z:0,radius:4,height:1,heat:1};
for(const wall of [false,true])for(let kind=0;kind<7;kind++){
 const world={fireSources:[fire],sample:(x,z)=>({h:2-.2*x,slope:.2}),blocked:(x,y,z)=>wall&&x>4&&x<6&&Math.abs(z)<5};
 const a=make(kind),hp=a.hp,scene=new T.Scene(),fx=animalFireVisuals(scene);let extinguished=false;
 for(let i=0;i<360;i++){
  const dt=1/30;const flight=fleeFire(world,a,dt),intent=animalExposure(world,a,dt)||flight;
  if(intent)steer(world,a,[a],intent.goal,intent.speed,dt);
  a.y=world.sample(a.x,a.z).h;
  assert(!world.blocked(a.x,0,a.z));
  a.rig.parts[0].matrix.makeTranslation(a.x,a.y+.65,a.z);
  fx([a],dt);
  if(i===15){assert(a.burn.time>0);assert(scene.getObjectByName("Wildlife fire").visible)}
  if(a.burn.shake){extinguished=true;assert(!scene.getObjectByName("Wildlife fire").visible)}
  if(extinguished&&!a.wading)break;
 }
 console.log(wall,kind,a.x.toFixed(2),a.z.toFixed(2),a.hp.toFixed(2),extinguished,a.wading)
 assert(extinguished&&a.hp<hp&&a.hp>0&&!a.wading&&a.y>.15);
}
for(let kind=0;kind<7;kind++){
 const a=make(kind),world={fireSources:[fire],sample:()=>({h:2,slope:0}),blocked:()=>true};
 for(let i=0;i<180&&a.hp;i++)animalExposure(world,a,1/30);
 assert(!a.hp&&!a.burn.time&&a.rig.age===0);
}
const w={sample:(x,z)=>({h:Math.min(2-x*.2,2+z*.35),slope:.35}),blocked:()=>false};
const route=findShore(w,make(1));let r;do{r=route.next()}while(!r.done);
assert(r.value.at(-1).z<0&&r.value.at(-1).x===0);
console.log("Nearest shore, obstacle escape, burn damage, trapped collapse, splash and return to shore passed.");
