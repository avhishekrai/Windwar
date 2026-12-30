// Compressed game adaptation of the south-side Everest expedition: long
// traverses and switchbacks between a few genuinely technical ice pitches.
export const baseZ=-800, topZ=-1325;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const lerp=(a,b,t)=>a+(b-a)*t;
// at=-z, x, terrain height, rope above this station, mountain landmark.
// Imported survey is retained away from a graded, narrow walking shelf.
const pitches=[
 [800,0,53,true,"Lower icefall step"],
 [812,0,71,false,"Khumbu Icefall traverse"],
 [838,-78,114,false,"Icefall switchback"],
 [863,0,164,false,"Western glacier approach"],
 [882,78,199,true,"Khumbu Icefall step"],
 [895,78,228,false,"Western Cwm"],
 [925,-78,266,false,"Western Cwm traverse"],
 [955,78,298,false,"Camp II switchback"],
 [979,-85,327,true,"Lhotse Face step"],
 [993,-85,355,false,"Lhotse Face traverse"],
 [1022,85,403,false,"Camp III switchback"],
 [1050,-85,435,false,"Yellow Band traverse"],
 [1080,85,496,false,"Geneva Spur"],
 [1107,-65,526,false,"South Col traverse"],
 [1135,70,551,true,"South Col step"],
 [1147,70,572,false,"Balcony"],
 [1182,-38,585,false,"Balcony traverse"],
 [1216,93,594,false,"South ridge"],
 [1251,7,604,false,"South Summit traverse"],
 [1287,65,606,false,"Cornice traverse"],
 [1316,50,608,true,"Final summit step"],
 [1325,50,620,false,"Summit"],
].map(([at,x,h,rope,name])=>({at,x,h,rope,name}));
const segments=[];
let cumulative=0;
for(let i=0;i<pitches.length-1;i++){
 const a=pitches[i],b=pitches[i+1], dz=b.at-a.at;
 // C1 smooth switchback turns; straight short ropes stay in place.
 const xAt=t=>lerp(a.x,b.x,ease(t));
 const n=Math.ceil(dz*4);
 const table=[0];let x=a.x;
 for(let j=1;j<=n;j++){const nx=xAt(j/n);table.push(table.at(-1)+Math.hypot(nx-x,dz/n));x=nx;}
 const length=table.at(-1);
 segments.push({a,b,dz,xAt,n,table,length,start:cumulative,grade:(b.h-a.h)/length});
 cumulative+=length;
}
export const summitRouteLength=cumulative;
function getSegment(z){
 const at=clamp(-z,-baseZ,-topZ);
 let lo=0,hi=segments.length-1;
 while(lo<hi){const m=(lo+hi+1)>>1;if(at>=segments[m].a.at)lo=m;else hi=m-1;}
 return segments[lo];
}
export function sectionAt(z){return z<=topZ?pitches.at(-1):getSegment(z).a;}
function localDistance(segment,t){
 const q=clamp(t,0,1)*segment.n,i=Math.min(segment.n-1,Math.floor(q));
 return lerp(segment.table[i],segment.table[i+1],q-i);
}
export function lineX(z){
 const s=getSegment(z);return s.xAt(clamp((-z-s.a.at)/s.dz,0,1));
}
export function routeDistanceAtZ(z){
 const s=getSegment(z);return s.start+localDistance(s,(-z-s.a.at)/s.dz);
}
export function routeMetresPerZ(z){
 const s=getSegment(z),t=clamp((-z-s.a.at)/s.dz,0,1);
 return Math.hypot(1,(s.b.x-s.a.x)*6*t*(1-t)/s.dz);
}
export function routeSlope(z){return getSegment(z).grade;}
export function routePointAtDistance(distance){
 const d=clamp(distance,0,summitRouteLength);
 let lo=0,hi=segments.length-1;
 while(lo<hi){const m=(lo+hi+1)>>1;if(d>=segments[m].start)lo=m;else hi=m-1;}
 const s=segments[lo],q=d-s.start;
 let a=0,b=s.n;
 while(b-a>1){const m=(a+b)>>1;if(s.table[m]>q)b=m;else a=m;}
 const t=(a+clamp((q-s.table[a])/(s.table[b]-s.table[a]),0,1))/s.n;
 return {x:s.xAt(t),z:-(s.a.at+t*s.dz)};
}
function bedHeight(z){
 const s=getSegment(z),l=localDistance(s,(-z-s.a.at)/s.dz);
 return s.a.h+l*s.grade;
}
export const summitAltitude=z=>Math.round(5364+(8849-5364)*
 clamp((bedHeight(z)-53)/(620-53),0,1));
export const summitWalkingDistance=segments.reduce((n,s)=>n+(s.a.rope?0:s.length),0);
export const summitRopeDistance=summitRouteLength-summitWalkingDistance;
// Densified true-length points for terrain, map and physical rope contacts.
export const summitPath=[];
for(const seg of segments){
 const n=Math.ceil(seg.length/2);
 for(let i=0;i<n;i++){
  const distance=seg.start+seg.length*i/n, {x,z}=routePointAtDistance(distance);
  summitPath.push([x,z,bedHeight(z),distance,seg.a.rope]);
 }
}
summitPath.push([lineX(topZ),topZ,620,summitRouteLength,false]);
const CELL=24, SHOULDER=25, grid=new Map();
const key=(x,z)=>x*16384+z;
for(let i=1;i<summitPath.length;i++){
 const [x,z,y,s,rope]=summitPath[i-1],[bx,bz,by,bs]=summitPath[i];
 const dx=bx-x,dz=bz-z,l2=dx*dx+dz*dz;
 const entry={x,z,y,s,rope,dx,dz,dy:by-y,ds:bs-s,l2};
 for(let gx=Math.floor((Math.min(x,bx)-SHOULDER)/CELL);gx<=Math.floor((Math.max(x,bx)+SHOULDER)/CELL);gx++)
  for(let gz=Math.floor((Math.min(z,bz)-SHOULDER)/CELL);gz<=Math.floor((Math.max(z,bz)+SHOULDER)/CELL);gz++){
   const id=key(gx,gz);if(!grid.has(id))grid.set(id,[]);grid.get(id).push(entry);
  }
}
export function nearestSummitRoute(x,z){
 if(x< -145||x>145||z<topZ-30||z>baseZ+30)return null;
 const entries=grid.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));
 if(!entries)return null;
 let best=Infinity,hit=null,t0=0;
 for(const s of entries){
  const t=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)/s.l2,0,1);
  const d2=(x-s.x-t*s.dx)**2+(z-s.z-t*s.dz)**2;
  if(d2<best){best=d2;hit=s;t0=t;}
 }
 return hit?{x:hit.x+hit.dx*t0,z:hit.z+hit.dz*t0,h:hit.y+hit.dy*t0,
  s:hit.s+hit.ds*t0,distance:Math.sqrt(best),rope:hit.rope}:null;
}
export const onRoute=(x,z)=>z<baseZ+7&&z>topZ-6&&(nearestSummitRoute(x,z)?.distance??Infinity)<4;
export function trailBed(x,z,raw){
 const near=nearestSummitRoute(x,z);
 if(!near||near.distance>=SHOULDER)return raw;
 const t=1-ease((near.distance-4.5)/(SHOULDER-4.5));
 return lerp(raw,near.h,t);
}
export function mountainAir(x,y,z){
 const region=ease((1400-Math.hypot(x-50,z+1325))/650);
 return region*ease((y-55)/565);
}
export function whiteout(seconds,high,weather){
 const cycle=seconds%92;
 return Math.sqrt(high)*Math.max(ease((weather-.44)/.49),
 ease((cycle-15)/12)*ease((65-cycle)/21))*(.87+.13*Math.sin(seconds*1.68));
}