
import assert from "node:assert/strict";
import {progressKeys,backupPrefix,snapshotProgress,hasProgress,archiveProgress,newGame,archives,restoreArchive,chapterRows,checkpointKey,validCheckpoint,readCheckpoint,openGround,makeCheckpoint} from "./src/mainMenu.js";
import {missions,key} from "./src/kirat.js";
import {exportProgress,importProgress} from "./src/saveTransfer.js";
class Storage {
 constructor(entries={}){this.data=new Map(Object.entries(entries));this.rejectWrites=false}
 get length(){return this.data.size}
 key(i){return [...this.data.keys()][i]??null}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){if(this.rejectWrites)throw Error("quota");this.data.set(k,String(v))}
 removeItem(k){this.data.delete(k)}
}
const camp={wood:40,stone:20,level:1,bow:1,arrows:15,used:{},site:{x:10,y:30.5,z:-20,angle:0}};
const story={i:3,respect:5,rescue:null,introSeen:true};
const cp={version:1,x:10,y:30.5,z:-20,heading:.5};
const seed={"windward.camp.1":JSON.stringify(camp),[key]:JSON.stringify(story),"windward.sites":JSON.stringify(["Sunrise Ridge","Udhauli Courtyard"]),[checkpointKey]:JSON.stringify(cp),quality:"3",renderResolution:"native",unrelated:"untouchable","windward.backup.1.old":"unrelated recovery"};
const store=new Storage(seed);
assert(hasProgress(store));const before=snapshotProgress(store);
const first=newGame(store);assert(first.startsWith(backupPrefix));assert(!hasProgress(store));
for(const k of ["quality","renderResolution","unrelated","windward.backup.1.old"])assert.equal(store.getItem(k),seed[k]);
assert.deepEqual(archives(store)[0].entries,before);
assert.equal(restoreArchive(store,first),null);assert.deepEqual(snapshotProgress(store),before);
const a=archiveProgress(store,"collision",123),b=archiveProgress(store,"collision",123);assert.notEqual(a,b);assert(archives(store).some(v=>v.id===a));assert(archives(store).some(v=>v.id===b));
store.setItem(key,JSON.stringify({...story,i:7}));const changed=snapshotProgress(store);
const prior=restoreArchive(store,first);assert.equal(JSON.parse(store.getItem(key)).i,3);assert.deepEqual(archives(store).find(v=>v.id===prior).entries,changed);
const blocked=new Storage(seed);blocked.rejectWrites=true;assert.throws(()=>newGame(blocked));assert.deepEqual(snapshotProgress(blocked),before);
assert.equal(blocked.getItem("quality"),"3");
const empty=new Storage({quality:"2",other:"keep"});assert.equal(newGame(empty),null);assert.equal(empty.getItem("quality"),"2");assert(!hasProgress(empty));
for(let stage=0;stage<=12;stage++){
 const rows=chapterRows(missions,stage);assert.equal(rows.length,12);
 assert.equal(rows.filter(r=>r.status==="completed").length,stage);
 assert.equal(rows.filter(r=>r.status==="current").length,stage===12?0:1);
 assert.equal(rows.filter(r=>r.status==="locked").length,Math.max(0,11-stage));
}
const world={sample:()=>({h:30.5,slope:.15}),blocked:()=>false};
assert(validCheckpoint(cp));assert.deepEqual(readCheckpoint(store),cp);assert(openGround(world,cp));
assert(!openGround({...world,blocked:()=>true},cp));assert(!openGround({...world,sample:()=>({h:0,slope:.1})},cp));assert(!openGround({...world,sample:()=>({h:30.5,slope:.8})},cp));
const p={x:cp.x,y:cp.y,z:cp.z};assert.deepEqual(makeCheckpoint(world,p,{grounded:true,moveAz:.5},{aboard:false},{}),cp);
for(const [state,boat,ui] of [[{grounded:false},{aboard:false},{}],[{grounded:true,swim:true},{aboard:false},{}],[{grounded:true},{aboard:true},{}],[{grounded:true},{aboard:false},{cinematic:true}],[{grounded:true},{aboard:false},{titleOpen:true}]])assert.equal(makeCheckpoint(world,p,state,boat,ui),null);
const portable=exportProgress(store),other=new Storage({quality:"1",unrelated:"preserve"});assert.equal(importProgress(other,portable),4);assert.equal(other.getItem("quality"),"1");assert.equal(other.getItem("unrelated"),"preserve");assert.deepEqual(readCheckpoint(other),cp);
assert.deepEqual(JSON.parse(other.getItem("windward.sites")),["Sunrise Ridge","Udhauli Courtyard"]);
console.log("Verified recoverable New Game, unique backup slots, cancellation-safe quota failure, backup restoration, chapter states, grounded checkpoints, and portable saves without unrelated data loss.");
