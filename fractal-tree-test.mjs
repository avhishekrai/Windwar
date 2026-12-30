import assert from "node:assert/strict";
import * as T from "three";
import {random} from "./src/land.js";
import {fractalBranches,branchPoint} from "./src/fractalBranches.js";
const root={start:new T.Vector3(0,3,0),mid:new T.Vector3(.7,3.2,0),tip:new T.Vector3(1.8,3.9,0),angle:Math.PI/2,radius:.1};
const grow=(depth,broad,seed=44)=>fractalBranches(root,depth,broad,random(seed));
for(const broad of [false,true]){
 const nodes=grow(3,broad);
 assert.equal(nodes.length,14,"binary self-similar tree");
 assert.deepEqual(nodes,grow(3,broad));
 assert.notDeepEqual(nodes,grow(3,broad,45));
 for(const n of nodes){
   assert.ok(n.start.distanceTo(branchPoint(n.parent,n.t))<1e-8);
   assert.ok(n.radius<n.parent.radius*.6);
   assert.ok(n.start.distanceTo(n.tip)<n.parent.start.distanceTo(n.parent.tip)*.8);
   assert.ok(n.order>=1&&n.order<=3);
 }
}
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
 beginPath(){},moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){},translate(){},scale(){}
})})};
T.TextureLoader.prototype.load=function(_,onLoad){let t=new T.Texture();queueMicrotask(()=>onLoad?.(t));return t};
const {treeModel}=await import("./src/trees.js");
const {grove,remove}=await import("./src/flora.js");
const triangles=m=>(m.stem.index.count+(m.canopy?.index.count||0))/3;
for(let species=0;species<5;species++){
 for(let v=0;v<3;v++){
   const low=treeModel(species,v,0),high=treeModel(species,v,3);
   assert.equal(treeModel(species,v,2),high,"shared High/Ultra model");
   for(const g of [low.stem,high.stem,low.canopy,high.canopy].filter(Boolean)){
     for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
     assert.ok(Math.max(...g.index.array)<g.attributes.position.count);
     g.computeBoundingBox();
     assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y>9||g===low.canopy||g===high.canopy);
   }
   assert.ok(triangles(high)>triangles(low));
   assert.ok(triangles(high)<8500,"bounded 3D tree triangles");
   if(species!==4)assert.ok(high.canopy&&high.foliage.alphaTest>0);
   else assert.equal(high.canopy,null);
   if(v===0)console.log("Species",species,"triangles",triangles(low),triangles(high));
 }
}
const parent=new T.Group();
const data={l:0,rocks:[],trees:[[0,0,0,10,0,0,true],[10,0,0,12,1,1,true],[20,0,0,8,0,2,true],[90,0,0,12,0,3,true]]};
const g=grove(parent,data,3);
assert.equal(g.solid.length,4);
g.init(0,0);let instances=0,draws=0;
parent.traverse(m=>{if(m.isInstancedMesh){draws++;instances+=m.count;assert(m.castShadow);}});
assert.ok(instances>=6&&draws<=8);
g.refresh(90,0);assert.equal(g.solid.length,4);
remove(parent);
console.log("Fractal branching, deterministic variants, taper/attachments, valid meshes, masked instancing, LOD and unchanged colliders passed.");
