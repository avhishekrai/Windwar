import assert from "node:assert/strict";
import {expedition,missions,valid} from "./src/kirat.js";
import {foodScenes} from "./src/foodScene.js";
const i=missions.find(m=>m.id==="food").start;
let data=JSON.stringify({i,respect:10,rescue:null,introSeen:true});
const storage={getItem:()=>data,setItem:(_,v)=>data=v};
const phases=[],ui={aamaHouse:{x:8,y:30.5,z:-25},startFood:p=>{phases.push(p);return true}};
const load=()=>expedition(storage,ui);
let game=load();
function run(code,x,z){
 game.act(code);
 return game.update(.016,{x,y:30.66,z},{aboard:false},{cooked:99});
}
assert.equal(run("KeyY",8,-25),undefined);
assert.equal(run("KeyK",9,-21),undefined);
assert.equal(run("KeyK",8,-25).complete,false);
game=load();
assert.equal(game.state.foodPhase,1);
assert.equal(run("KeyY",21.4,-13.7),undefined);
assert.equal(run("KeyY",16.8,-13.7).complete,false);
game=load();
assert.equal(game.state.foodPhase,2);
assert.equal(run("KeyY",16.8,-13.7),undefined);
assert.ok(run("KeyY",21.4,-13.7).complete);
assert.equal(load().state.step,"thread");
assert.equal(load().state.respect,15);
assert.deepEqual(phases,[0,1,2]);
assert.ok(!valid({...game.state,foodPhase:-1}));
for(const clip of Object.values(foodScenes)){
 let last=0;
 for(const cue of clip.cues){
  assert.ok(cue.at>last&&cue.end>cue.at&&cue.end<clip.duration);
  assert.ok(cue.ne&&cue.en&&cue.rms.length>=19*(cue.end-cue.at));
  last=cue.end;
 }
}
console.log("Chapter 3 kitchen, family order, duplicate prevention, saves, reward, Chapter 4 and cue timings passed.");
