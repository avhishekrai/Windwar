export function withinChulo(p,d){
 return !!d&&p.x>d.x-.42&&p.x<d.x+1.18&&Math.abs(p.z-d.z+.18)<.95&&Math.abs(p.y-d.y-.16)<.35;
}

// Use the same surface for the capsule, the soles and landing recovery.
export function standingFloor(world,x,z,y,h=world.sample(x,z).h){
 h=world.houseFloor?.(x,z,h)??h;
 h=world.shrineFloor?.(x,z,h,y)??h;
 return world.campFloor?.(x,z,h)??h;
}

// Resolve an existing overlap only. A normal approach still uses solid walls.
// A player who clips the edge of a prop on landing can retreat without a jump.
export function recoverOverlap(p,world,height,boat){
 const y=p.y+.28;
 if(!world.blocked(p.x,y,p.z,.29,height))return false;
 const centerBlocked=world.blocked(p.x,y,p.z,.01,height);
 for(let ring=1;ring<=18;ring++){
  const radius=.06*ring;
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12,dx=radius*Math.cos(angle),dz=radius*Math.sin(angle);
   const x=p.x+dx,z=p.z+dz,ground=world.sample(x,z);
   if(ground.slope>1.28)continue;
   const floor=standingFloor(world,x,z,p.y,ground.h);
   if(Math.abs(floor-p.y)>.32||world.blocked(x,floor+.28,z,.305,height)||
     world.bridgeRail?.(x,floor+.28,z,.29)||
     world.personBlocked?.(x,z,x,floor+.16,z,.29,height)||
     (boat&&Math.hypot(x-boat.x,z-boat.z)<1.23))continue;
   // Never cross a second collider or cut through a partition. If the
   // centre is inside a solid already, exit its core just once.
   let inside=centerBlocked,clear=true;
   for(let j=1;j<ring;j++){
    const t=j/ring;
    if(!world.blocked(p.x+dx*t,y,p.z+dz*t,.01,height))inside=false;
    else if(!inside){clear=false;break;}
   }
   if(clear){p.set(x,floor,z);return true;}
  }
 }
 return false;
}
