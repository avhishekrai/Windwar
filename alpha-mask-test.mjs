import assert from "node:assert/strict";
import * as T from "three";
import {grassMask,maskMipmaps,maskCoverage,prepareMaskTexture,cutoutMaterial} from "./src/alphaMask.js";
const rgba=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=(y*64+x)*4;
  rgba.set([75,120,30,(x%4===0&&y%4!==3)?255:0],i);
}
const levels=maskMipmaps(rgba,64,64,.38);
assert.equal(levels.length,7);
assert.equal(maskCoverage(levels[0].data,.38),maskCoverage(rgba,.38));
const raw=levels[0].data;assert.equal(raw[7],0);assert.ok(raw[4]>0,"transparent edge color retained");
assert.ok(levels[2].data.some((a,i)=>i%4===3&&a>=97),"fine cutouts retained in lower mip");
for(const level of levels){assert.equal(level.data.length,level.width*level.height*4);assert.ok(level.data instanceof Uint8Array);}
const grass=grassMask(),base=grass.image.data;
assert.equal(grass.mipmaps.length,8);assert.ok(grass.isDataTexture&&grass.userData.coverageMask&&!grass.generateMipmaps);
assert.ok(maskCoverage(base,.4)>.20&&maskCoverage(base,.4)<.57);
assert.equal(base[3],0);
assert.ok(base[(64*32+32)*4+3]>200);
assert.equal(base[(127*64)*4+3],0);
globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>({
 beginPath(){},moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){},translate(){},scale(){}
})})};
T.TextureLoader.prototype.load=function(_,onLoad){let t=new T.Texture();queueMicrotask(()=>onLoad?.(t));return t};
const {sway}=await import("./src/material.js");
const separate=new T.Texture(),leaf=cutoutMaterial(new T.MeshLambertMaterial({map:grass,alphaMap:separate}),.38);
assert.equal(leaf.transparent,false);assert.equal(leaf.depthWrite,true);
sway(leaf);
assert.equal(leaf.userData.windDepth.map,grass);assert.equal(leaf.userData.windDepth.alphaMap,separate);assert.equal(leaf.userData.windDepth.alphaTest,leaf.alphaTest);
const {meadow,remove}=await import("./src/flora.js");
const group=meadow(new T.Scene(),100,100,()=>({h:30,slope:0}),2);
let maskedGrass;
group.traverse(m=>{if(m.isInstancedMesh&&m.material.map?.userData.coverageMask)maskedGrass=m;});
assert.ok(maskedGrass&&maskedGrass.count>1000);
assert.equal(maskedGrass.geometry.attributes.uv.count,maskedGrass.geometry.attributes.position.count);
assert.equal(maskedGrass.geometry.attributes.position.count,30);
assert.equal(maskedGrass.material.alphaTest,.4);
remove(group);
// Make a tiny image-source stub and verify exact source orientation and GLTF UV transforms.
const image={width:2,height:2};
globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){return{data:new Uint8ClampedArray([1,2,3,255,4,5,6,0,7,8,9,255,10,11,12,0])}}})})};
const tex=new T.Texture(image);tex.flipY=true;tex.channel=1;tex.repeat.set(2,3);
const baked=prepareMaskTexture(tex,.38);
assert.equal(baked.image.data[0],7);assert.equal(baked.flipY,false);assert.equal(baked.channel,1);assert.equal(baked.repeat.y,3);
assert.equal(prepareMaskTexture(tex,.38),baked);
console.log("Coverage-preserving mipmaps, transparent edge color, grass alpha, original triangle budget, shadow parity, texture orientation and instanced meadow verified.");
