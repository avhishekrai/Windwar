import assert from "node:assert/strict";
import {height,tile} from "./src/land.js";
import {lineX} from "./src/summitRoute.js";
import {trekWaypoints} from "./src/gokyoRoute.js";
import {terrainDisplacement,reliefHeightMap,terrainReliefMask} from "./src/terrainDisplacement.js";
import {displacementMap} from "./src/renderMaps.js";
for(const [x,z] of [[0,0],[9,-21],[-9,-104],[-215,-232],[49,-82],[-150,-608],[1040,-155],[lineX(-1170),-1170],...trekWaypoints.map(([,x,z])=>[x,z])]){
  assert.equal(terrainDisplacement(x,z,height(x,z),.9,3),0,"protected site "+x+","+z);
}
assert.equal(terrainDisplacement(-120,40,0,.9,3),0,"shoreline");
let max=0,min=0;
for(let x=-152;x<-85;x+=1.25)for(let z=16;z<58;z+=1.25){
  const h=height(x,z), d=terrainDisplacement(x,z,h,.9,3);
  assert.equal(terrainDisplacement(x,z,h,.9,0),0);
  assert.ok(Math.abs(d)<.6);
  assert.ok(Math.abs(d*.8-terrainDisplacement(x,z,h,.9,2))<1e-9);
  max=Math.max(max,d);min=Math.min(min,d);
}
assert.ok(max>.07&&min<-.07,"map must contain raised and recessed relief");
let result;
globalThis.self={};globalThis.postMessage=d=>{result=d;};
await import("./src/terrain.worker.js");
function terrain(i,j,l,q){self.onmessage({data:{i,j,l,q,id:i+","+j}});return result;}
const base=terrain(-1,0,0,0), high=terrain(-1,0,0,3);
assert.equal(base.pos.length,high.pos.length);
assert.deepEqual(base.indices,high.indices);
assert.deepEqual(base.layers,high.layers);
let changed=0,delta=0;
for(let i=0;i<base.pos.length;i+=3){
  assert.equal(base.pos[i],high.pos[i]);
  assert.equal(base.pos[i+2],high.pos[i+2]);
  if(base.pos[i+1]!==high.pos[i+1])changed++;
  delta=Math.max(delta,Math.abs(base.pos[i+1]-high.pos[i+1]));
}
assert.ok(changed>500);assert.ok(delta>.03&&delta<.6);
assert.ok(high.norm.some((x,i)=>Math.abs(x-base.norm[i])>.005),"recalculated normals");
const neighbor=terrain(-2,0,0,3),n=128,stride=n+1;
for(let j=0;j<=n;j++){
  const k=j*stride;const a=high.pos[k*3+1],b=neighbor.pos[(k+n)*3+1];
  assert.ok(Math.abs(a-b)<.00015,"same LOD edge mismatch "+j+" "+a+" "+b);
}
const rock=displacementMap(128),{data,width}=rock.image;
assert.ok(new Set(data).size>20);
for(let y=0;y<128;y++){
  const a=data[(y*width)*4],b=data[(y*width+width-1)*4];
  assert.ok(Math.abs(a-b)<45,"wrapped UV height seam");
}
console.log("Actual terrain displacement:",changed,"vertices; max",delta.toFixed(3),"m; same mesh budget, protected sites, quality scaling, shared tile edges and seamless rock height map verified.");
