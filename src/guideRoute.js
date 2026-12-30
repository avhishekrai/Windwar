import { summitApproachPath } from "./gokyoRoute.js";
import { baseZ,topZ,lineX,sectionAt,summitRouteLength,routePointAtDistance,nearestSummitRoute } from "./summitRoute.js";

// Horizontal arc length preserves natural guide pace on diagonal traverses
// rather than treating a metre of northing as a metre of travel.
const path=[...summitApproachPath,[lineX(baseZ),baseZ]];
const lengths=[0];
for(let i=1;i<path.length;i++){
 const [x,z]=path[i],[a,b]=path[i-1];
 lengths.push(lengths[i-1]+Math.hypot(x-a,z-b));
}
export const station=lengths.at(-1),peak=station+summitRouteLength;
export function guidePoint(s){
 if(s>=station){
  const point=routePointAtDistance(s-station);
  return {x:point.x+.83*Math.max(0,1-(peak-s)/1.7),z:point.z};
 }
 let lo=0,hi=path.length-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(lengths[m]>s)hi=m;else lo=m;}
 const t=Math.max(0,s-lengths[lo])/(lengths[hi]-lengths[lo]);
 return {x:path[lo][0]*(1-t)+path[hi][0]*t,z:path[lo][1]*(1-t)+path[hi][1]*t};
}
function project({x,z}){
 const near=nearestSummitRoute(x,z);
 if(z<=baseZ&&near&&near.distance<9)return station+near.s;
 let best=near?.distance**2||Infinity,s=near?station+near.s:0;
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b,L=lengths[i]-lengths[i-1];
  const u=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(L*L)));
  const d=(a+dx*u-x)**2+(b+dz*u-z)**2;
  if(d<best){best=d;s=lengths[i-1]+L*u;}
 }
 return s;
}
export function guideRoute(){
 let s=null,waiting=false,pace=0;
 function reset(value=null){s=Number.isFinite(value)?Math.max(0,Math.min(peak,value)):null;waiting=false;pace=0;}
 function step(player,dt,attached,height,descending=false){
  const at=guidePoint(s),gap=Math.hypot(player.x-at.x,player.z-at.z),along=project(player);
  const climb=(s>station&&s<peak&&sectionAt(at.z).rope);
  if(descending&&s>=station){
   const prev=s,lead=climb?3:6;
   const downPoint=guidePoint(Math.max(station,s-.5)),downGrade=Math.max(0,(height(at.x,at.z)-height(downPoint.x,downPoint.z))/.5);
   const desired=(attached||!climb)?Math.min(climb?.85/Math.hypot(1,downGrade):3.1,Math.max(0,s-Math.max(station,along-lead))*1.5):0;
   pace+=(desired-pace)*(1-Math.exp(-dt*6));s=Math.max(station,s-pace*dt);
   const pos=guidePoint(s),ahead=guidePoint(Math.max(station,s-.65));
   return {...pos,s,delta:prev-s,waiting:gap>6,hold:s===station,climbing:s>station&&sectionAt(pos.z).rope,done:false,
    yaw:s===station?0:Math.atan2(ahead.x-pos.x,ahead.z-pos.z),gap,slope:Math.max(0,(height(pos.x,pos.z)-height(ahead.x,ahead.z))/.65)};
  }
  const ahead=guidePoint(s+.6),slope=(height(ahead.x,ahead.z)-height(at.x,at.z))/.6;
  const lead=climb?Math.max(1.65,4.2/Math.hypot(1,slope)):7.5;
  if(along>=s||gap<lead*.58)waiting=false;
  else if(gap>=lead-.12)waiting=true;
  const limit=attached||s>station||along>station+1?peak:station;
  const maxSpeed=climb?.82/Math.hypot(1,slope):Math.min(7.8,3.2+Math.max(0,along+3-s)*1.18);
  const desired=waiting||s===limit?0:Math.min(maxSpeed,Math.max(0,along+lead-s)*2);
  pace+=(desired-pace)*(1-Math.exp(-dt*6));const previous=s;s=Math.min(limit,s+pace*dt);
  const pos=guidePoint(s),next=guidePoint(s+.65),hold=s===station&&!attached;
  return {...pos,s,delta:s-previous,waiting:waiting||hold,hold,climbing:s>station&&s<peak&&sectionAt(pos.z).rope,done:s===peak,
   yaw:Math.atan2(next.x-pos.x,next.z-pos.z),gap,slope};
 }
 return {step,reset,get progress(){return s;}};
}