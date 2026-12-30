import {trekPath,summitApproachPath,trekAltitude} from "./gokyoRoute.js";
import {trekObjective} from "./gokyoTrek.js";
import {baseZ,topZ,lineX,onRoute,summitAltitude,sectionAt,nearestSummitRoute,routeDistanceAtZ,routePointAtDistance,summitRouteLength} from "./summitRoute.js";
const cumulative=[0];for(let i=1;i<summitApproachPath.length;i++){const a=summitApproachPath[i-1],b=summitApproachPath[i];cumulative.push(cumulative[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
const total=cumulative.at(-1),first=summitApproachPath[0],station=summitApproachPath.at(-1);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function closest(path,p,lengths){
 let best={d:Infinity};
 for(let i=1;i<path.length;i++){const [ax,az]=path[i-1],[bx,bz]=path[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),t=clamp(((p.x-ax)*dx+(p.z-az)*dz)/(L*L||1),0,1),x=ax+t*dx,z=az+t*dz,d=Math.hypot(p.x-x,p.z-z);if(d<best.d)best={d,index:i,s:lengths?lengths[i-1]+L*t:0,x,z};}
 return best;
}
export const atClimbingLine=p=>onRoute(p.x,p.z)&&p.z<=baseZ+2;
export function onSummitApproach(p){const a=closest(summitApproachPath,p,cumulative);return a.s>22&&a.d<18&&a.d+2<closest(trekPath,p).d;}
export function summitObjective(p,climbing=false,canClip=false){
 const a=closest(summitApproachPath,p,cumulative),m=closest(trekPath,p);
 const title="Everest Summit Expedition";
 const distToStation=Math.hypot(p.x-station[0],p.z-station[1]);
 if(climbing||atClimbingLine(p)){
   const complete=p.z<=topZ+2.5&&Math.abs(p.x-lineX(topZ))<5;
   const near=nearestSummitRoute(p.x,p.z),z=near?.z??p.z,s=near?.s??routeDistanceAtZ(z);
   const altitude=summitAltitude(z),progress=clamp(s/summitRouteLength,0,1),rope=sectionAt(z).rope;
   const next=routePointAtDistance(Math.min(summitRouteLength,s+(climbing||!rope?8:0)));
   const target=complete?null:!climbing&&rope&&near?[near.x,near.z]:[next.x,next.z];
   const desc=complete?"Everest summit reached! Take in the view. Follow the same route back down.":climbing?(rope?"Hold W to ascend the fixed rope. Hold S to descend.":"Walk the switchback with W/S. Rest whenever you need oxygen."):(rope?"Approach the orange fixed rope and press 8 to clip in.":"Walk the marked traverse or press 8 for assisted route walking.");
   return {title,desc,detail:altitude.toLocaleString("en-US")+" m • "+(complete?"Summit reached":sectionAt(z).name),progress:complete?1:.70+.30*progress,target,destination:complete?"Mount Everest":rope?"Fixed-rope pitch":"Marked walking traverse",distance:target?Math.hypot(p.x-target[0],p.z-target[1]):0,stage:3,count:3,complete,interaction:canClip&&!climbing&&!complete?rope?"8 Clip in":"8 Join trail":""};
 }
 const reachedFirst=Math.hypot(p.x-first[0],p.z-first[1])<12;
 if(!(reachedFirst||a.s>8&&a.d<=m.d+3||onSummitApproach(p)||distToStation<30)){
   const base=trekObjective(p,false);
   return {...base,title,desc:"First trek to Everest Base Camp, then follow the orange summit approach.",progress:base.progress*.35,stage:1,count:3,complete:false};
 }
 const atStation=distToStation<2;
 const hit=a.d>7?[a.x,a.z]:summitApproachPath[Math.min(summitApproachPath.length-1,Math.max(a.index,cumulative.findIndex(s=>s>=a.s+3)))].slice(0,2);
 const target=atStation?[station[0],station[1]]:hit;
 return {title,desc:atStation?"Step beside the orange rope and press 8 to clip in.":"Follow the orange-marked walking trail to the summit climbing station.",detail:Math.round(total-a.s+a.d)+" m along climbing approach • "+Math.round(trekAltitude(p.x,p.z,p.y)).toLocaleString("en-US")+" m",progress:.35+.35*a.s/total,target,destination:"Summit climbing station",distance:Math.hypot(p.x-target[0],p.z-target[1]),stage:2,count:3,complete:false,interaction:atStation?"8 Clip in":""};
}
