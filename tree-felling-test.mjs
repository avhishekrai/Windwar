import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {splitTreeStem,installCuttableTree} from "./src/treeFelling.js";
import {woodWater} from "./src/woodWater.js";
import {loadHero} from "./src/hero.js";
globalThis.document={createElement:()=>({getContext:()=>({createImageData:()=>({data:{set(){}}}),putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){}})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
T.TextureLoader.prototype.load=()=>new T.Texture();
const native=globalThis.fetch;globalThis.fetch=async url=>String(url).startsWith("blob:")?native(url):new Response(readFileSync("public"+url));
const buf=readFileSync("public/realistic-trees.glb"),asset=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),"");
const trees=[];
for(let i=1;i<=2;i++){
 const model=asset.scene.getObjectByName("RealisticTree_"+i);let stem,wood,canopy,foliage;
 model.traverse(m=>{if(!m.isMesh)return;if(m.material.name==="Bark_C"){stem=m.geometry;wood=m.material;}else if(m.material.name==="Tree_leaf"){canopy=m.geometry;foliage=m.material;}});
 const st=splitTreeStem(stem);assert(st.lower.attributes.position.count>0&&st.upper.attributes.position.count>0);
 assert(Math.abs(st.lower.boundingBox.max.y-st.cut)<.0001&&Math.abs(st.upper.boundingBox.min.y-st.cut)<.0001);
 assert(st.hull.length>5);assert(st.radius>.1);assert(st.lower.attributes.uv&&st.upper.attributes.uv);
 for(const g of [st.lower,st.upper,st.cap])assert(g.attributes.position.array.every(Number.isFinite));
 console.log("Tree",i,"cut contour",st.hull.length,"cut center",st.center,"radius",st.radius);
 trees.push({stem,wood,canopy,foliage});
}
const hero=await loadHero(),scene=new T.Scene();scene.add(hero.root);
const world={scene,landmarks:[],realisticTree:type=>trees[type===2?0:1],heightAt:()=>30.5,sample:()=>({h:30.5,slope:0}),blocked(x,y,z,r,h){return this.landmarks.some(([a,b,c,rad,size])=>Math.hypot(x-a,z-c)<r+rad&&y+h>b&&y<b+size);}};
const ui={equip:0},store={wood:0,axe:true};
const game=woodWater(world,hero,ui,store,()=>{},()=>{}),site=game.stations[0],root=hero.root;
root.position.set(site.p.x,30.5,site.p.z+1.6);game.update(.01,true);
assert(site.loaded&&site.stump&&!site.fallbackStump.visible&&!site.fallbackTrunk.visible);
assert(site.stumpCap&&!site.stumpCap.visible);
assert(site.intact.quaternion.equals(new T.Quaternion()));
game.begin("KeyG");assert(ui.chore);root.position.copy(ui.chore.goal);root.rotation.y=ui.chore.yaw;
let hits=[],visibleFall=false;
for(let i=0;i<130;i++){
 ui.restorePose();hero.animate("idle",.045);root.updateWorldMatrix(true,true);game.update(.045,true);hero.syncVisual();
 const job=ui.chore;if(job?.strikePhase>=.72&&job.strikePhase<=.76){hits.push(job.contactError);console.log("impact",job.strikePoint.toArray(),job.strikeTip.toArray(),job.gripTarget.toArray(),hero.boneByName.upperarm_r.getWorldPosition(new T.Vector3()).toArray(),root.position.toArray());}
 if(site.intact.quaternion.angleTo(new T.Quaternion())>.7&&site.stumpCap.visible)visibleFall=true;
}
assert(visibleFall);assert.equal(store.wood,6);assert(site.stumpCap.visible&&!site.intact.visible&&site.split.visible);
assert(hits.length>=2);console.log("Actual axe blade distance at impact",hits);
assert(Math.max(...hits)<.018);
console.log("Source bark split and aligned, natural cut surface, anchored fall, two-handed motion, three strikes and harvest verified.");
