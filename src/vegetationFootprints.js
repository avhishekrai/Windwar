// Exact ground-floor footprints: vegetation is clipped around real floors,
// not entire settlements, so lawns and gardens outside remain intact.
// Padding accounts for wind sway and the width of vegetation geometry.
function rect(x,z,minX,maxX,minZ,maxZ,pad) {
  return x>=minX-pad&&x<=maxX+pad&&z>=minZ-pad&&z<=maxZ+pad;
}
export function houseVegetationClear(doors,x,z,pad=.42) {
  if(!doors)return false;
  for(const d of doors){
    const u=x-d.x,v=z-d.z;
    if(rect(u,v,-5.705,2.305,-1.78,1.78,pad))return true; // main foundation
    if(d.beds?.length&&rect(u,v,-5.65,d.beds.some(b=>b.room===1)?2.24:-2.12,-4.94,-1.68,pad))return true; // private rooms
    if(rect(u,v,-5.70,-2.20,1.69,3.23,pad))return true; // timber veranda
    if(rect(u,v,-.97,.97,1.71,2.25,pad) || // front threshold
       rect(u,v,-6.06,-5.66,1.775,2.825,pad) || // side step
       rect(u,v,-5.50,-4.46,3.165,3.555,pad))return true; // front step
  }
  return false;
}
export function pavilionVegetationClear(x,z,pad=.42){
  return rect(x-19,z+9.2,-2.94,2.94,-1.68,1.68,pad);
}
export function cabinVegetationClear(site,x,z,pad=.42) {
  if(!site)return false;
  const a=site.angle||0,dx=x-site.x,dz=z-site.z,c=Math.cos(a),s=Math.sin(a);
  const u=c*dx-s*dz,v=s*dx+c*dz;
  // Every upgrade uses the same floor. Stair geometry extends to z=3.69.
  return rect(u,v,-2.35,2.35,-2.125,2.125,pad)||
         rect(u,v,-.83,.83,2.125,3.69,pad);
}