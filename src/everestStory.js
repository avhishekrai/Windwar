import * as T from "three";
import {trekWaypoints,inTrekRegion} from "./gokyoRoute.js";
import {baseZ,topZ,lineX,summitAltitude,sectionAt,nearestSummitRoute,routePointAtDistance,routeDistanceAtZ,summitRouteLength} from "./summitRoute.js";
import {trekObjective} from "./gokyoTrek.js";
import {summitObjective} from "./summitGuide.js";
export const villageDeparture=[2,-9];
export const summitCluePoint=[lineX(topZ)+.48,topZ];
export const trailSteps=trekWaypoints.slice(1).map((_,i)=>"trek-"+(i+1));
export const alpineSteps=[...trailSteps,"meetNims","summitApproach","summitClue","summitDescent"];
export const guideUnlocked=state=>state.step==="meetNims"||["summitApproach","summitClue","summitDescent","returnClue"].includes(state.step)||state.stage>=15;
export const ropeUnlocked=state=>["summitClue","summitDescent","returnClue"].includes(state.step)||state.stage>=15;
export const trekUnlocked=state=>alpineSteps.includes(state.step)||state.step==="returnClue"||state.stage>=15;
const distance=(p,point)=>Math.hypot(p.x-point[0],p.z-point[1]);
export const atStorySummit=p=>distance(p,summitCluePoint)<3.1&&summitAltitude(p.z)>=8832&&p.y>570;
export const atStation=p=>distance(p,[lineX(baseZ),baseZ])<5.1;
export const clueText="Inside the fictional survey case: Baje's blue thread and a weatherproof sketch. The old spring channel leads beneath Whiteveil to a sealed stone chamber. Bring the sketch home; the mountain has one more secret.";
// Valid transitions must occur in order, in the appropriate place. The user
// cannot collect a summit clue by clicking the menu, or conversing at a distance.
export function alpineEvent(step,p,{grounded=false,climbing=false,interact=false,guideNear=false,talked=false}={}){
 if(!inTrekRegion(p.x,p.z)||!(grounded||climbing))return false;
 if(trailSteps.includes(step)){const i=trailSteps.indexOf(step)+1;return grounded&&distance(p,trekWaypoints[i].slice(1,3))<=11;}
 if(step==="meetNims")return grounded&&interact&&talked&&guideNear&&distance(p,trekWaypoints.at(-1).slice(1,3))<15;
 if(step==="summitApproach")return atStation(p)&&guideNear;
 if(step==="summitClue")return interact&&atStorySummit(p);
 if(step==="summitDescent")return atStation(p)&&p.z>=baseZ-2.5;
 return false;
}
const objective=(title,desc,detail,target,destination,p,stage,count,interaction="",progress=0)=>({title,desc,detail,target,destination,distance:target?distance(p,target):0,stage,count,interaction,progress,complete:false});
export function storyTrekObjective(st,p,climbing,canClip,guidePosition){
 const step=st.step;
 if(trailSteps.includes(step)){
  const index=trailSteps.indexOf(step)+1,travel=trekObjective(p,false,index);
  return {...travel,title:"The Trail to Base Camp",stage:index,count:7,complete:false,desc:"Reach "+trekWaypoints[index][0]+" on the marked trail. Each stop must be visited."};
 }
 if(step==="meetNims"){
  const target=guidePosition?[guidePosition.x,guidePosition.z]:trekWaypoints.at(-1).slice(1,3);
  const near=distance(p,target)<4.1;
  return objective("The Trail to Base Camp","Meet expedition guide Nims Dai at Base Camp. Talk to him before attempting the summit.","Guide briefing • 5,364 m",target,"Nims Dai",p,7,7,near?"Y Speak to Nims Dai":"",.93);
 }
 if(step==="summitApproach"){
  const base=summitObjective(p,climbing,false);
  return {...base,title:"The Summit's Secret",desc:"Follow Nims Dai along the orange trail to the fixed-rope climbing station.",stage:1,count:4,complete:false,interaction:""};
 }
 if(step==="summitClue"){
  const base=summitObjective(p,climbing,canClip);
  if(atStorySummit(p))return objective("The Summit's Secret","The blue-threaded survey case is beside the summit flag. Recover the clue from the summit ledge.","8,849 m • Summit clue",summitCluePoint,"Blue-thread survey case",p,2,4,"Y Recover the summit clue",.68);
  return {...base,title:"The Summit's Secret",desc:base.desc+" Follow Nims Dai to the summit case.",stage:2,count:4,complete:false};
 }
 if(step==="summitDescent"){
  const near=nearestSummitRoute(p.x,p.z),s=near?.s??routeDistanceAtZ(p.z),rope=sectionAt(near?.z??p.z).rope;
  const next=routePointAtDistance(Math.max(0,s-(climbing||!rope?8:0)));
  const target=[next.x,next.z];
  return objective("The Summit's Secret",climbing?(rope?"Clue secured. Hold S to descend the rope.":"Clue secured. Walk downhill along the marked switchbacks with S."):(rope?"Press 8 to clip in for the rope descent.":"Walk downhill on the marked switchbacks or press 8 to join the route."),"Clue secured • safe descent",target,"Climbing station",p,3,4,canClip&&!climbing?(rope?"8 Clip in":"8 Join trail"):"",.75+.15*Math.max(0,Math.min(1,1-s/summitRouteLength)));
 }
 if(step==="returnClue"){
  const safe=atStation(p),desc=climbing?(safe?"At the station, press 9 to safely unclip and return to Kirat.":"Descend to the climbing station before returning to Kirat."):"The expedition is complete. Press 9 on stable ground to return to Kirat and show Baje the sketch.";
  return objective("The Summit's Secret",desc,"Clue recovered • return home",climbing&&!safe?[lineX(baseZ),baseZ]:null,"Kirat village",p,4,4,climbing&&!safe?"S Descend to station":climbing?"9 Unclip and return":"9 Return to Kirat",.95);
 }
 if(!trekUnlocked(st))return objective("Return to your story","The Everest expedition unlocks after The Dance of the Ancestors. Press 9 to return to the village.","Story progression required",null,"Kirat village",p,1,1,"9 Return to Kirat");
 return null;
}
export function createSummitClue(world){
 const root=new T.Group();root.name="Blue-thread survey case";root.visible=false;world.scene.add(root);
 const leather=new T.MeshStandardMaterial({color:0x826447,roughness:.89});
 const brass=new T.MeshStandardMaterial({color:0xa58c54,roughness:.46,metalness:.55});
 const blue=new T.MeshStandardMaterial({color:0x327ba9,roughness:.95});
 function box(w,h,d,mat,x,y,z){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;root.add(m);return m;}
 box(.34,.125,.235,leather,0,.07,0);
 box(.35,.038,.24,brass,0,.13,0);
 box(.024,.14,.245,blue,-.076,.075,0);
 box(.024,.14,.245,blue,.076,.075,0);
 box(.064,.035,.028,brass,0,.10,.13);
 const knot=new T.Mesh(new T.TorusGeometry(.035,.012,6,12),blue);knot.rotation.x=Math.PI/2;knot.position.set(.075,.164,.02);root.add(knot);
 return (p,active)=>{
  root.visible=!!active&&distance(p,summitCluePoint)<100;
  if(root.visible){const [x,z]=summitCluePoint;root.position.set(x,world.sample(x,z).h+.055+(world.snowDepth||0)*.95,z);root.rotation.y=.42;}
 };
}
