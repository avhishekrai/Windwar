import assert from "node:assert/strict";
import {height,waterLevel} from "./src/land.js";
import {trekPath,summitApproachPath,inTrekRegion} from "./src/gokyoRoute.js";
import {summitAltitude,lineX,baseZ,topZ} from "./src/summitRoute.js";
import {summitObjective,onSummitApproach,atClimbingLine} from "./src/summitGuide.js";
const obj=([x,z,y])=>({x,z,y});
let length=0,maxGrade=0;
for(let i=1;i<summitApproachPath.length;i++){
 const [x,z]=summitApproachPath[i],[a,b]=summitApproachPath[i-1],d=Math.hypot(x-a,z-b);length+=d;maxGrade=Math.max(maxGrade,Math.abs(height(x,z)-height(a,b))/d);
 assert(inTrekRegion(x,z));assert(height(x,z)>waterLevel(x,z)+.5);
}
assert(maxGrade<.65,"walkable connector");assert(length>700);
assert.equal(summitObjective(obj(trekPath[0])).stage,1);
assert.equal(summitObjective(obj(trekPath.at(-1))).stage,2);
assert(onSummitApproach(obj(summitApproachPath[100])));
for(let i=0;i<summitApproachPath.length-2;i+=5){const o=summitObjective(obj(summitApproachPath[i]));assert(o.target&&o.distance<10.1,"nearby footpath waypoint");}
const base={x:0,z:-799,y:height(0,-799)};assert(atClimbingLine(base));assert.equal(summitObjective(base,false,true).interaction,"8 Clip in");
const mid={x:lineX(-1100),z:-1100,y:height(lineX(-1100),-1100)};assert(summitObjective(mid,true).progress>.8);
const summit={x:lineX(topZ),z:topZ,y:height(lineX(topZ),topZ)};assert(summitObjective(summit,true).complete);assert.equal(summitAltitude(topZ),8849);assert.equal(summitAltitude(baseZ),5364);
console.log("Summit approach:",Math.round(length),"game metres, max grade",maxGrade.toFixed(3),"all route points dry; rope guidance and 8,849m summit verified.");
