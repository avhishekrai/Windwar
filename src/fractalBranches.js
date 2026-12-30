import {Vector3} from "three";
const V=Vector3;
const radial=(angle,length,rise)=>new V(Math.sin(angle)*length,rise,Math.cos(angle)*length);
export function branchPoint(branch,t){
  return t<.5?branch.start.clone().lerp(branch.mid,t*2):branch.mid.clone().lerp(branch.tip,(t-.5)*2);
}
// Recursively fork from actual parent geometry, preserving length and thickness
// ratios at each scale. Every branch shares a deterministic per-tree seed.
export function fractalBranches(root,depth,broad,r){
  const result=[];
  function grow(parent,remaining,order){
    if(!remaining)return;
    const span=parent.start.distanceTo(parent.tip);
    if(span<.12||parent.radius<.0018)return;
    for(const side of [-1,1]){
      const t=(side<0?.39:.68)+r()*.11;
      const start=branchPoint(parent,t);
      const angle=parent.angle+side*(.54+r()*.52);
      const length=span*((broad?.40:.43)+r()*.18)*(1-.14*t);
      const rise=length*(broad?.42+r()*.46:.04+r()*.27);
      const tip=start.clone().add(radial(angle,length,rise));
      const mid=start.clone().lerp(tip,.48);
      mid.y-=length*(broad?.06:.10);
      const radius=parent.radius*(.46+r()*.09)*(1-.18*t);
      const node={start,mid,tip,angle,radius,order,parent,t,terminal:remaining===1};
      result.push(node);
      grow(node,remaining-1,order+1);
    }
  }
  grow(root,depth,1);
  return result;
}
