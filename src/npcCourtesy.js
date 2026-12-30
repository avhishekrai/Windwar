// NPC courtesy paths are calculated only near Kiran and validated against the
// same swept body, terrain, rail, wall and furniture collisions used for play.
import {bodyBlocks} from "./peopleCollision.js";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function unit(x,z){const d=Math.hypot(x,z);return d>.001?{x:x/d,z:z/d}:null;}
function floorAt(world,x,z){let h=world.heightAt?world.heightAt(x,z):world.sample(x,z).h;h=world.houseFloor?.(x,z,h)??h;return world.campFloor?.(x,z,h)??h;}
const dot=(a,b)=>a.x*b.x+a.z*b.z;
export function approachIntent(position,player,intent,radius=.32){
 const dir=intent&&unit(intent.x,intent.z);
 if(!dir||intent.speed<=.05||Math.abs(position.y-player.y)>.73)return null;
 const delta={x:position.x-player.x,z:position.z-player.z},ahead=dot(delta,dir),side=delta.x*dir.z-delta.z*dir.x;
 const look=Math.max(1.65,Math.min(2.65,1.35+intent.speed*.33));
 if(ahead<-.13||ahead>look||Math.abs(side)>radius+.29+.20||dist(position,player)>look+.2)return null;
 return dir;
}
export function courtesySegment(from,to,player,world,{radius=.32,height=1.76,ignore,bounds}={}){
 const count=Math.max(1,Math.ceil(dist(from,to)/.13));
 let last={x:from.x,z:from.z,y:from.y};
 for(let i=1;i<=count;i++){
  const x=from.x+(to.x-from.x)*i/count,z=from.z+(to.z-from.z)*i/count,y=floorAt(world,x,z);
  if(!Number.isFinite(y)||y<.25||Math.abs(y-last.y)>.16||Math.abs(y-from.y)>.48)return null;
  if(bounds&&(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]))return null;
  const sample=world.sample?.(x,z);
  if((sample?.slope??0)>.92||world.bridgeRail?.(x,y+.25,z,radius+.025)||
     world.blocked?.(x,y+.20,z,radius+.025,Math.max(.62,height-.20)))return null;
  if(bodyBlocks(last.x,last.z,x,z,y+.075,radius,height-.075,player,.29,1.77))return null;
  if(world.personBlocked?.(last.x,last.z,x,y+.06,z,radius,height-.08,ignore))return null;
  last={x,y,z};
 }
 return last;
}
export function planCourtesy(position,player,intent,blockedDirection,world,opts={}){
 let dir=approachIntent(position,player,intent,opts.radius),kind="yield";
 if(!dir){
  dir=blockedDirection&&unit(blockedDirection.x,blockedDirection.z);
  if(!dir||Math.abs(position.y-player.y)>.72||dist(position,player)>1.45)return null;
  const toward=unit(player.x-position.x,player.z-position.z);
  if(toward&&dot(toward,dir)<.1)return null;
  if(toward)dir=toward;
  kind="detour";
 }
 const perp={x:dir.z,z:-dir.x},dx=position.x-player.x,dz=position.z-player.z;
 const longitudinal=dx*dir.x+dz*dir.z, lateral=dx*perp.x+dz*perp.z;
 const clearance=(opts.radius??.32)+.29+.22, candidates=[];
 for(const side of [lateral>=0?1:-1,lateral>=0?-1:1]){
  for(const width of [clearance,clearance+.22,clearance+.46]){
   for(const extra of kind==="yield"?[.1,.45,.8]:[0,-.24,-.46]){
    const a={x:player.x+dir.x*(longitudinal+extra)+perp.x*width*side,z:player.z+dir.z*(longitudinal+extra)+perp.z*width*side};
    const first=courtesySegment(position,a,player,world,opts);if(!first)continue;
    const points=[first];
    if(kind==="detour"){
     const end={x:player.x+dir.x*(clearance+.14)+perp.x*width*side,z:player.z+dir.z*(clearance+.14)+perp.z*width*side};
     const second=courtesySegment(first,end,player,world,opts);if(!second)continue;points.push(second);
    }
    const cost=dist(position,first)+(points.length>1?dist(first,points[1]):0)+Math.abs(extra)*.32;
    candidates.push({kind,points,index:0,hold:0,age:0,cost,dir});
   }
   if(candidates.length&&kind==="yield")break;
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 return candidates[0]??null;
}
// A plan holds a yielded side until Kiran passes or pauses, while a detour
// immediately resumes the resident's original itinerary after clearing him.
export function moveCourtesy(plan,position,player,intent,world,opts,dt){
 if(!plan||dt<=0)return {done:true};
 plan.age+=dt;
 if(plan.age>8)return {done:true};
 const target=plan.points[plan.index];
 if(!target){
  if(plan.kind==="detour")return {done:true};
  plan.hold+=dt;
  const passed=(position.x-player.x)*plan.dir.x+(position.z-player.z)*plan.dir.z<-.32;
  return {done:passed||dist(position,player)>2.5||plan.hold>(intent?3.6:1.45)};
 }
 const dx=target.x-position.x,dz=target.z-position.z,d=Math.hypot(dx,dz);
 if(d<.035){plan.index++;return {done:false};}
 const step=Math.min(d,dt*(opts.speed??1.35));
 const next={x:position.x+dx*step/d,z:position.z+dz*step/d};
 const checked=courtesySegment(position,next,player,world,opts);
 if(!checked)return {done:true,blocked:true};
 return {done:false,next:checked,target};
}
