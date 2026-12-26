import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {loadDeer,createDeer} from "./src/deer.js";
import {loadBoar,createBoar} from "./src/boar.js";
import {loadWolf,createWolf} from "./src/wolf.js";
import {loadBear,createBear} from "./src/bear.js";
import {createImpactRig, intersectAnimals,impact,followShafts} from "./src/animalImpact.js";
import {disposeHitMarks} from "./src/hitEffects.js";
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const nativeFetch=globalThis.fetch;
globalThis.fetch=async (url,...args)=>String(url).startsWith("blob:")?nativeFetch(url,...args):new Response(readFileSync("public"+url));
const world={sample:()=>({h:20,slope:0}),blocked:()=>false};
const v=new T.Vector3(),n=new T.Vector3();
for(const [name,kind,load,create] of [["deer",1,loadDeer,createDeer],["boar",4,loadBoar,createBoar],["wolf",5,loadWolf,createWolf],["bear",6,loadBear,createBear]]){
 const scene=new T.Scene(),rig=createImpactRig();rig.visible=true;
 const a={kind,scale:1,x:0,z:0,y:20,yaw:0,moved:0,speed:0,hp:8,phase:2,mode:"watch",random:()=>.5,rig};
 const model=create(await load(),a,scene);
 for(let i=0;i<30;i++)model.update(1/60,world);
 const center=new T.Vector3().setFromMatrixPosition(rig.parts[0].matrix),origin=center.clone().add(new T.Vector3(0,0,5)),dir=new T.Vector3(0,0,-1);
 const hit=intersectAnimals([a],origin,dir,10);
 assert(hit&&hit.surface?.mesh,name+" actual imported surface captured");
 const shaft=new T.Group();shaft.name="Flying arrow";scene.add(shaft);impact(a,1,dir,shaft,hit);
 const wound=rig.wounds[0];assert(wound.patch,name+" surface-projected mark expected");assert(wound.patch.triangles.length<=288);assert(wound.patch.triangles.length>=3);
 assert(wound.mark.material.isMeshStandardMaterial && wound.mark.material.map);
 assert(shaft.getObjectByName("Blood on arrow shaft"));
 function conforms(){
  const detail=wound.patch.detail,attr=wound.patch.geo.attributes.position;
  let max=0;
  for(let i=0;i<attr.count;i++){
   detail.mesh.getVertexPosition(wound.patch.triangles[i],v).applyMatrix4(detail.mesh.matrixWorld);
   n.fromBufferAttribute(attr,i).add(wound.mark.position);
   max=Math.max(max,n.distanceTo(v));
  }
  assert(max<.0021,name+" surface drift "+max);return max;
 }
 conforms();
 for(let i=0;i<42;i++){
  a.x+=.027;a.yaw+=.004;a.moved=.027;rig.age+=1/60;model.update(1/60,world);followShafts(rig,1/60);
  conforms();
 }
 assert.equal(wound.puff,null);assert(wound.mark.position.distanceTo(hit.point)>.6);
 a.hp=0;rig.age=.95;model.update(1/60,world);followShafts(rig,1/60);conforms();
 rig.visible=false;followShafts(rig,1/60);assert.equal(wound.mark.visible,false);
 disposeHitMarks(rig);assert.equal(rig.wounds.length,0);
 scene.remove(shaft);model.dispose();assert.equal(scene.children.length,0);
 console.log(name+" animated surface mark conforms through motion and collapse, droplets removed");
}
// Also cover a procedural/instanced animal part with a nonuniform transform.
const scene=new T.Scene(),partMesh=new T.Mesh(new T.SphereGeometry(1,24,12),new T.MeshStandardMaterial());
const matrix=new T.Matrix4().compose(new T.Vector3(4,20,1),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.4),new T.Vector3(.6,.9,.45));
const part={mesh:partMesh,matrix,rotation:new T.Euler(),length:1},rig=createImpactRig();
rig.visible=true;rig.parts.push(part);
const a={scale:1,hp:2,y:20,yaw:0,speed:0,rig};
const hit=intersectAnimals([a],new T.Vector3(4,20,5),new T.Vector3(0,0,-1),10);
assert(hit&&hit.surface);
const shaft=new T.Group();scene.add(shaft);impact(a,1,new T.Vector3(0,0,-1),shaft,hit);
const wound=rig.wounds[0];assert(wound.patch);matrix.makeTranslation(4,21,1);followShafts(rig,.5);
for(let i=0;i<wound.patch.triangles.length;i++){
 v.fromBufferAttribute(partMesh.geometry.attributes.position,wound.patch.triangles[i]).applyMatrix4(matrix);
 n.fromBufferAttribute(wound.patch.geo.attributes.position,i).add(wound.mark.position);
 assert(n.distanceTo(v)<.0021);
}
disposeHitMarks(rig);scene.remove(shaft);assert.equal(scene.children.length,0);
console.log("Procedural surface patch conforms to nonuniform transform, cleanup verified.");

