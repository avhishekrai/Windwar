
import fs from "node:fs";
import assert from "node:assert/strict";
import { MeshoptSimplifier as M } from "three/addons/libs/meshopt_simplifier.module.js";
await M.ready;
const raw=fs.readFileSync("more_realistic_trees_free.glb");
const length=raw.readUInt32LE(12), src=JSON.parse(raw.subarray(20,20+length)), binary=raw.subarray(28+length);
const gltf={asset:{...src.asset,extras:{...src.asset.extras,modifications:"Simplified geometry, merged materials, normalized dimensions and alpha-masked foliage for Windward"}},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],materials:structuredClone(src.materials),textures:src.textures,samplers:src.samplers,images:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
gltf.materials[1].alphaMode="MASK";gltf.materials[1].alphaCutoff=.38;
const bits=[];let offset=0;
function view(buffer,target){const padding=(4-offset%4)%4;if(padding){bits.push(Buffer.alloc(padding));offset+=padding;}const n=gltf.bufferViews.length;gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buffer.length,...(target?{target}:{})});bits.push(buffer);offset+=buffer.length;return n;}
function data(a){const x=src.accessors[a],v=src.bufferViews[x.bufferView],t=x.componentType===5126?Float32Array:x.componentType===5125?Uint32Array:Uint16Array,n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[x.type],start=(v.byteOffset||0)+(x.byteOffset||0),stride=(v.byteStride||n*t.BYTES_PER_ELEMENT);assert.equal(stride,n*t.BYTES_PER_ELEMENT);return new t(binary.buffer,binary.byteOffset+start,x.count*n);}
function accessor(a,n,target,range=false){let v=view(Buffer.from(a.buffer,a.byteOffset,a.byteLength),target),i=gltf.accessors.length;const o={bufferView:v,componentType:a instanceof Float32Array?5126:5125,count:a.length/n,type:["SCALAR","VEC2","VEC3","VEC4"][n-1]}; return addAccessor(o,a,n,range,i);}
function addAccessor(o,a,n,range,i){if(range){o.min=Array(n).fill(Infinity);o.max=Array(n).fill(-Infinity);for(let k=0;k<a.length;k++){const c=k%n;o.min[c]=Math.min(o.min[c],a[k]);o.max[c]=Math.max(o.max[c],a[k]);}}gltf.accessors.push(o);return i;}
function sourceBytes(i){const v=src.bufferViews[i];return binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);}
for(const i of src.images)gltf.images.push({bufferView:view(sourceBytes(i.bufferView)),mimeType:i.mimeType});
const names=["POSITION","NORMAL","TEXCOORD_0","TEXCOORD_1","TEXCOORD_2"];
const dim={POSITION:3,NORMAL:3,TEXCOORD_0:2,TEXCOORD_1:2,TEXCOORD_2:2};
let original=0,optimized=0;
for(const [tree,n] of [3,18].entries()){
 const primitives=src.nodes[n].children.map(i=>src.meshes[src.nodes[i].mesh].primitives[0]);
 let minY=Infinity,maxY=-Infinity;
 for(const p of primitives){const a=src.accessors[p.attributes.POSITION];minY=Math.min(minY,a.min[1]);maxY=Math.max(maxY,a.max[1]);}
 const scale=10/(maxY-minY);
 const out=[];
 for(let material=0;material<2;material++){
  const grouped=primitives.filter(p=>p.material===material),keys=names.filter(k=>grouped.every(p=>p.attributes[k]!=null)),pieces=[];
  let count=0,indexCount=0,before=0;
  for(const p of grouped){
   const positions=data(p.attributes.POSITION), indices=data(p.indices), normal=data(p.attributes.NORMAL),uv=data(p.attributes.TEXCOORD_0);
   const a=new Float32Array(positions.length/3*5);
   for(let k=0;k<positions.length/3;k++){a.set(normal.subarray(k*3,k*3+3),k*5);a.set(uv.subarray(k*2,k*2+2),k*5+3);}
   // Preserve texture seams and normals while removing excess tessellation.
   const target=Math.max(150,Math.floor(indices.length*(material?.035:.025)/3)*3);
   const opts=["Permissive","Prune"];
   let [simplified,error]=M.simplifyWithAttributes(indices,positions,3,a,5,[.1,.1,.1,.025,.025],null,target,material?.028:.02,opts);
   if(simplified.length>target*2.5){[simplified,error]=M.simplifyWithAttributes(indices,positions,3,a,5,[.07,.07,.07,.008,.008],null,target,material?.055:.045,opts);}
   assert(simplified.length>0);
   const remap=new Map(),compact=new Uint32Array(simplified.length);
   for(let k=0;k<simplified.length;k++){const idx=simplified[k];if(!remap.has(idx))remap.set(idx,remap.size);compact[k]=remap.get(idx);}
   const dest={};
   for(const key of keys){const d=dim[key],input=data(p.attributes[key]),array=new Float32Array(remap.size*d);for(const [old,now] of remap)array.set(input.subarray(old*d,old*d+d),now*d);dest[key]=array;}
   for(let k=0;k<dest.POSITION.length;k+=3){dest.POSITION[k]*=scale;dest.POSITION[k+1]=(dest.POSITION[k+1]-minY)*scale;dest.POSITION[k+2]*=scale;}
   pieces.push({dest,compact,count:remap.size});
   count+=remap.size;indexCount+=compact.length;before+=indices.length;
   console.log("tree",tree,"material",material,indices.length/3,"->",compact.length/3,"error",error.toFixed(4));
  }
  const merged={};for(const k of keys)merged[k]=new Float32Array(count*dim[k]);
  const index=new Uint32Array(indexCount);let vertex=0,ix=0;
  for(const p of pieces){for(const k of keys)merged[k].set(p.dest[k],vertex*dim[k]);for(const i of p.compact)index[ix++]=i+vertex;vertex+=p.count;}
  const attrs={};for(const k of keys)attrs[k]=accessor(merged[k],dim[k],34962,k==="POSITION");
  out.push({attributes:attrs,indices:accessor(index,1,34963),material});
  original+=before/3;optimized+=indexCount/3;
 }
 gltf.nodes.push({name:"RealisticTree_"+(tree+1),mesh:tree});
 gltf.meshes.push({name:"RealisticTree_"+(tree+1),primitives:out});
}
const binPad=(4-offset%4)%4;if(binPad)bits.push(Buffer.alloc(binPad));gltf.buffers[0].byteLength=offset+binPad;let json=Buffer.from(JSON.stringify(gltf));const pad=(4-json.length%4)%4;if(pad)json=Buffer.concat([json,Buffer.alloc(pad,32)]);const body=Buffer.concat(bits);let header=Buffer.alloc(12);header.write("glTF");header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+body.length,8);
const jh=Buffer.alloc(8),bh=Buffer.alloc(8);jh.writeUInt32LE(json.length);jh.write("JSON",4);bh.writeUInt32LE(body.length);bh.write("BIN\0",4);
const result=Buffer.concat([header,jh,json,bh,body]);fs.writeFileSync("public/realistic-trees.glb",result);
console.log("TOTAL",original,"->",optimized,"triangles",raw.length,"->",result.length,"bytes");
fs.writeFileSync("tree-model-report.json",JSON.stringify({source:raw.length,optimized:result.length,originalTriangles:original,optimizedTriangles:optimized,variants:2,materials:2,attribution:gltf.asset.extras},null,2));

