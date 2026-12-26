import assert from "node:assert/strict";
import * as T from "three";
import {createBoatWake,waterGrid} from "./src/boatWake.js";
const root=new T.Group();root.position.set(0,0,0);
let speed=0,power=0,phase=0;
const boat={root,aboard:true,yaw:()=>0,speed:()=>speed,rowingPower:()=>power,
  oarBladePosition:(i,p)=>p.set((i?1:-1)*2.2,.16-.24*Math.sin(phase),root.position.z+.2*Math.cos(phase))};
const fx=createBoatWake();
fx.update(boat,0);fx.update(boat,.1);
assert.ok(fx.ripples.every(e=>e.w===0),"stationary boat must not emit stroke splashes");
speed=2.3;power=1;
let splashSeen=false, rippleSeen=false;
for(let i=1;i<180;i++){const t=.12+i/60;phase=i/10;root.position.z=-i*.04;splashSeen ||= fx.update(boat,t)>0;fx.update(boat,t);rippleSeen ||= fx.ripples.some(e=>Math.abs(e.x)>1.5&&e.w>0);}
assert.ok(splashSeen && rippleSeen,"paddles generate droplets and expanding water events");
assert.ok(fx.ripples.some(e=>e.w>0&&Math.abs(e.x)<.01),"boat produces a stern trail");
assert.ok(fx.ripples.some(e=>e.w>0&&e.z>root.position.z+.7),"trail remains world fixed behind the boat");
boat.aboard=false;speed=power=0;fx.update(boat,10);assert.ok(fx.fades.every(v=>v===0));
const geo=waterGrid(),p=geo.attributes.position,n=161,center=80*n+80;
assert.ok(Math.abs(p.getX(center+1)-p.getX(center))<.5,"near grid is fine enough for waves");
assert.equal(p.getX(0),-2600);
assert.equal(p.getX(160),2600);
console.log("Verified wake history, paddle contacts, splash lifetime, stern trails and dense near-water geometry.");
