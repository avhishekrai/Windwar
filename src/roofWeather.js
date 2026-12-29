/** Weather collision uses the same local rectangles as the visible roof pieces.
 * Roofs shelter only points below them; nearby sky and the far side of eaves
 * continue to rain. Dynamic transforms are read each frame (saved/rotated homes).
 */
const register=(world,object,x0,x1,z0,z1,height)=>{
 (world.weatherRoofs??=[]).push({object,x0,x1,z0,z1,height});
};
export function registerVillageWeatherRoofs(world,doors){
 for(const d of doors){
  const house=()=>d.house;
  register(world,house,-6.16,2.76,-2.20,2.20,(x,z)=>3.35-.40*Math.abs(z));
  register(world,house,-5.81,-2.09,1.65,3.45,(x,z)=>2.49-.266*(z-2.55));
  if(d.beds.length){
   const end=d.beds.some(b=>b.room===1)?2.24:-2.12;
   register(world,house,-5.96,end+.31,-5.35,-1.32,(x,z)=>2.95-.158*Math.max(0,-z-1.58));
  }
 }
}
export function registerPavilionWeatherRoof(world,pavilion){
 register(world,()=>pavilion,-3.15,3.15,-2.03,2.03,(x,z)=>2.77-.31*Math.abs(z));
}
export function registerCampWeatherRoof(world,getHome){
 register(world,getHome,-2.83,2.83,-2.66,2.66,(x,z)=>3.73-.535*Math.abs(x));
}
export function registerRectWeatherRoof(world,getObject,w,d,height){
 register(world,getObject,-w/2,w/2,-d/2,d/2,height);
}
export function weatherRoofField(world,px,pz,radius=0){
 const nearby=[];
 for(const roof of world.weatherRoofs||[]){
  const obj=roof.object(),pos=obj?.position;if(!pos)continue;
  const bound=Math.hypot(Math.max(Math.abs(roof.x0),Math.abs(roof.x1)),Math.max(Math.abs(roof.z0),Math.abs(roof.z1)));
  if(Math.abs(pos.x-px)>radius+bound||Math.abs(pos.z-pz)>radius+bound)continue;
  const angle=obj.rotation?.y||0;
  nearby.push({...roof,x:pos.x,z:pos.z,y:pos.y,c:Math.cos(angle),s:Math.sin(angle),bound});
 }
 function below(x,y,z,pad=0){
  for(const r of nearby){
   const dx=x-r.x,dz=z-r.z;
   if(Math.abs(dx)>r.bound+pad||Math.abs(dz)>r.bound+pad||y<r.y-2.3||y>r.y+20)continue;
   const u=dx*r.c-dz*r.s,v=dx*r.s+dz*r.c;
   if(u<r.x0-pad||u>r.x1+pad||v<r.z0-pad||v>r.z1+pad)continue;
   const a=Math.max(r.x0,Math.min(r.x1,u)),b=Math.max(r.z0,Math.min(r.z1,v));
   if(y<r.y+r.height(a,b)+.025)return true;
  }
  return false;
 }
 function streak(x,y,z,xx,yy,zz){
  if(!nearby.length)return false;
  return below(x,y,z,.015)||below(xx,yy,zz,.015)||below((x+xx)/2,(y+yy)/2,(z+zz)/2,.015);
 }
 return {below,streak,nearby};
}
export const shelteredByRoof=(world,x,y,z)=>weatherRoofField(world,x,z).below(x,y,z)||!!world.campCovered?.(x,z,y);
