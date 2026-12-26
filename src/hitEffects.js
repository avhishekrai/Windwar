import * as T from "three";

// A small physically lit, alpha-blended stain with an irregular feathered fur
// edge. Project it onto the actual surface at impact, then deform its triangles
// alongside the animal. No oversized flat red disk or emissive gore.
const W=128, clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep;
function rand(x,y){const n=Math.sin(x*127.1+y*311.7+93.3)*43758.5453;return n-Math.floor(n);}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
 return T.MathUtils.lerp(T.MathUtils.lerp(rand(i,j),rand(i+1,j),u),T.MathUtils.lerp(rand(i,j+1),rand(i+1,j+1),u),v);
}
function woundTexture(){
 const rgba=new Uint8Array(W*W*4);
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){
  const x=i/(W-1)*2-1,y=j/(W-1)*2-1;
  const grain=noise(x*39,y*9),fractal=noise(x*6+9,y*7-2)*.7+noise(x*17,y*21)*.3;
  const radius=Math.sqrt(x*x*.91+y*y*1.18);
  const rim=1-smooth(radius+(.5-fractal)*.27+(.5-grain)*.10,.34,.92);
  const core=1-smooth(Math.hypot(x-.015,y+.02),.06,.20);
  const roots=noise(x*97,y*19);
  const alpha=clamp(rim*(.25+.68*grain)+core*.72,0,.94)*(1-smooth(Math.max(Math.abs(x),Math.abs(y)),.86,.995));
  const stain=.50+.50*fractal, fresh=core*.76+roots*.24;
  const off=(i+j*W)*4;
  rgba[off]=Math.round(lerp(76*stain,30,fresh));rgba[off+1]=Math.round(lerp(23*stain,8,fresh));rgba[off+2]=Math.round(lerp(14*stain,5,fresh));rgba[off+3]=Math.round(alpha*255);
 }
 const t=new T.DataTexture(rgba,W,W,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function lerp(a,b,t){return a+(b-a)*t;}
const map=woundTexture();
const markMat=new T.MeshStandardMaterial({map,color:0xffffff,transparent:true,alphaTest:.018,roughness:.69,metalness:0,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const geometry=new T.PlaneGeometry(1,1,8,8);
const pFallback=geometry.attributes.position;
for(let i=0;i<pFallback.count;i++){const x=pFallback.getX(i),y=pFallback.getY(i);pFallback.setZ(i,-.0070-.017*(x*x+y*y));}
geometry.computeVertexNormals();
const arrowStainGeo=new T.CylinderGeometry(.00445,.00445,.115,12,1,true).rotateX(Math.PI/2);
const arrowStainMat=new T.MeshStandardMaterial({map,color:0xaa8b81,transparent:true,alphaTest:.03,roughness:.57,depthWrite:false});
export function stainArrow(arrow){
 if(!arrow.isGroup||arrow.name!=="Flying arrow"||arrow.getObjectByName("Blood on arrow shaft"))return;
 const stain=new T.Mesh(arrowStainGeo,arrowStainMat);stain.name="Blood on arrow shaft";stain.position.z=-.287;arrow.add(stain);
}
const up=new T.Vector3(0,0,1),normalMatrix=new T.Matrix3(),partInverse=new T.Matrix4(),tangent=new T.Vector3(),bitangent=new T.Vector3();
const worldA=new T.Vector3(),worldB=new T.Vector3(),worldC=new T.Vector3(),delta=new T.Vector3(),faceNormal=new T.Vector3();
const tempA=new T.Vector3(),tempB=new T.Vector3(),tempC=new T.Vector3();
function readVertex(detail,index,out){
 if(detail.model||detail.skinned) return detail.mesh.getVertexPosition(index,out).applyMatrix4(detail.mesh.matrixWorld);
 return out.fromBufferAttribute(detail.mesh.geometry.attributes.position,index).applyMatrix4(detail.matrix);
}
// The exact triangle selected by the ray intersection is used to find a local
// neighbourhood in the bind geometry. Only nearby triangles receive UVs, and
// only their vertices are queried on updates. Nothing is written into a
// shared model or material; even identical herd members remain independent.
function projectedPatch(detail,point,normal,size,entryMatrix){
 if(!detail?.mesh?.geometry?.attributes?.position||!detail.face)return null;
 const mesh=detail.mesh,g=mesh.geometry,attr=g.attributes.position,idx=g.index;
 if(!detail.skinned&&!detail.model)detail.matrix=entryMatrix;
 const f=detail.face;
 readVertex(detail,f.a,worldA); readVertex(detail,f.b,worldB);readVertex(detail,f.c,worldC);
 const bary=T.Triangle.getBarycoord(point,worldA,worldB,worldC,new T.Vector3());
 if(!bary||!Number.isFinite(bary.x))return null;
 tempA.fromBufferAttribute(attr,f.a);tempB.fromBufferAttribute(attr,f.b);tempC.fromBufferAttribute(attr,f.c);
 const bindCenter=tempA.clone().multiplyScalar(bary.x).addScaledVector(tempB,bary.y).addScaledVector(tempC,bary.z);
 const worldLength=worldA.distanceTo(worldB)+worldA.distanceTo(worldC)+worldB.distanceTo(worldC);
 const bindLength=tempA.distanceTo(tempB)+tempA.distanceTo(tempC)+tempB.distanceTo(tempC);
 const ratio=worldLength/Math.max(1e-8,bindLength);
 if(!Number.isFinite(ratio)||ratio<1e-8)return null;
 const localRadius=size*1.4/ratio;
 const cx=bindCenter.x,cy=bindCenter.y,cz=bindCenter.z;
 tangent.set(0,-1,0).addScaledVector(normal,normal.y);
 if(tangent.lengthSq()<.06)tangent.set(1,0,0).addScaledVector(normal,-normal.x);
 tangent.normalize();bitangent.crossVectors(normal,tangent).normalize();
 const triangles=[],uvs=[],candidate=[];
 const count=idx?idx.count:attr.count;
 for(let i=0;i<count-2;i+=3){
  const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
  const ax=attr.getX(a),bx=attr.getX(b),dx=attr.getX(c);
  if(Math.min(ax,bx,dx)>cx+localRadius||Math.max(ax,bx,dx)<cx-localRadius)continue;
  const ay=attr.getY(a),by=attr.getY(b),dy=attr.getY(c);
  if(Math.min(ay,by,dy)>cy+localRadius||Math.max(ay,by,dy)<cy-localRadius)continue;
  const az=attr.getZ(a),bz=attr.getZ(b),dz=attr.getZ(c);
  if(Math.min(az,bz,dz)>cz+localRadius||Math.max(az,bz,dz)<cz-localRadius)continue;
  candidate.push({a,b,c,d:Math.hypot((ax+bx+dx)/3-cx,(ay+by+dy)/3-cy,(az+bz+dz)/3-cz)});
 }
 candidate.sort((a,b)=>a.d-b.d);
 for(const tri of candidate){
  const {a,b,c}=tri;
  readVertex(detail,a,worldA);readVertex(detail,b,worldB);readVertex(detail,c,worldC);
  faceNormal.copy(worldB).sub(worldA).cross(delta.copy(worldC).sub(worldA)).normalize();
  if(Math.abs(faceNormal.dot(normal))<.26)continue;
  if(faceNormal.dot(normal)<0)faceNormal.negate();
  let minD=Infinity,maxD=-Infinity,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  const uv=[];
  for(const w of [worldA,worldB,worldC]){
   delta.copy(w).sub(point);const x=delta.dot(bitangent)/size+.5,y=delta.dot(tangent)/size+.5,d=delta.dot(normal);
   minD=Math.min(minD,d);maxD=Math.max(maxD,d);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);uv.push(x,y);
  }
  if(minX>1||maxX<0||minY>1||maxY<0||minD>size*.55||maxD< -size*.55)continue;
  triangles.push(a,b,c);uvs.push(...uv);
  if(triangles.length>=288)break;
 }
 if(!triangles.length)return null;
 const geo=new T.BufferGeometry;
 geo.setAttribute("position",new T.BufferAttribute(new Float32Array(triangles.length*3),3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute("normal",new T.BufferAttribute(new Float32Array(triangles.length*3),3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute("uv",new T.Float32BufferAttribute(uvs,2));
 return {detail,geo,triangles};
}
function refreshProjection(w,normal){
 const {detail,geo,triangles}=w.patch,attr=geo.attributes.position,na=geo.attributes.normal;
 for(let i=0;i<triangles.length;i+=3){
  readVertex(detail,triangles[i],worldA);readVertex(detail,triangles[i+1],worldB);readVertex(detail,triangles[i+2],worldC);
  faceNormal.copy(worldB).sub(worldA).cross(delta.copy(worldC).sub(worldA)).normalize();
  if(faceNormal.dot(normal)<0)faceNormal.negate();
  let j=i;
  for(const point of [worldA,worldB,worldC]){delta.copy(point).sub(w.mark.position).addScaledVector(faceNormal,.0018);attr.setXYZ(j,delta.x,delta.y,delta.z);na.setXYZ(j,faceNormal.x,faceNormal.y,faceNormal.z);j++;}
 }
 attr.needsUpdate=true;na.needsUpdate=true;
}
// Short-lived, tiny, depth-tested droplets with a restrained spray silhouette.
const dropGeo=new T.IcosahedronGeometry(1,0),dropMat=new T.MeshStandardMaterial({color:0x4b0e08,roughness:.48});
const maxDrops=8,dummy=new T.Object3D(),v=new T.Vector3(),n=new T.Vector3();
export function addHitMark(rig,part,point,normal,entry,scene,scale,detail){
 if(!scene)return;
 rig.wounds??=[];
 if(rig.wounds.length>=5)disposeMark(rig.wounds.shift());
 partInverse.copy(part.matrix).invert();normalMatrix.getNormalMatrix(partInverse);
 const localNormal=normal.clone().applyNormalMatrix(normalMatrix);
 const size=clamp(.093*scale,.042,.135),patch=projectedPatch(detail,point,normal,size,part.matrix);
 const mark=new T.Mesh(patch?.geo??geometry,markMat);mark.name="Surface-conforming arrow entry stain";mark.renderOrder=2;mark.frustumCulled=false;
 if(!patch)mark.scale.setScalar(size);
 scene.add(mark);
 const puff=new T.InstancedMesh(dropGeo,dropMat,maxDrops);puff.name="Subtle impact droplets";puff.frustumCulled=false;puff.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(puff);
 const velocities=Array.from({length:maxDrops},(_,i)=>normal.clone().multiplyScalar(.25+Math.random()*.65).add(new T.Vector3((Math.random()-.5)*.44,.12+Math.random()*.45,(Math.random()-.5)*.44)));
 const radii=Array.from({length:maxDrops},()=>clamp(scale*.004,.003,.0055)*(.55+Math.random()*.8));
 rig.wounds.push({part,entry:entry.clone(),localNormal,mark,patch,puff,origin:point.clone(),velocities,radii,age:0});
 updateHitMarks(rig,0);
}
export function updateHitMarks(rig,dt){
 for(const w of rig.wounds??[]){
  w.age+=dt;w.mark.visible=rig.visible;
  if(rig.visible){
   w.part.refresh?.();w.mark.position.copy(w.entry).applyMatrix4(w.part.matrix);
   n.copy(w.localNormal).applyNormalMatrix(normalMatrix.getNormalMatrix(w.part.matrix));
   if(w.patch)refreshProjection(w,n);
   else {w.mark.position.addScaledVector(n,.011);w.mark.quaternion.setFromUnitVectors(up,n);}
  }
  if(w.puff){
   const t=w.age;w.puff.visible=rig.visible&&t<.30;
   if(t>=.30){w.puff.removeFromParent();w.puff.dispose();w.puff=null;continue;}
   for(let i=0;i<maxDrops;i++){
    v.copy(w.origin).addScaledVector(w.velocities[i],t);v.y-=4.9*t*t;
    dummy.position.copy(v);dummy.quaternion.setFromUnitVectors(up,w.velocities[i].clone().addScaledVector(new T.Vector3(0,-1,0),9.8*t).normalize());
    const s=w.radii[i]*(1-smooth(t,.13,.30));dummy.scale.set(s,s,s*1.65);
    dummy.updateMatrix();w.puff.setMatrixAt(i,dummy.matrix);
   }
   w.puff.instanceMatrix.needsUpdate=true;
  }
 }
}
function disposeMark(w){w.mark.removeFromParent();w.patch?.geo.dispose();if(w.puff){w.puff.removeFromParent();w.puff.dispose();}}
export function disposeHitMarks(rig){for(const w of rig.wounds??[])disposeMark(w);rig.wounds=[];}
