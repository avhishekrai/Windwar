// Nims uses a centimetre-space Mixamo rig while Kiran uses metre-space
// mapped joints. The existing world-space terrain foothold solver works for
// both; preserve the guide's animated pose before each correction.
import {plantFeet,clearFooting} from "./footing.js";
export function guideFooting(actor,model){
 const bone=name=>model.getObjectByName("mixamorig"+name);
 const bones={pelvis:bone("Hips")};
 for(const [side,name] of [["l","Left"],["r","Right"]]){
  for(const [key,suffix] of [["thigh","UpLeg"],["calf","Leg"],["foot","Foot"],["ball","ToeBase"]])bones[key+"_"+side]=bone(name+suffix);
 }
 const rig={root:actor,boneByName:bones};
 const joints=Object.entries(bones).filter(([name,b])=>b&&name!=="pelvis"&&!name.startsWith("ball")).map(([,b])=>b);
 let saved=[];
 function undo(){for(const [bone,q] of saved)bone.quaternion.copy(q);saved=[];}
 function clear(){undo();clearFooting(rig);}
 function apply(world,dt,moving){
  undo();
  if(joints.length!==6)return;
  saved=joints.map(b=>[b,b.quaternion.clone()]);
  plantFeet(rig,world,{dt,moving,clip:moving?"walk":"idle"});
 }
 return {apply,undo,clear,bones};
}