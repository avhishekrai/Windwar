import assert from "node:assert/strict";
import {exportProgress,importProgress} from "./src/saveTransfer.js";
import {archiveProgress,newGame,restoreArchive} from "./src/mainMenu.js";
import {validCropPlots} from "./src/playerCrops.js";
import {expedition,missions,key} from "./src/kirat.js";
class Storage{constructor(){this.map=new Map()}get length(){return this.map.size}key(i){return [...this.map.keys()][i]??null}getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}removeItem(k){this.map.delete(k)}}
const s=new Storage(),k="windward.camp.1";
const old={wood:14,level:0,bow:0,arrows:0,hides:0,used:{}};
const camp={...old,water:5,seeds:7,millet:12,dokoCarrying:true,cropPlots:{"12.50,-22.72":{planted:true,growth:.63,moisture:.34}},woodCutAt:{"deadwood-a":123456789}};
assert(validCropPlots(camp.cropPlots));s.setItem(k,JSON.stringify(camp));s.setItem("unrelated","keep");
const exported=exportProgress(s),archive=newGame(s);
assert.equal(s.getItem(k),null);restoreArchive(s,archive);assert.deepEqual(JSON.parse(s.getItem(k)),camp);
const other=new Storage();assert.equal(importProgress(other,exported),1);assert.deepEqual(JSON.parse(other.getItem(k)),camp);
assert.equal(s.getItem("unrelated"),"keep");
for(const bad of [{water:9},{water:1.7},{seeds:-1},{millet:1e7},{dokoCarrying:"yes"},{cropPlots:{"bad":{planted:true,growth:.5,moisture:.3}}},{cropPlots:{"12.50,-22.72":{planted:true,growth:1.1,moisture:.3}}},{woodCutAt:{a:-3}}]){
 const before=s.getItem(k);
 assert.throws(()=>importProgress(s,JSON.stringify({format:"WindwardSave",version:1,saves:{[k]:{...camp,...bad}}})),/Invalid village farming supplies/);
 assert.equal(s.getItem(k),before);
}
assert.equal(importProgress(other,JSON.stringify({format:"WindwardSave",version:1,saves:{[k]:old}})),1);
assert.deepEqual(JSON.parse(other.getItem(k)),old);
const storyStorage=new Storage();storyStorage.setItem(key,JSON.stringify({i:missions[2].start,respect:0,rescue:null,introSeen:true}));
const mission=expedition(storyStorage,{}),p={x:0,y:30,z:0},boat={aboard:false,root:{position:{x:0,z:-122}}};
assert.match(mission.objective(p,boat,{millet:1,water:0,cooked:0,bow:0,arrows:0}).destination,/water stand/);
assert.match(mission.objective(p,boat,{millet:1,water:1,cooked:0,bow:0,arrows:0}).destination,/cook food/);
console.log("Village crop/water/wood/doko save export, archive, recovery, validation and legacy migration passed.");