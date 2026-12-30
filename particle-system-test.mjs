import assert from "node:assert/strict";
import * as T from "three";
import {ParticlePool,particleKinds as K,createEnvironmentParticles} from "./src/environmentParticles.js";
import {trail} from "./src/land.js";
const pool=new ParticlePool(2);
assert(pool.emit({kind:K.dust,x:1,y:2,z:3,life:.1}));
assert(pool.emit({kind:K.leaf,x:2,y:3,z:4,life:2,floor:0}));
assert(!pool.emit({kind:K.snow,x:3,y:4,z:5}));
pool.update(.12,0,0,new T.Vector3());
assert.equal(pool.count,1);assert.equal(pool.kind[0],K.leaf);assert(pool.emit({kind:K.snow,x:1,y:1,z:1,life:.2}));
for(let i=0;i<25;i++)pool.update(.1,0,0,new T.Vector3());
assert.equal(pool.count,0,"slots recycle after lifetime");
function rig(h){
 const root=new T.Group(),head=new T.Object3D(),l=new T.Object3D(),r=new T.Object3D();
 head.position.y=1.65;l.position.set(-.12,.1,0);r.position.set(.12,.1,0);
 root.add(head,l,r);root.position.y=h;root.updateMatrixWorld();
 return {root,boneByName:{head,foot_l:l,foot_r:r},visual:{breathing:{phase:.63}}};
}
function sceneAt(h,opts={}){
 const scene=new T.Scene(),world={scene,snowDepth:opts.snowDepth||0,alpineTrek:!!opts.alpine,sample:()=>({h,slope:0}),campCovered:opts.sheltered?()=>true:()=>false};
 const hero=rig(h),parts=createEnvironmentParticles(world,hero,3),p=new T.Vector3(trail(0),opts.pY??h,0);
 return {world,hero,parts,p};
}
function walk(s,conditions={}){
 for(let i=0;i<90;i++){s.p.z-=.03;s.p.x=trail(s.p.z);s.hero.root.position.copy(s.p);s.hero.root.updateMatrixWorld(true);s.parts.tick(s.p,{grounded:true,moving:true,fast:false,az:0},1/60,{active:true,day:1,...conditions});}
}
const dry=sceneAt(10);walk(dry);
assert.ok(dry.parts.pool.emitted[K.dust]>0);
assert.ok(dry.parts.pool.emitted[K.pollen]>0);
assert.equal(dry.parts.mesh.geometry.instanceCount,dry.parts.pool.count);
assert.equal(dry.parts.mesh.layers.mask,2);
const snow=sceneAt(280,{snowDepth:.15,alpine:true});walk(snow,{cold:.85});
assert.ok(snow.parts.pool.emitted[K.snow]>0);
assert.ok(snow.parts.pool.emitted[K.breath]>0);assert.equal(snow.parts.pool.emitted[K.dust],0);
const wet=sceneAt(10);walk(wet,{weather:.9});assert.ok(wet.parts.pool.emitted[K.splash]>0);assert.equal(wet.parts.pool.emitted[K.dust],0);
const indoor=sceneAt(10,{sheltered:true});walk(indoor,{weather:.9});assert.equal(indoor.parts.pool.emitted[K.splash],0);assert.equal(indoor.parts.pool.emitted[K.pollen],0);
const boat=sceneAt(-.15,{pY:0});walk(boat,{boat:true});assert.equal(boat.parts.pool.emitted[K.splash],0);
const inactive=sceneAt(10);walk(inactive,{active:false});assert.equal(inactive.parts.pool.count,0);
// Paved Than and ordinary meadow must never emit walking leaves or dust.
for(const weather of [0,.9]){const paved=sceneAt(30.5);paved.p.set(-1.3,30.5,-35.4);
 for(let i=0;i<88;i++){paved.p.z-=.015;paved.hero.root.position.copy(paved.p);paved.hero.root.updateMatrixWorld(true);paved.parts.tick(paved.p,{grounded:true,moving:true,fast:false,az:0},1/60,{active:true,day:0,weather});}
 for(const k of [K.dust,K.leaf,K.splash])assert.equal(paved.parts.pool.emitted[k],0);}
const meadow=sceneAt(30.5);meadow.p.set(8,30.5,-17);for(let i=0;i<90;i++){meadow.p.x+=.022;meadow.hero.root.position.copy(meadow.p);meadow.hero.root.updateMatrixWorld(true);meadow.parts.tick(meadow.p,{grounded:true,moving:true},1/60,{active:true,day:0});}assert.equal(meadow.parts.pool.emitted[K.leaf],0);assert.equal(meadow.parts.pool.emitted[K.dust],0);
const before=dry.parts.pool.emitted.reduce((a,b)=>a+b,0);
dry.p.x+=200;dry.hero.root.position.copy(dry.p);dry.hero.root.updateMatrixWorld(true);dry.parts.tick(dry.p,{grounded:true,moving:false},1/60,{active:true,day:0});
assert.equal(dry.parts.pool.count,0,"teleport clears stale world particles");
assert.ok(dry.parts.pool.emitted.reduce((a,b)=>a+b,0)<=before+1);
console.log("Recycling capacity, single instanced draw, dry/snow/wet foot contacts, cold breath, indoor and boat exclusions, teleport cleanup verified.");
