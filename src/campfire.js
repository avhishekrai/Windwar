import * as T from "three";
import {metalMaterial} from "./pbrMaterials.js";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {createCampSmoke} from "./campSmoke.js";
import {makeFlames} from "./campFlames.js";
import {emberMaterial,emberIntensity} from "./emissive.js";
export const fireCost={wood:3,stone:3}, fireSeconds=240, fuelWood=1, fuelSeconds=120, cookSeconds=3;
export function fireSite(world,site){
  for(const [x,z] of [[3.6,2.2],[-3.6,2.2],[3.7,-1.2],[-3.7,-1.2],[0,4.6]]){
    const v=new T.Vector3(x,0,z).applyAxisAngle(T.Object3D.DEFAULT_UP,site.angle).add(new T.Vector3(site.x,0,site.z));
    const g=world.sample(v.x,v.z);
    if(g.h>0.2&&g.slope<.65&&!world.blocked(v.x,g.h+.1,v.z,.65,.6))return {x:v.x,y:g.h,z:v.z};
  }
  return null;
}
export function makeFire(scene,site){
  const root=new T.Group();root.name="Campfire";root.position.set(site.x,site.y,site.z);scene.add(root);
  const dummy=new T.Object3D(),rand=(i)=>{let x=Math.sin(i*158.21+9.7)*43758.54;return x-Math.floor(x);};
  // Jagged, weathered stone with small-scale variation rather than a ring of angular blocks.
  const rawStone=new T.IcosahedronGeometry(.2,3);rawStone.deleteAttribute("normal");rawStone.deleteAttribute("uv");
  const rockGeo=mergeVertices(rawStone,.0001),rp=rockGeo.attributes.position;rawStone.dispose();
  const colors=[];
  for(let j=0;j<rp.count;j++){const x=rp.getX(j),y=rp.getY(j),z=rp.getZ(j);
    const bump=1+.105*Math.sin(x*22+y*17+z*18)*Math.cos(z*26-x*15)+.035*Math.sin(y*85+x*52);
    rp.setXYZ(j,x*bump,y*bump,z*bump);
    const gray=.67+.09*Math.sin(x*47+y*36+z*19)+.045*Math.sin(x*99-y*78+z*43);
    colors.push(gray*.93,gray*.90,gray*.84);
  }
  rp.needsUpdate=true;rockGeo.computeVertexNormals();rockGeo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const stone=new T.MeshStandardMaterial({color:0x9a958a,roughness:.98,vertexColors:true});
  const stones=new T.InstancedMesh(rockGeo,stone,12);stones.name="Weathered fire ring";
  for(let i=0;i<12;i++){let a=i*Math.PI/6,r=.55+.025*Math.sin(i*2.4);dummy.position.set(Math.sin(a)*r,.10+rand(i+20)*.025,Math.cos(a)*r);dummy.rotation.set(i*.53,a,i*.25);dummy.scale.set(.85+rand(i+35)*.38,.64+rand(i+9)*.26,.83+rand(i+4)*.22);dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);stones.setColorAt(i,new T.Color().setScalar(.72+.28*rand(i+80)));}
  stones.castShadow=stones.receiveShadow=true;root.add(stones);
  const ash=new T.MeshStandardMaterial({color:0x302723,roughness:1});
  const bed=new T.Mesh(new T.CylinderGeometry(.49,.51,.035,24),ash);bed.position.y=.026;bed.receiveShadow=true;root.add(bed);
  const barkData=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    let n=Math.sin(x*.49+Math.sin(y*.13)*1.3)+.58*Math.sin(x*1.28+Math.sin(y*.093)*2.1)+.32*Math.cos(x*2.2+y*.07);
    let b=20+(n+1.8)*15+rand(x+128*y)*8;
    let k=(y*128+x)*4;barkData[k]=b*.94;barkData[k+1]=b*.75;barkData[k+2]=b*.61;barkData[k+3]=255;
  }
  const bark=new T.DataTexture(barkData,128,128);bark.colorSpace=T.SRGBColorSpace;bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.magFilter=T.LinearFilter;bark.minFilter=T.LinearMipmapLinearFilter;bark.generateMipmaps=true;bark.needsUpdate=true;
  const wood=new T.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.009,roughness:1,color:0xb6a48f});
  const endMat=new T.MeshStandardMaterial({color:0x51402d,roughness:1});
  for(let i=0;i<5;i++){const len=.60+rand(i+112)*.17;
    const log=new T.Mesh(new T.CylinderGeometry(.061+rand(i+7)*.015,.075,len,14,3),[wood,endMat,endMat]);
    log.rotation.set(Math.PI/2,i*Math.PI/5+.22,(i%2)*.22);log.position.set(Math.sin(i*2.4)*.07,.11+(i%2)*.065,Math.cos(i*2.4)*.07);log.castShadow=log.receiveShadow=true;root.add(log);}
  const coalMat=emberMaterial();
  const coals=new T.InstancedMesh(new T.IcosahedronGeometry(.04,1),coalMat,38);coals.name="Glowing coal bed";
  for(let i=0;i<coals.count;i++){const a=i*2.39996,r=Math.sqrt(rand(i+64))*.37;dummy.position.set(Math.cos(a)*r,.055+rand(i+200)*.09,Math.sin(a)*r);dummy.rotation.set(i*.3,a,i*.42);dummy.scale.set(.65+rand(i+19),.35+rand(i+31)*.40,.50+rand(i+54));dummy.updateMatrix();coals.setMatrixAt(i,dummy.matrix);coals.setColorAt(i,new T.Color().setHSL(.025+.04*rand(i+12),.75,.25+.22*rand(i+29)));}
  root.add(coals);
  const flames=makeFlames(root);
  const light=new T.PointLight(0xff9a55,2.2,4.6,2);light.position.y=.40;root.add(light);
  const smoke=createCampSmoke(scene,root);
  const iron=metalMaterial(0x3b3b38,{roughness:1,metalness:.62});
  for(const sign of [-1,1]){const leg=new T.Mesh(new T.CylinderGeometry(.025,.03,.46,6),iron);leg.position.set(sign*.38,.23,0);root.add(leg);}
  for(let i=0;i<5;i++){const bar=new T.Mesh(new T.CylinderGeometry(.012,.012,.78,6),iron);bar.rotation.z=Math.PI/2;bar.position.set(0,.455,(i-2)*.10);root.add(bar);}
  const food=new T.Mesh(new T.BoxGeometry(.20,.065,.11),new T.MeshStandardMaterial({color:0xa65036,roughness:.9}));food.position.set(.17,.5,.13);root.add(food);food.visible=false;
  function update(time,lit,cooking){
    light.intensity=lit?2.2+.42*Math.sin(time*8.2)+.26*Math.sin(time*15.1):0;
    coalMat.emissiveIntensity=emberIntensity(time,lit);
    food.visible=lit&&cooking;flames.update(time,lit);smoke.update(time,lit,cooking);
  }
  update(0,true,false);return {root,update};
}
