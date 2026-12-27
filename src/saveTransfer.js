import {valid,key} from "./kirat.js";
import {progressKeys,checkpointKey,validCheckpoint} from "./mainMenu.js";
// Transfer only this game's progress between Chrome profiles. No browser state.
const keys=progressKeys;
export function exportProgress(storage){
 const saves={};for(const key of keys){const value=storage.getItem(key);if(value){try{saves[key]=JSON.parse(value);}catch{}}}
 return JSON.stringify({format:"WindwardSave",version:1,saves},null,2);
}
export function importProgress(storage,text){
 const doc=JSON.parse(text);
 if(doc?.format!=="WindwardSave"||doc.version!==1||!doc.saves||typeof doc.saves!=="object")throw Error("Not a Windward save");
 const camp=doc.saves[keys[0]],v1=doc.saves[keys[1]],v2=doc.saves[keys[2]];
 const validObject=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
 if(camp!==undefined&&(!validObject(camp)||!Number.isFinite(camp.wood)||camp.wood<0||!Number.isInteger(camp.level)||camp.level<0||camp.level>3||!Number.isInteger(camp.bow)||camp.bow<1||camp.bow>3||!Number.isFinite(camp.arrows)||camp.arrows<0||!validObject(camp.used)|| (camp.level>0&&(!validObject(camp.site)||!["x","y","z","angle"].every(k=>Number.isFinite(camp.site[k]))))))throw Error("Invalid camp save");
 if(v1!==undefined&&(!validObject(v1)||!Number.isFinite(v1.stage)))throw Error("Invalid old expedition save");
 if(v2!==undefined&&(!validObject(v2)||!Array.isArray(v2.completed)))throw Error("Invalid expedition save");
 if(doc.saves[key]!==undefined&&!valid(doc.saves[key]))throw Error('Invalid Kirat story save');
 const sites=doc.saves['windward.sites'];if(sites!==undefined&&(!Array.isArray(sites)||sites.length>1000||sites.some(v=>typeof v!=='string'||v.length>300)))throw Error('Invalid discoveries save');
 if(doc.saves[checkpointKey]!==undefined&&!validCheckpoint(doc.saves[checkpointKey]))throw Error('Invalid safe-position save');
 const entries=keys.filter(k=>doc.saves[k]!==undefined);
 if(!entries.length)throw Error("This file has no saved progress");
 // All input validation precedes writing. Missing game keys are cleared for a true restore.
 for(const k of keys){if(entries.includes(k))storage.setItem(k,JSON.stringify(doc.saves[k]));else storage.removeItem(k);}
 return entries.length;
}
