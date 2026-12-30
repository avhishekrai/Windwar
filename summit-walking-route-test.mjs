import assert from "node:assert/strict";
import {height,waterLevel,surface} from "./src/land.js";
import {terrainReliefMask} from "./src/terrainDisplacement.js";
import {inTrekRegion} from "./src/gokyoRoute.js";
import {baseZ,topZ,lineX,sectionAt,summitPath,summitRouteLength,summitWalkingDistance,summitRopeDistance,routePointAtDistance,routeDistanceAtZ,routeSlope,nearestSummitRoute,summitAltitude} from "./src/summitRoute.js";
import {station,peak,guidePoint,guideRoute} from "./src/guideRoute.js";
import {summitObjective} from "./src/summitGuide.js";
import {cues} from "./src/trailVoice.js";
import {migrateSummitCheckpoint,openGround} from "./src/mainMenu.js";

const slope=(x,z)=>Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));
const world={sample:(x,z)=>({h:height(x,z),slope:slope(x,z)}),blocked:()=>false};
assert.equal(lineX(baseZ),0);assert.equal(lineX(topZ),50);
assert.equal(summitAltitude(baseZ),5364);assert.equal(summitAltitude(topZ),8849);
assert(summitWalkingDistance/summitRouteLength>.91);
assert(summitRopeDistance<75&&summitRopeDistance>30);
assert.equal(cues.at(-1)[0],peak);
assert(cues.every((c,i)=>!i||c[0]>cues[i-1][0]));
let maxGrade=0,maxRope=0,ropeCount=0,minH=Infinity,step=0;
for(let s=0;s<=summitRouteLength;s+=.75){
 const p=routePointAtDistance(s),h=height(p.x,p.z),g=slope(p.x,p.z),near=nearestSummitRoute(p.x,p.z);
 assert(Math.abs(routeDistanceAtZ(p.z)-s)<.001);
 assert(near.distance<.25&&Math.abs(near.s-s)<.2);
 assert(h>waterLevel(p.x,p.z)+.5);assert(inTrekRegion(p.x,p.z));
 minH=Math.min(minH,h);
 assert(surface(p.x,p.z,h,g).path>.9);
 assert(terrainReliefMask(p.x,p.z,h)<.01);
 const rope=sectionAt(p.z).rope;
 if(rope&&!step)ropeCount++;
 step=rope;
 if(rope){maxRope=Math.max(maxRope,routeSlope(p.z));continue;}
 // A rope shoulder is deliberately steeper; the walking centreline beyond
 // the transition itself remains ordinary stable hiking ground.
 if(sectionAt(p.z+.75).rope||sectionAt(p.z-.75).rope)continue;
 maxGrade=Math.max(maxGrade,g);
 assert(g<.65,`Walkable grade exceeded at ${p.z}: ${g}`);
 assert(openGround(world,{version:1,x:p.x,z:p.z,y:h,heading:0}));
}
assert.equal(ropeCount,5);
assert(maxRope>1.5&&maxRope<2.5);
for(const s of [25,400,900,summitRouteLength-50]){
 const p=routePointAtDistance(s),objective=summitObjective({...p,y:height(p.x,p.z)},true);
 assert(objective.target&&objective.distance<=8.5);
 const gp=guidePoint(station+s);
 assert(Math.hypot(gp.x-p.x,gp.z-p.z)<.01);
}
const oldZ=-945,old={version:1,x:0,z:oldZ,y:260,heading:0,line:true,guide:station+145};
const migrated=migrateSummitCheckpoint(old);
assert.equal(migrated.routeVersion,2);
assert(Math.abs(migrated.x-lineX(oldZ))<.001);
assert.equal(migrated.guide,station+routeDistanceAtZ(oldZ));
assert(openGround(world,migrated));
assert.deepEqual(migrateSummitCheckpoint(migrated),migrated);
assert.equal(old.x,0);assert.equal(old.y,260);
console.log(`Summit: ${Math.round(summitWalkingDistance)}m walking, ${Math.round(summitRopeDistance)}m ropes (${ropeCount} pitches), max stable walking grade ${maxGrade.toFixed(3)}, max technical grade ${maxRope.toFixed(3)}. Dry crest, walking checkpoint, map cues, guide distances and legacy save migration verified.`);