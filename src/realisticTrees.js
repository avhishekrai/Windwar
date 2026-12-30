import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sway } from "./material.js";
import { modelBuffer } from "./modelBuffer.js";
import { cutoutMaterial } from "./alphaMask.js";

let imported=[];
export async function loadRealisticTrees(){
  const response=await fetch("/realistic-trees.glb");
  if(!response.ok)throw Error("Realistic tree models failed to load");
  const asset=await new GLTFLoader().parseAsync(await modelBuffer(response),"");
  const models=[];
  for(let i=1;i<=2;i++){
    const root=asset.scene.getObjectByName("RealisticTree_"+i);
    if(!root)throw Error("Missing tree variant "+i);
    let stem,wood,canopy,foliage;
    root.traverse(m=>{
      if(!m.isMesh)return;
      if(m.material.name==="Bark_C"){stem=m.geometry;wood=m.material;wood.side=T.FrontSide;}
      else if(m.material.name==="Tree_leaf"){
        canopy=m.geometry;foliage=m.material;
      }
    });
    if(!stem||!canopy)throw Error("Incomplete tree variant "+i);
    // The original masks are retained; masked fragments allow normal depth,
    // soft shadow maps and efficient instanced foliage without sorting.
    cutoutMaterial(foliage,.38);
    models.push({stem,wood,canopy,foliage});
  }
  // GLTFLoader shares the leaf material across the variants. Patch it once.
  const leafMaterials=new Set(models.map(m=>m.foliage));
  for(const m of leafMaterials)sway(m);
  for(const m of new Set(models.map(v=>v.wood)))sway(m,false,true);
  imported=models;
  return imported;
}
export const realisticTree=type=>imported[type===2?0:1]||null;
