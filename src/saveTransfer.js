import {boatSaveKey,validBoatSave} from "./boatSave.js";
import { validEconomy } from "./economy.js";
import {valid,key} from "./kirat.js";
import {npcSaveKey,validNpcSave} from "./npcBrain.js";
import {validCropPlots} from "./playerCrops.js";
import {progressKeys,checkpointKey,validCheckpoint,importSnapshot} from "./mainMenu.js";
// Transfer only this game's progress between Chrome profiles. No browser state.
const keys=progressKeys;
export function exportProgress(storage){
 const saves={};for(const key of keys){const value=storage.getItem(key);if(value){try{saves[key]=JSON.parse(value);}catch{}}}
 return JSON.stringify({format:"WindwardSave",version:1,saves},null,2);
}
export function importProgress(storage,text){
 const doc=JSON.parse(text);
 if(doc?.format!=="WindwardSave"||doc.version!==1||!doc.saves||typeof doc.saves!=="object"||Array.isArray(doc.saves))throw Error("Not a Windward save");
 const camp=doc.saves[keys[0]],v1=doc.saves[keys[1]],v2=doc.saves[keys[2]];
 const validObject=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
 if(camp!==undefined&&(!validObject(camp)||!Number.isFinite(camp.wood)||camp.wood<0||!Number.isInteger(camp.level)||camp.level<0||camp.level>3||!Number.isInteger(camp.bow)||camp.bow<0||camp.bow>3||!Number.isFinite(camp.arrows)||camp.arrows<0||!validObject(camp.used)|| (camp.level>0&&(!validObject(camp.site)||!["x","y","z","angle"].every(k=>Number.isFinite(camp.site[k]))))))throw Error("Invalid camp save");
 const nonNegative=["stone","rope","hides","meat","eggs","milk","cooked","fuel","mealsCooked","mealsEaten","hunted","layAt"];
 const validPoint=p=>validObject(p)&&["x","y","z"].every(k=>Number.isFinite(p[k]))&&Math.abs(p.x)<=5100&&Math.abs(p.z)<=5100&&p.y>=-30&&p.y<1500;
 if(camp!==undefined&&(nonNegative.some(k=>camp[k]!=null&&(!Number.isFinite(camp[k])||camp[k]<0))||camp.friends!=null&&(!Array.isArray(camp.friends)||camp.friends.some(v=>typeof v!=="string"))||camp.milkAt!=null&&!validObject(camp.milkAt)||camp.site!=null&&(!validPoint(camp.site)||!Number.isFinite(camp.site.angle))||camp.fire!=null&&!validPoint(camp.fire)))throw Error("Invalid inventory or camp location");
 if(camp!==undefined){
  if(!validEconomy(camp))throw Error("Invalid trade records");
  const count=k=>camp[k]==null||Number.isSafeInteger(camp[k])&&camp[k]>=0&&camp[k]<=1000000;
  const fields=camp.cropPlots;const timestamps=camp.woodCutAt;
  if(!count("water")||camp.water>8||!count("seeds")||!count("millet")||camp.dokoCarrying!=null&&typeof camp.dokoCarrying!=="boolean"||["axe","pickaxe"].some(k=>camp[k]!=null&&typeof camp[k]!=="boolean")||
   fields!=null&&!validCropPlots(fields)||
   timestamps!=null&&(!validObject(timestamps)||Object.keys(timestamps).length>64||Object.entries(timestamps).some(([k,v])=>k.length>64||!Number.isFinite(v)||v<0)))throw Error("Invalid village farming supplies");
 }
 if(v1!==undefined&&(!validObject(v1)||!Number.isFinite(v1.stage)))throw Error("Invalid old expedition save");
 if(v2!==undefined&&(!validObject(v2)||!Array.isArray(v2.completed)))throw Error("Invalid expedition save");
 if(doc.saves[key]!==undefined&&!valid(doc.saves[key]))throw Error('Invalid Kirat story save');
 const sites=doc.saves['windward.sites'];if(sites!==undefined&&(!Array.isArray(sites)||sites.length>1000||sites.some(v=>typeof v!=='string'||v.length>300)))throw Error('Invalid discoveries save');
 if(doc.saves[checkpointKey]!==undefined&&!validCheckpoint(doc.saves[checkpointKey]))throw Error('Invalid safe-position save');
 if(doc.saves[npcSaveKey]!==undefined&&!validNpcSave(doc.saves[npcSaveKey]))throw Error("Invalid villager memories");
 if(doc.saves[boatSaveKey]!==undefined&&!validBoatSave(doc.saves[boatSaveKey]))throw Error("Invalid boat save");
 const entries=keys.filter(k=>doc.saves[k]!==undefined);
 if(!entries.length)throw Error("This file has no saved progress");
 // Validate before touching progress, then preserve a recoverable copy and replace atomically.
 const snapshot={};for(const k of entries)snapshot[k]=JSON.stringify(doc.saves[k]);
 return importSnapshot(storage,snapshot);
}
