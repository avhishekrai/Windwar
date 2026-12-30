export const boatSaveKey="windward.boat.1";
export function validBoatSave(v){
 return !!v&&v.version===1&&[v.x,v.z,v.yaw].every(Number.isFinite)&&typeof v.aboard==="boolean"&&v.x>=-450&&v.x<=350&&v.z>=-420&&v.z<=-95&&Math.abs(v.yaw)<=Math.PI*2;
}
export function readBoatSave(storage){try{const v=JSON.parse(storage.getItem(boatSaveKey));return validBoatSave(v)?v:null}catch{return null}}
export function writeBoatSave(storage,v){if(!validBoatSave(v))return false;try{storage.setItem(boatSaveKey,JSON.stringify(v));return true}catch{return false}}