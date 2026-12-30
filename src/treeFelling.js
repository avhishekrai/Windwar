import * as T from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
const cache=new WeakMap();
const cutLocal=1.35;
// Slice the actual supplied bark mesh. The lower roots and upper trunk share
// the same original positions, texture coordinates and normals at the cut.
export function splitTreeStem(geometry,cut=cutLocal){
 let variants=cache.get(geometry);if(!variants){variants=new Map();cache.set(geometry,variants)}if(variants.has(cut))return variants.get(cut);
 const attributes=Object.entries(geometry.attributes),index=geometry.index;
 const source=i=>Object.fromEntries(attributes.map(([k,a])=>[k,Array.from({length:a.itemSize},(_,j)=>a.getComponent(i,j))]));
 const mix=(a,b,t)=>Object.fromEntries(attributes.map(([k])=>[k,a[k].map((x,j)=>x+(b[k][j]-x)*t)]));
 const edges=[],segments=[],arrays=[{},{}];for(const a of arrays)for(const [k] of attributes)a[k]=[];
 function clip(triangle,above){
  const out=[],intersections=[];
  const inside=p=>above?p.position[1]>=cut:p.position[1]<=cut;
  for(let i=0;i<3;i++){
   const a=triangle[i],b=triangle[(i+1)%3],ai=inside(a),bi=inside(b);
   if(ai)out.push(a);
   if(ai!==bi){const cross=mix(a,b,(cut-a.position[1])/(b.position[1]-a.position[1]));cross.position[1]=cut;out.push(cross);if(above){const pair=[cross.position[0],cross.position[2]];edges.push(pair);intersections.push(pair);}}
  }
  if(above&&intersections.length===2)segments.push(intersections);
  return out;
 }
 const count=index?.count??geometry.attributes.position.count;
 for(let i=0;i<count;i+=3){
  const tri=[0,1,2].map(k=>source(index?index.getX(i+k):i+k));
  for(let side=0;side<2;side++){
   const points=clip(tri,side===1);
   for(let j=1;j+1<points.length;j++)for(const p of [points[0],points[j],points[j+1]])for(const [k] of attributes)arrays[side][k].push(...p[k]);
  }
 }
 const meshes=arrays.map(a=>{const g=new T.BufferGeometry();for(const [k,attr] of attributes)g.setAttribute(k,new T.Float32BufferAttribute(a[k],attr.itemSize));const indexed=mergeVertices(g,1e-5);g.dispose();indexed.computeBoundingBox();indexed.computeBoundingSphere();return indexed});
 // Group connected section edges instead of bridging gaps between low
 // branches. The selected main trunk is the component nearest its origin.
 const key=p=>p.map(x=>x.toFixed(4)).join(",");
 const cells=new Map();
 for(const [a,b] of segments){
  const ka=key(a),kb=key(b);if(ka===kb)continue;
  if(!cells.has(ka))cells.set(ka,{p:a,adj:new Set()});if(!cells.has(kb))cells.set(kb,{p:b,adj:new Set()});
  cells.get(ka).adj.add(kb);cells.get(kb).adj.add(ka);
 }
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 function convex(pts){
  const sorted=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const half=pts=>{const list=[];for(const p of pts){while(list.length>=2&&cross(list.at(-2),list.at(-1),p)<=0)list.pop();list.push(p);}return list;};
  return half(sorted).slice(0,-1).concat(half(sorted.slice().reverse()).slice(0,-1));
 }
 const seen=new Set(),contours=[];
 for(const [k] of cells){if(seen.has(k))continue;const queue=[k],pts=[];seen.add(k);for(let i=0;i<queue.length;i++){const c=cells.get(queue[i]);pts.push(c.p);for(const n of c.adj)if(!seen.has(n)){seen.add(n);queue.push(n);}}
   const hull=convex(pts);if(hull.length>=3)contours.push(hull);
 }
 if(!contours.length){let hull=convex(edges);if(hull.length<3)hull=Array.from({length:16},(_,i)=>[.4*Math.cos(i*Math.PI/8),.4*Math.sin(i*Math.PI/8)]);contours.push(hull);}
 const section=hull=>{const center=hull.reduce((a,p)=>[a[0]+p[0]/hull.length,a[1]+p[1]/hull.length],[0,0]);const radius=Math.max(...hull.map(p=>Math.hypot(p[0]-center[0],p[1]-center[1])));return {center,radius,hull}};
 const sections=contours.map(section).sort((a,b)=>Math.hypot(...a.center)-Math.hypot(...b.center));
 const main=sections.find(s=>s.radius>.18)??sections[0],{center,radius,hull}=main;
 const pos=[],uv=[],norm=[];
 for(const part of sections)for(let i=0;i<part.hull.length;i++)for(const p of [part.center,part.hull[(i+1)%part.hull.length],part.hull[i]]){
  pos.push(p[0],cut,p[1]);norm.push(0,1,0);uv.push(.5+(p[0]-part.center[0])/(2*part.radius),.5+(p[1]-part.center[1])/(2*part.radius));
 }
 const cap=new T.BufferGeometry();cap.setAttribute("position",new T.Float32BufferAttribute(pos,3));cap.setAttribute("normal",new T.Float32BufferAttribute(norm,3));cap.setAttribute("uv",new T.Float32BufferAttribute(uv,2));cap.computeBoundingSphere();
 const result={lower:meshes[0],upper:meshes[1],cap,cut,center,radius,hull};variants.set(cut,result);return result;
}
let endgrain;
export function cutWoodMaterial(){
 if(endgrain)return endgrain;
 const n=128,a=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x-n/2)/(n/2),v=(y-n/2)/(n/2),r=Math.hypot(u,v),theta=Math.atan2(v,u);
  const wobble=.023*Math.sin(3*theta)+.012*Math.sin(7*theta+r*9);
  const ring=.5+.5*Math.sin((r+wobble)*Math.PI*19),line=Math.pow(ring,9),rim=T.MathUtils.smoothstep(r,.87,1);
  const cracks=Math.pow(Math.max(0,Math.sin(theta*7+Math.sin(r*8)*.22)),32)*T.MathUtils.smoothstep(r,.46,.97);
  const value=184+13*Math.cos(theta*4+r*29)-45*line-42*cracks-34*rim+5*Math.sin(x*17+y*19);
  a.set([value,value*.76,value*.48,255],(y*n+x)*4);
 }
 const tex=new T.DataTexture(a,n,n);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 endgrain=new T.MeshStandardMaterial({map:tex,roughness:.86,side:T.DoubleSide});return endgrain;
}
// Keep the wandering trunk texture continuous. Only expose the cut surfaces
// when the tree actually topples.
// Harvestable trees have clearance for a standing swing. Remap both meshes
// together from the root flare up, then slice the resulting continuous trunk.
const raised=new WeakMap();
function timberGeometry(source){
 if(raised.has(source))return raised.get(source);
 const mesh=source.clone(),p=mesh.attributes.position;
 for(let i=0;i<p.count;i++){
  const h=p.getY(i);
  p.setY(i,h+3.15*T.MathUtils.smoothstep(h,.21,.94));
 }
 mesh.computeBoundingBox();mesh.computeBoundingSphere();raised.set(source,mesh);
 return mesh;
}
export function installCuttableTree(site,tree,scaleY){
 tree={...tree,stem:timberGeometry(tree.stem),canopy:timberGeometry(tree.canopy)};
 const slice=splitTreeStem(tree.stem),scaleX=.36,cutHeight=slice.cut*scaleY;
 const lower=site.stump=new T.Group();lower.name="Continuous bark stump";site.node.add(lower);
 const cx=slice.center[0]*scaleX,cz=slice.center[1]*scaleX;
 site.intact.position.set(cx,cutHeight,cz);site.fallbackStump.visible=false;site.fallbackTrunk.visible=false;
 function add(parent,g,m,dy,dx=0,dz=0){
  const mesh=new T.InstancedMesh(g,m,1),matrix=new T.Matrix4().makeScale(scaleX,scaleY,scaleX);
  matrix.setPosition(dx,dy,dz);mesh.setMatrixAt(0,matrix);mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=m.userData.windDepth;parent.add(mesh);return mesh;
 }
 // Render the original indexed source while standing; split geometry is used only during active felling or after the tree has been harvested.
 const whole=site.whole=new T.Group();whole.name="Uncut continuous timber tree";site.node.add(whole);add(whole,tree.stem,tree.wood,0);add(whole,tree.canopy,tree.foliage,0);
 add(lower,slice.lower,tree.wood,0);add(site.intact,slice.upper,tree.wood,-cutHeight,-cx,-cz);add(site.intact,tree.canopy,tree.foliage,-cutHeight,-cx,-cz);lower.visible=false;site.intact.visible=false;
 site.stumpCap=add(lower,slice.cap,cutWoodMaterial(),.001);site.stumpCap.visible=false;
 site.upperCap=add(site.intact,slice.cap,cutWoodMaterial(),-cutHeight-.001,-cx,-cz);site.upperCap.visible=false;
 // Fall around the center of the cut, with both bark slices aligned.
 site.cutHeight=cutHeight;site.cutCenter=new T.Vector3(slice.center[0]*scaleX,cutHeight,slice.center[1]*scaleX);
 site.cutRadius=Math.max(.105,slice.radius*scaleX);site.cutHull=slice.hull.map(([x,z])=>[x*scaleX,z*scaleX]);
 const bark=new T.MeshStandardMaterial({map:tree.wood.map,normalMap:tree.wood.normalMap,roughness:.94,metalness:0});
 for(const m of site.split.children)if(m.isMesh)m.material=[bark,cutWoodMaterial(),cutWoodMaterial()];
 site.loaded=true;return site;
}
