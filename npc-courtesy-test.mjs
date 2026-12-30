import assert from "node:assert/strict";
import * as T from "three";
import {planCourtesy,courtesySegment} from "./src/npcCourtesy.js";
import {villagers} from "./src/villagers.js";
const flat={heightAt:()=>20,sample:()=>({h:20,slope:0}),blocked:()=>false};
const p={x:0,y:20,z:0},a={x:0,y:20,z:-1.2},intent={x:0,z:-1,speed:1.6};
assert(planCourtesy(a,p,intent,null,flat)?.kind==="yield");
const wall={...flat,blocked:x=>x>.12};
assert(planCourtesy(a,p,intent,null,wall)?.points[0].x<-.7,"Use open side, not wall");
const narrow={...flat,blocked:x=>Math.abs(x)>.12};
assert.equal(planCourtesy(a,p,intent,null,narrow),null,"Do not push through a narrow corridor");
assert.equal(planCourtesy({...a,y:22},p,intent,null,flat),null,"No yielding on different floors");
assert.equal(planCourtesy(a,p,{x:0,z:1,speed:2},null,flat),null,"Do not evade a player walking away");
assert.equal(planCourtesy(a,p,intent,null,flat,{bounds:[-.25,.25,-2,1]}),null,"Respect family courtyard bounds");
assert.equal(courtesySegment(a,{x:0,z:1},p,flat),null,"Never sweep through Kiran");
const input=new EventTarget();
globalThis.addEventListener=input.addEventListener.bind(input);
globalThis.document={pointerLockElement:{},getElementById:()=>null};
T.TextureLoader.prototype.load=()=>new T.Texture();
const {controls}=await import("./src/control.js");
const root=new T.Group(),bones={};
for(const side of ["l","r"])for(const name of ["thigh_","calf_","foot_"]){
 bones[name+side]=new T.Object3D();root.add(bones[name+side]);
}
const hero={root,boneByName:bones,animate(){}},world={...flat,scene:new T.Scene()};
const ui={sensitivity:1,boat:{aboard:false,yaw:()=>0,update(){},root:{position:new T.Vector3(100,20,100)}}};
const {person,tick}=villagers(world,ui);
const npc=person([0,-2],null,"Tara","sweep");
npc.visible=true;
world.household={duty:()=>"idle"};
const controller=controls(hero,new T.PerspectiveCamera(56),world,{},ui);
const frame=(dt=1/60)=>{controller.update(dt);tick(dt,root.position,{stage:0,step:"bag"},12,0,{});};
const key=(code,on)=>input.dispatchEvent(Object.assign(new Event(on?"keydown":"keyup",{cancelable:true}),{code}));
let min=Infinity,yielded=false;
key("KeyW",true);
for(let i=0;i<300;i++){frame();min=Math.min(min,Math.hypot(root.position.x-npc.position.x,root.position.z-npc.position.z));yielded||=npc.userData.yielding;}
key("KeyW",false);frame();
assert(yielded,"NPC noticed Kiran's actual input");
assert(root.position.z<-3.3,"Kiran can keep walking straight");
assert(Math.abs(npc.position.x)>.68,"NPC visibly stepped sideways");
assert(min>=.61-.002,"No overlap while Kiran passes");
assert(!world.playerMoveIntent,"Release movement intent");
controller.reset(0,0);npc.position.set(0,20,2);npc.visible=true;
world.household={duty(actor,dt){if(actor.name==="Tara"){const v=actor.root.position,d=Math.hypot(v.x,v.z+2);if(d>.03){v.x+=(0-v.x)*Math.min(dt*1.1/d,1);v.z+=(-2-v.z)*Math.min(dt*1.1/d,1);}}return "idle";}};
let detoured=false;min=Infinity;
for(let i=0;i<720;i++){frame();min=Math.min(min,Math.hypot(root.position.x-npc.position.x,root.position.z-npc.position.z));detoured||=npc.userData.yielding;}
assert(detoured,"NPC navigates around stationary Kiran instead of waiting");
assert(npc.position.z<-1.8&&Math.abs(npc.position.x)<.16,"NPC resumes original route");
assert(min>=.61-.002,"Moving NPC cannot pass through player");
// Explicit conversation keeps a resident stationary; approaching in silence
// and approaching to converse are separate interactions.
world.household={duty:()=>"idle"};npc.position.set(0,20,-1.2);controller.reset(0,0);ui.npcSpeech={speaker:"Tara",amount:0};
key("KeyW",true);for(let i=0;i<120;i++)frame();key("KeyW",false);
assert(Math.abs(npc.position.x)<.01&&!npc.userData.yielding,"No interruption during actual dialogue");
assert(Math.hypot(root.position.x-npc.position.x,root.position.z-npc.position.z)>=.61-.002);
console.log("NPC courtesy: safe proactive side-step, open-side choice, stationary-player detour, route resumption, walls, floors, family boundaries, and dialogue checked.");
