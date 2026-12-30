import {noise,smooth,trail,waterLevel,benches} from "./land.js";
import {district,oldTown} from "./district.js";
import {inTrekRegion,trekTrailDistance} from "./gokyoRoute.js";
import {baseZ,topZ,nearestSummitRoute} from "./summitRoute.js";

// Deterministic, world-space procedural elevation map, sampled into actual terrain vertices.
export function reliefHeightMap(x,z){
  return noise(x,z,5.6)*.78+noise(x+83.4,z-47.8,2.7)*.22;
}
const anchors=[
  [9,-21,65],[-9,-104,20],[-51,-49,19],[-72,-48,22],
  [-215,-232,18],[-223,-265,18],[-246,-232,18],[-218,-187,18],[-182,-150,19],
  [49,-82,21],[18,-36,14],[-64,-63,15],[154,-110,15],
  [-155,-299,30],[-780,520,15],[-510,480,15],[1040,-155,57],
];
function rectangularClear(x,z,cx,cz,rx,rz){
  return smooth(0,12,Math.max(Math.abs(x-cx)-rx,Math.abs(z-cz)-rz));
}
export function terrainReliefMask(x,z,h){
  // Preserve foundation, bridge, rope, shoreline and graded settlement elevations.
  if(h-waterLevel(x,z)<=.7)return 0;
  let mask=smooth(.7,3.5,h-waterLevel(x,z));
  if((x>-300&&x<200&&z>-350&&z<70)||(x>970&&x<1110&&z>-230&&z<-80)||(x<-480&&z>430&&z<565)){
    for(const [cx,cz,r] of anchors){
      const d2=(x-cx)**2+(z-cz)**2;
      if(d2<(r+12)**2)mask*=smooth(r,r+12,Math.sqrt(d2));
    }
  }
  if(x>-300&&x<80&&z>-305&&z<25){
    for(const [cx,cz] of benches)mask*=smooth(16,26,Math.hypot(x-cx,z-cz));
    mask*=rectangularClear(x,z,10,-38,43,47);
  }
  if(z>-750&&z<-480){
    mask*=rectangularClear(x,z,district.x,district.z,82,92);
    mask*=rectangularClear(x,z,oldTown.x,oldTown.z,112,132);
  }
  if(z<baseZ+20&&z>topZ-20)mask*=smooth(7,18,nearestSummitRoute(x,z)?.distance??Infinity);
  if(inTrekRegion(x,z))mask*=smooth(3.2,10,trekTrailDistance(x,z));
  else if(z>-455&&z<180)mask*=.48+.52*smooth(1.4,5,Math.abs(x-trail(z)));
  return mask;
}
export function terrainDisplacement(x,z,h,slope,q=1){
  const strength=[0,.48,.8,1][q]??.48;
  if(!strength)return 0;
  const mask=terrainReliefMask(x,z,h);
  if(!mask)return 0;
  const amplitude=.12+.47*smooth(.25,.9,slope);
  return strength*mask*amplitude*reliefHeightMap(x,z);
}
// Same vertex budget, with identical collision and rendered height samples.
export function displaceHeightField(field,m,ox,oz,step,q){
  if(!q)return field;
  const displaced=field.slice();
  for(let z=1;z<m-1;z++)for(let x=1;x<m-1;x++){
    const k=z*m+x;
    const slope=Math.hypot(field[k-1]-field[k+1],field[k-m]-field[k+m])/(2*step);
    displaced[k]+=terrainDisplacement(ox+(x-5)*step,oz+(z-5)*step,field[k],slope,q);
  }
  return displaced;
}
