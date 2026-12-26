
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hairWeightsBase64} from "./hairMask.js";
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const decoded=Uint8Array.from(atob(hairWeightsBase64),x=>x.charCodeAt(0));
export function styleTiedHair(geo){
 const p=geo.attributes.position,n=geo.attributes.normal;
 if(decoded.length!==p.count)throw Error("Hairstyle map does not match original character");
 const mask=new Float32Array(p.count),norm=new T.Vector3(),targetNorm=new T.Vector3();
 let changed=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=decoded[i]/255;
  mask[i]=v;if(v<.01)continue;
  const a=smooth(.12,.92,v);
  const taper=smooth(1.646,1.783,y),back=1-smooth(-.010,.036,z);
  const widthScale=.45+.44*taper;
  const newX=x*(1-a*back*(1-widthScale));
  const rearScale=.51+.39*taper;
  const newZ=z<-.014?-.014+(z+.014)*(1-a*(1-rearScale)):z;
  const top=smooth(1.815,1.863,y);
  const newY=y-a*top*.010+a*back*(1-taper)*.021;
  p.setXYZ(i,newX,newY,newZ);
  // Smooth the exaggerated old locks into a close-fitting scalp surface.
  norm.fromBufferAttribute(n,i);
  targetNorm.set(newX/(.076*.076),(newY-1.75)/(.105*.105),(newZ+.016)/(.090*.090)).normalize();
  norm.lerp(targetNorm,a*.62).normalize();n.setXYZ(i,norm.x,norm.y,norm.z);
  if(a>.02)changed++;
 }
 p.needsUpdate=n.needsUpdate=true;geo.setAttribute("hairMask",new T.BufferAttribute(mask,1));return changed;
}
export function patchTiedHair(shader){
 shader.vertexShader="attribute float hairMask; varying float styledHair; varying vec3 hairRest;\n"+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n styledHair=hairMask;hairRest=position;");
 shader.fragmentShader="varying float styledHair; varying vec3 hairRest;\n"+shader.fragmentShader;
 // Spherical meridians converge toward the knot; three scales produce broad
 // flowing locks, irregular strand groups and finer fibers instead of a flat cap.
 shader.fragmentShader=shader.fragmentShader.replace("diffuseColor*=sampledDiffuseColor;",`
  float hairWeight=smoothstep(.16,.88,styledHair);
  vec3 direction=normalize((hairRest-vec3(0.,1.752,-.016))/vec3(.078,.103,.089));
  vec3 knotAxis=normalize(vec3(0.,.42,-1.));
  vec3 knotUp=normalize(cross(knotAxis,vec3(1.,0.,0.)));
  float polar=atan(dot(direction,knotUp),direction.x);
  float travel=dot(direction,knotAxis);
  float flow=polar+.022*sin(travel*13.+polar*5.)+.008*sin(travel*31.+polar*17.);
  float broadPhase=flow*22.+.55*sin(travel*9.+polar*3.);
  float midPhase=flow*87.+1.3*sin(polar*13.+travel*16.);
  float finePhase=flow*267.+1.2*sin(polar*43.+travel*39.);
  float clump=.5+.5*sin(broadPhase),mid=.5+.5*sin(midPhase),fine=.5+.5*sin(finePhase);
  mid=mix(mid,.5,smoothstep(.8,4.5,fwidth(midPhase)));
  fine=mix(fine,.5,smoothstep(.55,3.5,fwidth(finePhase)));
  float oldLum=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
  float glints=pow(clump*.62+mid*.38,3.);
  float tone=.008+.012*clump+.016*pow(mid,1.7)+.006*fine+.10*min(sqrt(max(oldLum,0.)),.31)+.012*glints;
  vec3 newHair=vec3(tone*1.07,tone*.96,tone*.85);
  sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,newHair,hairWeight);
  float hairHeight=(clump*.00023+mid*.000073+fine*.000022)*hairWeight;
  diffuseColor*=sampledDiffuseColor;
 `);
 shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.72+.07*(1.-clump),hairWeight);`);
 shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
 // Submillimetre strand relief, derived from the actual surface derivatives.
 vec3 hairDx=dFdx(-vViewPosition),hairDy=dFdy(-vViewPosition);
 vec3 hairRx=cross(hairDy,normal),hairRy=cross(normal,hairDx);
 float hairDet=dot(hairDx,hairRx);
 if(abs(hairDet)>1e-9 && hairWeight>.015){
  vec3 relief=sign(hairDet)*(dFdx(hairHeight)*hairRx+dFdy(hairHeight)*hairRy);
  normal=normalize(abs(hairDet)*normal-relief);
 }`);
}
function fiberTexture(){
 const size=256,bytes=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size,v=y/size;
   const phase=(v*55.+u*4.0+Math.sin(v*12.6+u*18.85)*.45)*Math.PI*2;
   const fiber=.5+.5*Math.sin(phase);
   const fleck=.5+.5*Math.sin(u*1003+v*816);
   const tone=24+fiber*23+fleck*4+6*Math.sin(u*34+v*16);
   const i=(y*size+x)*4;bytes[i]=tone*1.12;bytes[i+1]=tone*.99;bytes[i+2]=tone*.87;bytes[i+3]=255;
 }
 const map=new T.DataTexture(bytes,size,size);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;return map;
}
// Fine, short, swept flyaways lift off the silhouette without clipping the face.
function makeScalpFibers(geo){
 const p=geo.attributes.position,n=geo.attributes.normal,w=geo.attributes.hairMask,parts=[],seeds=[];
 const knot=new T.Vector3(0,1.795,-.116),base=new T.Vector3(),normal=new T.Vector3(),tangent=new T.Vector3(),cross=new T.Vector3();
 const rand=i=>{let x=Math.sin(i*123.41+8.2)*43758.54;return x-Math.floor(x);};
 for(let k=0;k<p.count&&parts.length<125;k++){
  const i=(k*7919+113)%p.count;
  if(w.getX(i)<.86||p.getY(i)<1.754)continue;
  base.fromBufferAttribute(p,i);if(seeds.some(v=>v.distanceToSquared(base)<.000036))continue;
  normal.fromBufferAttribute(n,i).normalize();
  tangent.copy(knot).sub(base);tangent.addScaledVector(normal,-tangent.dot(normal));if(tangent.lengthSq()<1e-6)continue;tangent.normalize();
  cross.crossVectors(tangent,normal).normalize();
  const len=.008+rand(i)*.010, lift=.001+rand(i+12)*.0018,side=(rand(i+20)-.5)*.003;
  const q0=base.clone().addScaledVector(normal,.00025),q1=base.clone().addScaledVector(tangent,len*.36).addScaledVector(normal,lift*.6),q2=base.clone().addScaledVector(tangent,len*.72).addScaledVector(normal,lift).addScaledVector(cross,side*.5),q3=base.clone().addScaledVector(tangent,len).addScaledVector(normal,lift*1.25).addScaledVector(cross,side);
  const fiber=new T.TubeGeometry(new T.CatmullRomCurve3([q0,q1,q2,q3]),5,.00016+rand(i+4)*.00013,3,false);
  const colors=new Float32Array(fiber.attributes.position.count*3),shade=.024+rand(i+6)*.055;
  for(let j=0;j<colors.length;j+=3)colors.set([shade*1.15,shade*.97,shade*.82],j);
  fiber.setAttribute("color", new T.BufferAttribute(colors,3));parts.push(fiber);seeds.push(base.clone());
 }
 const merged=mergeGeometries(parts,false);for(const g of parts)g.dispose();
 const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:0}));
 mesh.name="Fine swept hair fibers";mesh.receiveShadow=true;mesh.userData.strandCount=seeds.length;return mesh;
}
function wrappedKnot(mat){
 const parts=[];
 // Interwoven small raised loops follow the irregular knot, not a perfect ball.
 for(let j=0;j<3;j++){
  const points=[],phase=j*2.094;
  for(let i=0;i<=32;i++){const t=i/32,a=phase+t*Math.PI*2.18;
   const r=.015+.019*Math.sin(Math.PI*(.07+t*.87));
   points.push(new T.Vector3(Math.cos(a)*r,Math.sin(a)*r*.88,-.020-.008*Math.cos(t*Math.PI)+.004*Math.sin(a*2+phase)));
  }
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),36,.0047+j*.0006,8,false),colors=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<colors.length;i+=3){let v=.80+.16*Math.sin(i*.13+j);colors.set([v*1.04,v,v*.95],i);}
  g.setAttribute("color",new T.BufferAttribute(colors,3));parts.push(g);
 }
 const geometry=mergeGeometries(parts,false);for(const g of parts)g.dispose();
 const knot=new T.Mesh(geometry,mat);knot.name="Intertwined bun locks";knot.castShadow=knot.receiveShadow=true;return knot;
}
export function attachTiedBun(root,head,geo){
 const group=new T.Group();group.name="Tied-back hairstyle";group.position.set(0,1.795,-.116);
 const g=new T.SphereGeometry(1,40,28),p=g.attributes.position,colors=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(y,x);
  const ridge=1+.074*Math.sin(a*6+z*5)+.025*Math.sin(a*13-z*7);
  p.setXYZ(i,x*ridge,y*ridge*(1+.05*Math.sin(a*3+1.3)),z*(1+.042*Math.sin(a*7+z*2)));
  g.attributes.uv.setXY(i,a/(2*Math.PI)+.5,Math.acos(T.MathUtils.clamp(-z,-1,1))/Math.PI);
  const tint=.75+.18*(.5+.5*Math.sin(a*11+z*11))+.07*Math.cos(a*21+z*4);
  colors.push(tint*1.05,tint,tint*.96);
 }
 p.needsUpdate=true;g.computeVertexNormals();g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 const map=fiberTexture(),mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0010,roughness:.76,metalness:0,vertexColors:true,color:0xffffff});
 const bun=new T.Mesh(g,mat);bun.name="Natural wrapped hair bun";bun.scale.set(.044,.038,.035);bun.rotation.z=-.21;bun.castShadow=bun.receiveShadow=true;group.add(bun);
 const locks=wrappedKnot(mat);group.add(locks);
 // A compact dark fabric tie at the knot rather than an oversized bright ring.
 const tie=new T.Mesh(new T.TorusGeometry(.025,.0027,8,36),new T.MeshStandardMaterial({color:0x201c18,roughness:.92}));
 tie.name="Dark hair tie";tie.position.z=.024;tie.scale.y=.91;tie.castShadow=true;group.add(tie);
 const fibers=makeScalpFibers(geo);root.add(group,fibers);root.updateWorldMatrix(true,true);head.attach(group);head.attach(fibers);
 return {group,bun,tie,locks,fibers};
}
