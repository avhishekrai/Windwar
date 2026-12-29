// Separate body collision from static world queries (camera, arrows and terrain).
// Swept circular footprints prevent an actor skipping through an NPC during
// a fast movement step. Vertical intervals keep stacked floors independent.
export function bodyBlocks(fromX,fromZ,toX,toZ,y,r,h,p,bodyR=.32,bodyH=1.76){
  if(y+h<=p.y+.04||y>=p.y+bodyH)return false;
  const dx=toX-fromX,dz=toZ-fromZ,px=fromX-p.x,pz=fromZ-p.z;
  const rr=(bodyR+r)**2,d2=dx*dx+dz*dz,old=px*px+pz*pz;
  if(d2<1e-12)return old<rr;
  const dot=px*dx+pz*dz;
  // An old save or a scripted spawn may already overlap: allow only retreat.
  if(old<rr&&dot>=0)return false;
  const t=Math.max(0,Math.min(1,-dot/d2));
  return (px+dx*t)**2+(pz+dz*t)**2<rr;
}

export function peopleCollisions(people){
  return (fromX,fromZ,x,y,z,r,h,ignore)=>people.some(a=>{
    const o=a.root;
    if(o===ignore||!o.visible)return false;
    const sleeping=!!o.userData.sleeping;
    return bodyBlocks(fromX,fromZ,x,z,y,r,h,o.position,sleeping?.38:.32,sleeping?.70:1.76);
  });
}

// Only used for an existing overlap (e.g. Continue next to an NPC that has
// moved). Search short ground-valid escape points instead of forcing a shove.
export function clearPersonOverlap(p,world,h=1.47){
  const block=world.personBlocked;
  if(!block?.(p.x,p.z,p.x,p.y+.16,p.z,.29,h))return false;
  for(let d=.08;d<=.81;d+=.08)for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
    const sample=world.sample(x,z);
    const floor=world.campFloor?.(x,z,world.houseFloor?.(x,z,sample.h)??sample.h)??(world.houseFloor?.(x,z,sample.h)??sample.h);
    if(Math.abs(floor-p.y)>.25||sample.slope>1.28||
       world.blocked(x,floor+.28,z,.29,h)||
       world.bridgeRail?.(x,floor+.28,z,.29)||
       block(x,z,x,floor+.16,z,.29,h))continue;
    // Do not depenetrate through a thin static wall.
    let clear=true;
    for(let t=.25;t<1;t+=.25)if(world.blocked(p.x+(x-p.x)*t,p.y+.28,p.z+(z-p.z)*t,.29,h)){clear=false;break;}
    if(!clear)continue;
    p.set(x,floor,z);return true;
  }
  return false;
}
