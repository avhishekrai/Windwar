
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
globalThis.window={URL:URL,innerWidth:1000,innerHeight:700};
const originalLoad=T.TextureLoader.prototype.load;
T.TextureLoader.prototype.load=function(url){const t=new T.Texture();t.userData.embeddedUrl=url;return t};
const raw=fs.readFileSync("main t pose.fbx");
const source=new FBXLoader().parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),"");
T.TextureLoader.prototype.load=originalLoad;
source.updateMatrixWorld(true);
const original=source.getObjectByName("Character");
assert(original?.isSkinnedMesh,"Expected supplied Mixamo skinned mesh");
const g=mergeVertices(original.geometry,1e-5);
const pos=g.attributes.position, normal=g.attributes.normal, uv=g.attributes.uv, ids=g.attributes.skinIndex, weights=g.attributes.skinWeight;
const n=pos.count, iCount=g.index.count;
const all=[];source.traverse(o=>{if(o.isBone)all.push(o)});
const remap=original.skeleton.bones.map(b=>all.indexOf(b));
assert(remap.every(i=>i>=0));assert(all.length<256);
const scale=.00975;  // FBX centimetres -> metres, same standing height as the original player.
const box=new T.Box3().setFromObject(source);
const rootCentreX=original.skeleton.bones.find(o=>o.name==="mixamorigHips").getWorldPosition(new T.Vector3()).x;
const offset=new T.Vector3(-rootCentreX*scale,-box.min.y*scale,0);
const p=new T.Vector3(),q=new T.Quaternion(),worldScale=new T.Vector3();
const rigid=all.map(b=>{b.matrixWorld.decompose(p,q,worldScale);return new T.Matrix4().compose(p.clone().multiplyScalar(scale).add(offset),q.clone(),new T.Vector3(1,1,1));});
const bones=all.map((b,i)=>{
 const pi=all.indexOf(b.parent);const local=pi<0?rigid[i].clone():rigid[pi].clone().invert().multiply(rigid[i]);
 local.decompose(p,q,worldScale);
 return {n:b.name,p:pi,t:p.toArray(),q:q.toArray()};
});
const actual=new Float32Array(n*3),normals=new Int16Array(n*3), qpos=new Uint16Array(n*3),texCoords=new Float32Array(n*2),skin=new Uint8Array(n*4),sw=new Uint8Array(n*4);
const min=new T.Vector3(Infinity,Infinity,Infinity),max=new T.Vector3(-Infinity,-Infinity,-Infinity),normalMatrix=new T.Matrix3().getNormalMatrix(original.matrixWorld);
for(let i=0;i<n;i++){
 p.fromBufferAttribute(pos,i).applyMatrix4(original.matrixWorld).multiplyScalar(scale).add(offset);
 p.toArray(actual,i*3);min.min(p);max.max(p);
 p.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();
 normals.set(p.toArray().map(x=>Math.round(x*32767)),i*3);
 texCoords[2*i]=uv.getX(i);texCoords[2*i+1]=uv.getY(i);
 const start=i*4;
 const values=[0,1,2,3].map(k=>weights.array[4*i+k]);const sum=values.reduce((a,b)=>a+b,0);
 assert(sum>0,"Unweighted vertex");
 let assigned=0;
 for(let k=0;k<4;k++){skin[start+k]=remap[ids.array[4*i+k]];sw[start+k]=Math.round(255*values[k]/sum);assigned+=sw[start+k];}
 const largest=values.indexOf(Math.max(...values));sw[start+largest]+=255-assigned;
}
const span=max.clone().sub(min).toArray();
for(let i=0;i<actual.length;i++)qpos[i]=Math.round(65535*(actual[i]-min.getComponent(i%3))/span[i%3]);
const indices=new Uint32Array(g.index.array),groups=g.groups.map(x=>({start:x.start,count:x.count,materialIndex:x.materialIndex}));
const header={version:1,source:"main t pose.fbx",sourceSha256:createHash("sha256").update(raw).digest("hex"),bones,vertexCount:n,indexCount:iCount,min:min.toArray(),span,groups};
const json=Buffer.from(JSON.stringify(header));
const h=Buffer.alloc(4);h.writeUInt32LE(json.length);
const align=Buffer.alloc((4-json.length%4)%4);
const pieces=[h,json,align,...[qpos,normals,texCoords,skin,sw,indices].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))];
fs.writeFileSync("public/main-character.bin",Buffer.concat(pieces));
fs.mkdirSync("backup/main-character-source-textures",{recursive:true});
for(const [i,m] of original.material.entries()){
 const url=m.map?.userData?.embeddedUrl;assert(url?.startsWith("blob:"),"Missing embedded color texture for "+m.name);
 const response=await fetch(url),image=Buffer.from(await response.arrayBuffer());
 assert(image.readUInt32BE(16)===2048&&image.readUInt32BE(20)===2048);
 const name=i===0?"body":"head";fs.writeFileSync("backup/main-character-source-textures/"+name+".png",image);
 URL.revokeObjectURL(url);
}
fs.writeFileSync("main-character-report.json",JSON.stringify({file:header.source,sourceSha256:header.sourceSha256,sourceVertices:original.geometry.attributes.position.count,indexedVertices:n,triangles:iCount/3,bones:bones.length,materials:groups.length,height:span[1],assetBytes:fs.statSync("public/main-character.bin").size},null,2));
console.log("Prepared supplied FBX:",n,"indexed vertices,",iCount/3,"triangles,",bones.length,"bones; height",span[1],"m");

