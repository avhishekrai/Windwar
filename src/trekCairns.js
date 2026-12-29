import * as T from "three";
import {snowSurface} from "./snowAccumulation.js";
import {trekPath,viewpointPath,summitApproachPath,trekTrailDistance} from "./gokyoRoute.js";
// Small stone cairns along the path; scenery only, never harvestable.
export function trekkingCairns(world){
  const points=[];
  for(const path of [trekPath,viewpointPath,summitApproachPath]){
    let distance=0,last=-40;
    for(let i=1;i<path.length-1;i++){
      const [x,z]=path[i], [ax,az]=path[i-1], [bx,bz]=path[i+1];
      distance+=Math.hypot(x-ax,z-az);
      if(distance-last<27||distance<55)continue;
      last=distance;
      const len=Math.hypot(bx-ax,bz-az)||1, sign=points.length%2?1:-1;
      const cx=x+(bz-az)/len*3.2*sign,cz=z-(bx-ax)/len*3.2*sign;
      if(trekTrailDistance(cx,cz)<2.1)continue;
      const h=world.heightAt(cx,cz);
      points.push([cx,h,cz,path===summitApproachPath?0xe68732:path===viewpointPath?0x58a7bb:0xc0a584]);
    }
  }
  const g=new T.DodecahedronGeometry(1,0),m=snowSurface(new T.MeshStandardMaterial({roughness:.96}));
  const mesh=new T.InstancedMesh(g,m,points.length*4),pose=new T.Object3D(),color=new T.Color();
  mesh.name="Stone trail cairns (not resources)";
  points.forEach(([x,y,z,paint],i)=>{
    for(let j=0;j<4;j++){
      const r=[.36,.30,.23,.15][j];pose.position.set(x+Math.sin(i*4+j)*.045,y+[.16,.36,.53,.68][j],z+Math.cos(i*3+j)*.045);
      pose.scale.set(r,r*.67,r*.82);pose.rotation.set(.16*Math.sin(i+j),i*.8+j*.53,.13*Math.cos(i+j));pose.updateMatrix();
      const index=i*4+j;mesh.setMatrixAt(index,pose.matrix);mesh.setColorAt(index,color.set(j===3?paint:j%2?0x777675:0x9a938b));
    }
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();world.scene.add(mesh);
  return p=>{mesh.visible=p.x>-50&&p.z<-85;};
}
