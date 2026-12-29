// Original low-cost 3D village harvest assets. Materials use generated PBR
// maps (sRGB base color, linear roughness and tangent-space normal maps).
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function mapTexture(data,n,color=false){
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);
 t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
const materialCache={};
function material(kind){
 if(materialCache[kind])return materialCache[kind];
 const n=kind==="bamboo"||kind==="soil"||kind==="kernel"?256:128,rand=rng(389+kind.length*23),col=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),norm=new Uint8Array(n*n*4),height=new Float32Array(n*n);
 const tones={bamboo:[177,133,76],leaf:[113,138,57],grain:[130,79,41],kernel:[164,114,62],soil:[111,78,51],rope:[131,91,50]};
 const tone=tones[kind];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,u=x/n,v=y/n,j=(i*4),noise=rand()-.5;
  let shade=1,relief=0,r=.86;
  if(kind==="bamboo"||kind==="rope"){
   const fibers=.045*Math.sin(u*TAU*36+Math.sin(v*TAU*2)*.38)+.032*Math.sin(u*TAU*59+.28*Math.sin(v*TAU*3))+.037*Math.sin(u*TAU*8+.9*Math.sin(v*TAU));
   const edge=.12*Math.pow(Math.cos(u*TAU),16);
   shade+=fibers+noise*.08+edge-.045*Math.sin(v*TAU*3+u*5);relief=.23*fibers+noise*.014;r=.77+fibers*.36;
  }else if(kind==="leaf"){
   const mid=Math.exp(-Math.pow((u-.5)*37,2)),vein=Math.pow(Math.max(0,Math.cos((u*16+v*2.5)*TAU)),14);
   shade+=.19*mid+.11*vein+.10*(v-.5)+noise*.07;relief=.055*mid+.018*vein+noise*.006;r=.68;
  }else if(kind==="kernel"){
   const cx=u*43,cy=v*49+Math.floor(cx)*.47,fu=cx-Math.floor(cx)-.5,fv=cy-Math.floor(cy)-.5;
   const dist=Math.hypot(fu*.9,fv),dome=clamp(1-dist*1.7);
   const variety=.08*Math.sin(Math.floor(cx)*93.1+Math.floor(cy)*54.7);
   shade=.67+.55*dome+variety+noise*.09;relief=.19*dome;r=.88;
  }else if(kind==="grain"){
   const pore=.14*Math.sin(u*TAU*16)*Math.cos(v*TAU*20)+noise*.22;
   shade+=pore+.08*Math.sin(v*TAU*7);relief=.10*pore;r=.88;
  }else {
   const lumps=.11*Math.sin(u*TAU*13+Math.cos(v*TAU*17))+.09*Math.cos(v*TAU*23-u*TAU*8)+noise*.43;
   shade+=lumps;relief=.16*lumps;r=.94;
  }
  height[i]=relief;for(let c=0;c<3;c++){col[j+c]=Math.round(clamp(tone[c]*shade,0,255));rough[j+c]=Math.round(clamp(r,0,1)*255);}col[j+3]=rough[j+3]=255;
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,dx=height[y*n+((x+1)%n)]-height[y*n+((x+n-1)%n)],dy=height[((y+1)%n)*n+x]-height[((y+n-1)%n)*n+x],l=Math.hypot(dx,dy,1);
  norm[i]=Math.round(127.5*(1-dx/l));norm[i+1]=Math.round(127.5*(1-dy/l));norm[i+2]=Math.round(127.5*(1+1/l));norm[i+3]=255;
 }
 const m=new T.MeshStandardMaterial({name:kind+" PBR",map:mapTexture(col,n,true),normalMap:mapTexture(norm,n),roughnessMap:mapTexture(rough,n),roughness:1,metalness:0,vertexColors:true,side:T.DoubleSide});
 m.normalScale.set(kind==="soil"?1.4:1.0,kind==="soil"?1.4:1.0);materialCache[kind]=m;return m;
}
const tmp=new T.Color();
function tint(g,c){const a=new Float32Array(g.attributes.position.count*3);tmp.setRGB(c,c,c);for(let i=0;i<a.length;i+=3)tmp.toArray(a,i);g.setAttribute("color",new T.BufferAttribute(a,3));return g;}
function mesh(g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;return o;}
function geo(p,uv,col,ind){
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setAttribute("color",new T.Float32BufferAttribute(col,3));g.setIndex(ind);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
// Real crossed flattened cane ribbons. Two opposite helices alternate
// over/under the intersecting family; the basket is open and double-sided.
let wovenBase=null,trimBase=null,strapBase=null,grainHeap=null;
function basketShape(){
 if(wovenBase)return;
 const p=[],uv=[],colors=[],idx=[],N=36,segments=42,span=1.24,H=.72,random=rng(9327);
 const radius=(v)=>.222+.218*v+.020*Math.sin(Math.PI*v);
 for(const dir of [-1,1])for(let i=0;i<N;i++){
  const phase=i*TAU/N,shade=.77+random()*.40,edge=.003*(random()-.5);
  const start=p.length/3;
  for(let k=0;k<=segments;k++){
   const v=k/segments,a=phase+dir*span*v;
   const weave=Math.cos(Math.PI*(2*N*span*v/TAU+dir*i))*.0085*dir;
   const rad=radius(v),width=rad*TAU/N*.70;
   for(let j=0;j<3;j++){
    const s=j-1,theta=a+s*width/(2*rad),r=rad+weave+edge+(j===1?.003:0);
    p.push(r*Math.cos(theta),.042+H*v+.005*Math.sin(theta*3)*v,r*.96*Math.sin(theta));
    uv.push(j*.5,v*2.3);const c=shade*(j===1?1:.91);colors.push(c,c,c);
   }
   if(k)for(let j=0;j<2;j++){const a=start+(k-1)*3+j,b=a+3;idx.push(a,b,a+1,b,b+1,a+1)}
  }
 }
 // Crossed bottom strips clipped to a circular base, with small over-under relief.
 for(let dir=0;dir<2;dir++)for(let i=-7;i<=7;i++){
  const z=i*.028,r=.220,half=Math.sqrt(Math.max(0,r*r-z*z)),start=p.length/3,steps=15;
  if(half<.025)continue;
  for(let k=0;k<=steps;k++){
   const along=-half+2*half*k/steps,y=.036+(dir?-.003:.003)*Math.cos((k+i)*Math.PI);
   for(const s of [-1,1]){
    const cross=z+s*.0145;
    if(dir===0)p.push(along,y,cross);else p.push(cross,y,along);
    uv.push((s+1)/2,k/steps);colors.push(.92,.92,.92);
   }
   if(k){const a=start+(k-1)*2;idx.push(a,a+2,a+1,a+2,a+3,a+1);}
  }
 }
 wovenBase=geo(p,uv,colors,idx);
 const trim=[];
 for(const [r,y,thick] of [[.440,.764,.018],[.428,.736,.013],[.222,.047,.015],[.232,.090,.013]]){
  const g=new T.TorusGeometry(r,thick,6,80).rotateX(Math.PI/2).scale(1,1,.96).translate(0,y,0);trim.push(tint(g,.88));
 }
 for(let s=0;s<2;s++){
  const points=[];for(let i=0;i<=144;i++){let a=i*TAU/144,q=a*26+s*Math.PI;points.push(new T.Vector3((.440+.008*Math.cos(q))*Math.cos(a),.763+.013*Math.sin(q),(.440+.008*Math.cos(q))*.96*Math.sin(a)));}
  trim.push(tint(new T.TubeGeometry(new T.CatmullRomCurve3(points.slice(0,-1),true),144,.006,4,true),s?.60:.71));
 }
 trimBase=mergeGeometries(trim);trim.forEach(g=>g.dispose());
 // A short doubled carrying rope hangs from the upper rim, not a solid lid.
 const ropes=[];for(const side of [-1,1]){
  const pts=[new T.Vector3(side*.28,.704,-.26),new T.Vector3(side*.31,.56,-.36),new T.Vector3(side*.23,.36,-.30),new T.Vector3(side*.12,.20,-.23)];
  ropes.push(tint(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.011,6,false),.96));
 }
 strapBase=mergeGeometries(ropes);ropes.forEach(g=>g.dispose());
 let g=new T.SphereGeometry(1,40,20);const a=g.attributes.position,rand=rng(871);
 for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),w=1+(.03*(rand()-.5));a.setXYZ(i,x*.385*w,.58+y*.108*w,z*.37*w);}g.computeVertexNormals();const heapUV=g.attributes.uv;for(let i=0;i<heapUV.count;i++)heapUV.setXY(i,heapUV.getX(i)*8,heapUV.getY(i)*6);grainHeap=tint(g,1.10);
}
export function doko(fill=0,seed=0){
 basketShape();const root=new T.Group();root.name="Handwoven doko";
 root.add(mesh(wovenBase,material("bamboo"),"Interlaced bamboo strips"),mesh(trimBase,material("bamboo"),"Bound double bamboo rim"),mesh(strapBase,material("rope"),"Carry rope"));
 if(fill){
  const lining=[];for(let i=0;i<=12;i++){const v=i/12*.91;lining.push(new T.Vector2(.209+.218*v+.020*Math.sin(Math.PI*v),.042+.72*v))}const cloth=tint(new T.LatheGeometry(lining,52).scale(1,1,.96),.72);root.add(mesh(cloth,material("rope"),"Woven grain liner"));
  const mound=mesh(grainHeap,material("kernel"),"Loose millet grain");root.add(mound);
  const grain=new T.OctahedronGeometry(1,0),N=850,instance=new T.InstancedMesh(tint(grain,1),material("kernel"),N),rand=rng(seed+821),o=new T.Object3D();
  instance.name="Individual millet kernels";instance.castShadow=true;instance.receiveShadow=true;
  for(let i=0;i<N;i++){
   const angle=TAU*rand(),r=Math.sqrt(rand())*.374,y=.58+.108*Math.sqrt(Math.max(0,1-(r/.386)**2));
   const size=.004+rand()*.0035;
   o.position.set(Math.cos(angle)*r,y+.002,Math.sin(angle)*r*.96);o.rotation.set(rand()*TAU,rand()*TAU,rand()*TAU);o.scale.set(size,size*.77,size*.84);o.updateMatrix();instance.setMatrixAt(i,o.matrix);
   const c=.86+rand()*.39;instance.setColorAt(i,new T.Color(c,c,c));
  }
  instance.instanceMatrix.needsUpdate=true;instance.computeBoundingBox();instance.computeBoundingSphere();root.add(instance);
  root.setHarvestLOD=distance=>{instance.visible=distance<9;};
 }
 return root;
}
// Long folded grass-like leaves with a curved midrib, tapered tips and true
// three-dimensional stems. Branched finger-shaped seed heads at maturity.
let plants=[];
function makePlant(seed){
 const rand=rng(seed),fol=[],heads=[],simpleHeads=[],height=.86+.22*rand(),stemTop=new T.Vector3(.05*(rand()-.5),height,.04*(rand()-.5));
 const stemPts=[new T.Vector3(0,0,0),new T.Vector3(-.012,height*.34,.012),new T.Vector3(.012,height*.73,0),stemTop];
 fol.push(tint(new T.TubeGeometry(new T.CatmullRomCurve3(stemPts),10,.008,5,false),.85));
 for(let i=0;i<6;i++){
  const y=height*(.15+i*.105),a=i*2.39+rand()*.3,dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx,len=.19+.16*rand(),lift=.12+.08*rand(),width=.032+.013*rand(),p=[],uv=[],col=[],idx=[];
  for(let k=0;k<=10;k++){
   let t=k/10,curve=len*t,yy=y+lift*Math.sin(t*Math.PI*.9)-.105*t*t,ww=width*Math.sin(Math.PI*t)**.65*.5+.0008;
   for(let j=0;j<3;j++){
    const u=(j-1),side=ww*u;p.push(dx*curve+sx*side,yy-Math.abs(u)*ww*.45,dz*curve+sz*side);uv.push(j*.5,t);const c=.75+.16*(1-t)+(j===1?.13:0);col.push(c,c,c);
   }
   if(k)for(let j=0;j<2;j++){const a=(k-1)*3+j,b=a+3;idx.push(a,b,a+1,b,b+1,a+1);}
  }
  fol.push(geo(p,uv,col,idx));
 }
 const number=5+Math.floor(rand()*2);
 for(let f=0;f<number;f++){
  const angle=f*TAU/number+rand()*.38,dx=Math.cos(angle),dz=Math.sin(angle),len=.115+rand()*.062;
  const points=[stemTop.clone(),stemTop.clone().add(new T.Vector3(dx*.028,.045,dz*.028)),stemTop.clone().add(new T.Vector3(dx*len*.58,.072+len*.17,dz*len*.58)),stemTop.clone().add(new T.Vector3(dx*len,.055+len*.34,dz*len))];
  const curve=new T.CatmullRomCurve3(points);const shade=.74+rand()*.45;
  const finger=tint(new T.TubeGeometry(curve,8,.0125,6,false),shade);heads.push(finger);simpleHeads.push(finger);
  for(let k=1;k<=6;k++){
   const t=k/7,c=curve.getPoint(t),tangent=curve.getTangent(t),right=new T.Vector3(-tangent.z,0,tangent.x).normalize(),up=new T.Vector3().crossVectors(tangent,right).normalize();
   for(let j=0;j<2;j++){
    const phase=j*Math.PI+k*.83,point=c.clone().addScaledVector(right,.010*Math.cos(phase)).addScaledVector(up,.010*Math.sin(phase));
    const gr=new T.OctahedronGeometry(1).scale(.0082,.012,.0079).rotateZ(phase*.24).translate(...point.toArray());heads.push(tint(gr,shade*(.86+rand()*.3)));
   }
  }
 }
 // Both plant batches share textures and geometry across all plots.
 const a=mergeGeometries(fol.map(g=>g.index?g.toNonIndexed():g)),b=mergeGeometries(heads.map(g=>g.index?g.toNonIndexed():g)),low=mergeGeometries(simpleHeads.map(g=>g.index?g.toNonIndexed():g));
 fol.forEach(g=>g.dispose());heads.forEach(g=>g.dispose());return {fol:a,head:b,low};
}
let soilBase=null;
function bedGeometry(){
 if(soilBase)return soilBase;
 const g=new T.PlaneGeometry(3.70,1.10,36,12).rotateX(-Math.PI/2),p=g.attributes.position,u=g.attributes.uv,rand=rng(1312);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),edge=clamp(Math.min((1.85-Math.abs(x))*9,(.55-Math.abs(z))*11));p.setY(i,.009+edge*(.057+.018*Math.cos(z*28)+.018*(rand()-.5)));u.setXY(i,(x+1.85)*1.7,(z+.55)*1.7);}
 g.computeVertexNormals();soilBase=tint(g,1);return soilBase;
}
export function milletBed(seed=0){
 if(!plants.length)plants=[makePlant(734),makePlant(381)];
 const root=new T.Group(),rand=rng(seed+451),dummy=new T.Object3D();root.name="Millet terrace";
 root.add(mesh(bedGeometry(),material("soil"),"Worked soil and furrow"));
 const positions=[[],[]],high=[],low=[];
 for(let row=0;row<2;row++)for(let i=0;i<8;i++){
  const x=(i-3.5)*.402+(row?.07:-.07)+(rand()-.5)*.055,z=(row-.5)*.48+(rand()-.5)*.08;
  positions[(i+row)%2].push({x,z,y:.064,rotation:rand()*TAU,s:.75+rand()*.25,color:.83+rand()*.32});
 }
 for(let v=0;v<2;v++){
  const plant=plants[v],list=positions[v];
  for(const [g,mat,name] of [[plant.fol,material("leaf"),"Millet stems and folded leaves"],[plant.head,material("grain"),"Mature finger millet seed heads"],[plant.low,material("grain"),"Distant simplified seed heads"]]){
   const inst=new T.InstancedMesh(g,mat,list.length);inst.name=name;inst.castShadow=inst.receiveShadow=true;
   list.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rotation,0);dummy.scale.set(p.s,p.s,p.s);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);inst.setColorAt(i,new T.Color(p.color,p.color,p.color))});
   inst.instanceMatrix.needsUpdate=true;inst.computeBoundingBox();inst.computeBoundingSphere();root.add(inst);
   if(g===plant.head)high.push(inst);if(g===plant.low){low.push(inst);inst.visible=false;}
  }
 }
 let detailed=true;root.setHarvestLOD=distance=>{const next=detailed?distance<13:distance<11;if(next===detailed)return;detailed=next;for(const o of high)o.visible=detailed;for(const o of low)o.visible=!detailed;};
 return root;
}