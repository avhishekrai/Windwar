import assert from "node:assert/strict";
import {trekPath,trekWaypoints,viewpointPath,viewpointSite,gokyoSpawn} from "./src/gokyoRoute.js";
import {trekObjective} from "./src/gokyoTrek.js";
const start=trekObjective({...gokyoSpawn,y:trekPath[0][2]});
assert.equal(start.destination,"Thagnak");assert.ok(start.distance>0&&start.distance<=10);assert.ok(start.progress<.05);
const from=([x,z,y])=>({x,z,y});
const finish=trekObjective(from(trekPath.at(-1)));assert.equal(finish.complete,true);assert.equal(finish.destination,"Everest Base Camp");assert.equal(finish.target,null);
const back=trekObjective(from(trekPath.at(-1)),true);assert.ok(!back.complete&&back.target&&back.distance>0&&back.distance<=10);
const summit=trekObjective(from(viewpointPath.at(-1)),true);assert.equal(summit.complete,true);assert.equal(summit.destination,viewpointSite[0]);
const returnTrail=trekObjective(from(viewpointPath.at(-1)));assert.equal(returnTrail.destination,"Gorak Shep");assert.ok(returnTrail.distance>0&&returnTrail.distance<=10);
for (let i=0;i<trekPath.length-2;i+=7){const o=trekObjective(from(trekPath[i]));assert.ok(o.complete||o.target&&o.distance<=10.01);assert.ok(o.progress>=0&&o.progress<=1);}
const away=trekObjective({x:gokyoSpawn.x+0,z:gokyoSpawn.z-35,y:12});assert.ok(away.target);
console.log("Gokyo trekking navigation passed: start, nearby path, EBC, Kala Patthar, return direction.");
