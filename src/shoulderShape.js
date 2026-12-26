import * as T from "three";
// The original photographed fleece has an oversized, rounded sleeve cap.
// A gentle, localized correction reduces that padding, without altering
// the original UVs, skeleton, facial geometry, sleeves below the deltoids,
// chest zipper, neck/collar, hands or equipment attachments.
export function softenShoulderCap(geo){
 const p=geo.attributes.position,n=geo.attributes.normal,sm=T.MathUtils.smoothstep;
 let changed=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),a=Math.abs(x),y=p.getY(i),z=p.getZ(i);
  if(a<=.108||a>=.425||y<=1.365||y>=1.598)continue;
  const lateral=sm(a,.108,.195)*(1-sm(a,.29,.425));
  const height=sm(y,1.365,1.445)*(1-sm(y,1.568,1.598));
  const mask=lateral*height;if(mask<.0001)continue;
  // Pull the cap toward the actual upper arm instead of stretching the
  // entire jacket; preserve the wrinkle detail and softly blend borders.
  const dx=-Math.sign(x)*.018*mask;
  const dy=-(y-1.495)*.17*mask;
  const dz=-(z+.071)*.18*mask;
  p.setXYZ(i,x+dx,y+dy,z+dz);
  const nx=n.getX(i),ny=n.getY(i)/(1-.17*mask),nz=n.getZ(i)/(1-.18*mask),len=Math.hypot(nx,ny,nz)||1;
  n.setXYZ(i,nx/len,ny/len,nz/len);
  changed++;
 }
 p.needsUpdate=n.needsUpdate=true;return changed;
}
