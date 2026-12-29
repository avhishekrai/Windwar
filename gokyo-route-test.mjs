import assert from "node:assert/strict";
import {height,waterLevel,surface} from "./src/land.js";
import {openGround} from "./src/mainMenu.js";
import {gokyoSpawn,gokyoVillageCenter,trekPath,trekWaypoints,trekAltitude,
  inTrekRegion,trekTrailDistance,viewpointSite,viewpointPath} from "./src/gokyoRoute.js";

const near=(a,b,tol=0.01)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
const sample=(x,z)=>{
 const d=.5,h=height(x,z);
 return {h,slope:Math.hypot((height(x+d,z)-height(x-d,z))/(2*d),
  (height(x,z+d)-height(x,z-d))/(2*d))};
};
const world={sample,blocked:()=>false};
const checkGround=(x,z)=>{
 const {h,slope}=sample(x,z);
 assert.ok(h>waterLevel(x,z)+.45,`wet route at ${x},${z}`);
 assert.ok(slope<.65,`grade ${slope} at ${x},${z}`);
 assert.ok(openGround(world,{version:1,x,z,y:h,heading:0}));
 return slope;
};
assert.deepEqual(gokyoVillageCenter,[1040,-155]);
assert.deepEqual(trekWaypoints.map(w=>w[0]),["Gokyo","Thagnak","Cho La","Dzongla","Lobuche","Gorak Shep","Everest Base Camp"]);
assert.deepEqual(trekPath[0].slice(0,2),[gokyoSpawn.x,gokyoSpawn.z]);
assert.deepEqual(trekPath.at(-1).slice(0,2),trekWaypoints.at(-1).slice(1,3));
for(let x=1008;x<=1080;x+=4)for(let z=-190;z<=-120;z+=5)near(height(x,z),12);
for(const [name,x,z,alt] of trekWaypoints){
 assert.ok(inTrekRegion(x,z),name);
 near(trekTrailDistance(x,z),0);
 assert.equal(trekAltitude(x,z,height(x,z)),alt);
 checkGround(x,z);
}
let distance=0,worst=0;
for(let i=1;i<trekPath.length;i++){
 const [ax,az]=trekPath[i-1], [bx,bz]=trekPath[i],len=Math.hypot(bx-ax,bz-az);
 assert.ok(len<=8);distance+=len;
 for(let j=0;j<8;j++){
  const x=ax+(bx-ax)*j/8,z=az+(bz-az)*j/8;
  worst=Math.max(worst,checkGround(x,z));
  assert.ok(surface(x,z,height(x,z),0).path>.9);
 }
}
assert.ok(distance>1500);
assert.deepEqual(viewpointPath[0].slice(0,2),trekWaypoints.at(-2).slice(1,3));
assert.deepEqual(viewpointPath.at(-1).slice(0,2),viewpointSite.slice(1,3));
const [,vx,vz,va]=viewpointSite;
assert.equal(trekAltitude(vx,vz,height(vx,vz)),va);
assert.ok(height(vx,vz)>height(...trekPath.at(-1).slice(0,2))+60);
let spur=0;
for(let i=1;i<viewpointPath.length;i++){
 const a=viewpointPath[i-1],b=viewpointPath[i];
 for(let j=0;j<8;j++){
  const x=a[0]+(b[0]-a[0])*j/8,z=a[1]+(b[1]-a[1])*j/8;
  spur=Math.max(spur,checkGround(x,z));
 }
}
console.log(`Kala Patthar viewpoint: ${viewpointPath.length} points, maximum sampled grade ${spur.toFixed(3)}.`);
assert.ok(height(900,-980)<waterLevel(900,-980));
assert.ok(surface(954,-1330,height(954,-1330),.2).snow>.3);
assert.ok(surface(954,-1308,height(954,-1308),.2).snow<.2);
assert.ok(surface(395,-1210,height(395,-1210),.2).stone>.3);
assert.equal(inTrekRegion(-80,-155),false);
assert.equal(trekAltitude(-80,-155,height(-80,-155)),null);
assert.equal(trekTrailDistance(-80,-155),Infinity);
assert.equal(inTrekRegion(50,-1325),true);
near(height(-1.3,-38),30.5);
console.log(`Gokyo-to-EBC: ${trekPath.length} points, ${distance.toFixed(0)} game metres, maximum sampled grade ${worst.toFixed(3)}, every route point dry and checkpoint-walkable.`);