import assert from 'node:assert/strict';
import * as T from 'three';
import {bodyBlocks,peopleCollisions,clearPersonOverlap} from './src/peopleCollision.js';
import {villagers} from './src/villagers.js';

const p=new T.Vector3(0,20,0);
assert(bodyBlocks(0,2,0,-2,20.16,.29,1.55,p),'Sweep must prevent tunneling');
assert(!bodyBlocks(.7,2,.7,-2,20.16,.29,1.55,p),'A clear side lane is traversable');
assert(!bodyBlocks(0,2,0,-2,22,.29,1.55,p),'Different floors do not collide');
assert(!bodyBlocks(.2,0,.4,0,20.16,.29,1.55,p),'Existing overlap may retreat');
assert(bodyBlocks(.2,0,-.8,0,20.16,.29,1.55,p),'Existing overlap cannot cross through the person');
const input=new EventTarget();
globalThis.addEventListener=input.addEventListener.bind(input);
globalThis.document={pointerLockElement:{},getElementById:()=>null};
T.TextureLoader.prototype.load=()=>new T.Texture();
const {controls}=await import('./src/control.js');
const root=new T.Group(),bones={};
for(const side of ['l','r'])for(const name of ['thigh_','calf_','foot_']){
 bones[name+side]=new T.Object3D();root.add(bones[name+side]);
}
const hero={root,boneByName:bones,animate(){}};
const world={scene:new T.Scene(),heightAt:()=>20,sample:()=>({h:20,slope:0}),blocked:()=>false};
const ui={sensitivity:1,boat:{aboard:false,yaw:()=>0,update(){},root:{position:new T.Vector3(100,20,100)}}};
const {person,tick}=villagers(world,ui);
const npc=person([0,-2],null,'Tara','special');npc.visible=true;
const controller=controls(hero,new T.PerspectiveCamera(56),world,{},ui);
const ev=(type,code)=>input.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code}));
const run=(frames,dt=1/60)=>{for(let i=0;i<frames;i++)controller.update(dt)};
const key=(code,held)=>ev(held?'keydown':'keyup',code);
function distance(){return Math.hypot(root.position.x-npc.position.x,root.position.z-npc.position.z)}
key('KeyW',true);run(180);
assert(root.position.z<-1.2&&root.position.z> -1.4&&distance()>=.61-.001,'Walking stops at body');
key('ShiftLeft',true);run(120,.06);
assert(root.position.z> -1.4&&distance()>=.61-.001,'Running on slow frames cannot tunnel');
key('ShiftLeft',false);
key('Space',true);run(120);key('Space',false);
assert(root.position.z> -1.4&&distance()>=.61-.001,'Jump cannot pass through body');
key('KeyW',false);key('KeyD',true);run(45);key('KeyD',false);key('KeyW',true);run(120);key('KeyW',false);
assert(root.position.z< -3,'Player can walk around the person');
controller.reset(0,-2);run(1);
assert(distance()>=.61-.001,'Continue overlap resolves to free ground');
npc.visible=false;controller.reset(0,0);key('KeyW',true);run(100);key('KeyW',false);
assert(root.position.z< -2.1,'Hidden NPC does not create invisible wall');
npc.visible=true;
controller.reset(0,-1.1);tick(.016,root.position,{stage:0,step:'bag'},12,0,{});
assert.match(ui.talkPrompt,/Tara/,'Conversation still works outside the contact radius');
// Ordinary resident and player share the same lane: resident yields/steers.
const walking=person([3,3],null,'Bir','sweep');walking.visible=true;
root.position.set(3.8,20,3.3);let min=Infinity;
for(let i=0;i<200;i++){
 tick(.05,root.position,{stage:0,step:'bag'},12,0,{});
 min=Math.min(min,Math.hypot(walking.position.x-root.position.x,walking.position.z-root.position.z));
}
assert(min>=.61-.001,'Walking resident cannot move through player');
// Direct scripted target attempts to cross into player.
world.household={duty(a){if(a.name==='Bir'){a.root.position.x=root.position.x;a.root.position.z=root.position.z;return 'idle'}}};
walking.position.set(4.6,20,3.3);
tick(.05,root.position,{stage:0,step:'bag'},22,0,{});
assert(Math.hypot(walking.position.x-root.position.x,walking.position.z-root.position.z)>=.61-.001,'Scripted actor yields');
console.log('Moving body collision: sweep, walk, sprint, jump, side passage, old save recovery, hidden NPC, conversation and resident avoidance passed.');