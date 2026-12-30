import {boatSaveKey} from "./boatSave.js";
import {lineX,baseZ,topZ,nearestSummitRoute,routeDistanceAtZ,sectionAt} from "./summitRoute.js";

import {waterLevel,height} from "./land.js";
import {station as guideStation} from "./guideRoute.js";
import {npcSaveKey} from "./npcBrain.js";

// Only these gameplay keys may be replaced for a new game or a recovery.
// Preferences, browser/profile data and older recovery slots are never cleared.
export const checkpointKey="windward.checkpoint.1";
export const progressKeys=["windward.camp.1","windward.expedition.1","windward.expedition.2","windward.kirat.1","windward.sites",checkpointKey,npcSaveKey,boatSaveKey];
export const backupPrefix="windward.backup.1.";
export function snapshotProgress(storage){
 const entries={};for(const k of progressKeys){const raw=storage.getItem(k);if(raw!==null&&raw!==undefined)entries[k]=raw}
 return entries;
}
export const hasProgress=storage=>Object.keys(snapshotProgress(storage)).length>0;
const validSnapshot=x=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>progressKeys.includes(k)&&typeof x[k]==="string");
export function archiveProgress(storage,reason="New Game",now=Date.now()){
 const entries=snapshotProgress(storage);if(!Object.keys(entries).length)return null;
 let base=backupPrefix+Math.round(now),id=base,n=0;
 while(storage.getItem(id)!==null&&storage.getItem(id)!==undefined)id=base+"-"+(++n);
 const payload=JSON.stringify({format:"WindwardRecovery",version:1,created:now,reason,entries});
 storage.setItem(id,payload);
 if(storage.getItem(id)!==payload)throw Error("The backup could not be verified. Existing progress was not changed.");
 return id;
}
export function replaceProgress(storage,entries){
 if(!validSnapshot(entries))throw Error("Invalid progress snapshot");
 const before=snapshotProgress(storage);
 try{
  for(const k of progressKeys){if(Object.hasOwn(entries,k))storage.setItem(k,entries[k]);else storage.removeItem(k)}
  const after=snapshotProgress(storage);if(progressKeys.some(k=>after[k]!==entries[k]))throw Error("Progress update could not be verified");
 }catch(error){
  // Storage failures must not leave a partially replaced save. The original
  // bytes are also available in the verified separate recovery slot.
  try{for(const k of progressKeys){if(Object.hasOwn(before,k))storage.setItem(k,before[k]);else storage.removeItem(k)}}catch{}
  throw error;
 }
}
export function importSnapshot(storage,entries){
 if(!validSnapshot(entries)||!Object.keys(entries).length)throw Error("Invalid or empty progress snapshot");
 archiveProgress(storage,"Before importing save");
 replaceProgress(storage,entries);
 return Object.keys(entries).length;
}
export function newGame(storage){
 const id=archiveProgress(storage,"Before New Game");replaceProgress(storage,{});return id;
}
export function archives(storage){
 const items=[];for(let i=0;i<(storage.length||0);i++){
  const id=storage.key(i);if(!id?.startsWith(backupPrefix))continue;
  try{const a=JSON.parse(storage.getItem(id));if(a.format==="WindwardRecovery"&&a.version===1&&validSnapshot(a.entries)&&Object.keys(a.entries).length)items.push({id,created:a.created,reason:a.reason,entries:a.entries})}catch{}
 }
 return items.sort((a,b)=>b.created-a.created);
}
export function restoreArchive(storage,id){
 const a=archives(storage).find(a=>a.id===id);if(!a)throw Error("That recovery save is not available.");
 const prior=archiveProgress(storage,"Before restoring backup");replaceProgress(storage,a.entries);return prior;
}
export function chapterRows(missions,stage){
 const current=Math.max(0,Math.min(missions.length,Number.isInteger(stage)?stage:0));
 return missions.map((m,i)=>({index:i,title:m.title,id:m.id,status:i<current?"completed":i===current?"current":"locked"}));
}
// Store only a stable open-ground point; never resume on a moving bridge,
// roof, inside an obstacle, in water or mid-air. Old saved games without
// this optional checkpoint still continue safely at Sunrise Ridge.
export function validCheckpoint(c){
 return !!c&&c.version===1&&[c.x,c.y,c.z,c.heading].every(Number.isFinite)&&Math.abs(c.x)<5050&&Math.abs(c.z)<5050&&c.y>=-1&&c.y<1500&&Math.abs(c.heading)<Math.PI*4;
}
export function migrateSummitCheckpoint(c){
 if(c.routeVersion===2)return c;
 // Legacy guide distance was northing rather than the actual hiking metres.
 // Preserve its old altitude and reproject saved line positions to the new shelf.
 let changed=false,copy={...c};
 if(Number.isFinite(c.guide)&&c.guide>guideStation){
  copy.guide=guideStation+routeDistanceAtZ(baseZ-(c.guide-guideStation));changed=true;
 }
 const t=Math.min(1,Math.max(0,(-c.z-1090)/235)),oldX=50*t*t*(3-2*t);
 if(c.z<=baseZ+.1&&c.z>=topZ-.1&&(c.line===true||Math.abs(c.x-oldX)<3.5&&Number.isFinite(c.guide))){
  copy.z=Math.min(baseZ,Math.max(topZ,c.z));
  copy.x=lineX(copy.z);copy.y=height(copy.x,copy.z);
  copy.line=c.line===true||sectionAt(copy.z).rope;changed=true;
 }
 if(changed)copy.routeVersion=2;
 return changed?copy:c;
}
export function readCheckpoint(storage){try{const c=JSON.parse(storage.getItem(checkpointKey));return validCheckpoint(c)?migrateSummitCheckpoint(c):null}catch{return null}}
export function openGround(world,c){
 if(!validCheckpoint(c))return false;
 const {h,slope}=world.sample(c.x,c.z);
 if(c.line===true)return c.z<=baseZ&&c.z>=topZ&&(nearestSummitRoute(c.x,c.z)?.distance??Infinity)<1.65&&Math.abs(h-c.y)<1.5&&h>0&&!world.blocked?.(c.x,h+.12,c.z,.3,1.6);
 return Number.isFinite(h)&&Number.isFinite(slope)&&slope<.65&&Math.abs(h-c.y)<.45&&h>waterLevel(c.x,c.z)+.45&&!world.blocked?.(c.x,h+.12,c.z,.34,1.65);
}
export function makeCheckpoint(world,p,state,boat,ui){
 if(!state?.grounded||state.swim||boat.aboard||ui.photo||ui.cinematic||ui.titleOpen||ui.recovery||(ui.chore&&!ui.chore.climb)||ui.combat?.threat)return null;
 const heading=Math.atan2(Math.sin(state.moveAz??state.az??0),Math.cos(state.moveAz??state.az??0));
 const c={version:1,x:p.x,y:p.y,z:p.z,heading};
 if(ui.chore?.climb)c.line=true;
 if(ui.chore?.climb||world.alpineTrek)c.routeVersion=2;
 return openGround(world,c)?c:null;
}

// A stale but valid checkpoint can be just inside a new prop, a steep patch,
// or a removed camp. Search outward for safe dry ground before going home.
export function recoverCheckpoint(world,c){
 if(!validCheckpoint(c)||c.line)return null;
 if(openGround(world,c))return c;
 for(const r of [0,1,2,3,4,6,8,12,16,24]){
  const n=r===0?1:Math.max(8,Math.ceil(r*4));
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r,h=world.sample(x,z).h;
   if(!Number.isFinite(h)||Math.abs(h-c.y)>Math.max(2.5,r*.9))continue;
   const next={...c,x,y:h,z};if(openGround(world,next))return next;
  }
 }return null;
}