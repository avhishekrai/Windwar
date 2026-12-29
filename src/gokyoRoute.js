// A compressed, walkable Gokyo/Cho La expedition on the existing Himalayan survey.
// Heights are game metres, while named elevations identify the real-world stages;
// this intentionally is not a navigational hiking map.
export const gokyoSpawn = Object.freeze({ x: 1018, z: -155, heading: -Math.PI / 2 });
export const gokyoVillageCenter = Object.freeze([1040, -155]);
export const trekWaypoints = [
  ["Gokyo",1018,-155,4790],
  ["Thagnak",1065,-480,4700],
  ["Cho La",954,-1308,5420],
  ["Dzongla",860,-1260,4830],
  ["Lobuche",725,-1237,4940],
  ["Gorak Shep",550,-1230,5164],
  ["Everest Base Camp",395,-1210,5364],
];
// The route follows the dry eastern bank instead of crossing the lake, then
// winds up a pass and onto the glacial moraine beneath the imported Everest.
const anchors = [
  [1018,-155,12],[1050,-155,12],[1048,-200,13],[1033,-245,12],
  [1060,-285,18],[1050,-330,21],[1078,-371,26],[1060,-420,26],
  [1065,-480,31],[1090,-550,37],[1102,-620,38],[1118,-690,35],
  [1150,-740,36],[1132,-795,34],[1150,-840,37],[1130,-900,35],
  [1160,-970,36],[1180,-1040,38],[1155,-1080,36],[1180,-1130,39],
  [1165,-1185,42],[1130,-1235,48],[1080,-1280,62],[1020,-1300,80],
  [954,-1308,101],[900,-1280,94],[860,-1260,82],[816,-1240,73],
  [770,-1253,85],[725,-1237,78],[680,-1255,95],[640,-1235,86],
  [596,-1250,101],[550,-1230,95],[510,-1240,107],[470,-1220,98],
  [425,-1230,116],[395,-1210,114],
];
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
const fade = n=>{n=clamp(n,0,1);return n*n*(3-2*n)};
const lerp = (a,b,t)=>a+(b-a)*t;
const curve=(a,b,c,d,t)=>0.5*((2*b)+(-a+c)*t+
  (2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
export const trekPath=[];
const stationIndex=[];
for(let i=0;i<anchors.length-1;i++){
  const a=anchors[Math.max(0,i-1)], b=anchors[i], c=anchors[i+1],
    d=anchors[Math.min(i+2,anchors.length-1)];
  stationIndex.push(trekPath.length);
  const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/4.5);
  for(let j=0;j<n;j++){
    const t=j/n;
    // Keep town's initial street straight, and prevent overshoot in height.
    const first=i===0, px=first?lerp(b[0],c[0],t):curve(a[0],b[0],c[0],d[0],t),
      pz=first?lerp(b[1],c[1],t):curve(a[1],b[1],c[1],d[1],t),
      py=clamp(curve(a[2],b[2],c[2],d[2],t),Math.min(b[2],c[2]),Math.max(b[2],c[2]));
    trekPath.push([px,pz,py]);
  }
}
stationIndex.push(trekPath.length);trekPath.push(anchors.at(-1).slice());
const stationAltitude = new Map(trekWaypoints.map(w=>[
  stationIndex[anchors.findIndex(([x,z])=>x===w[1]&&z===w[2])],w[3]
]));
const elevations=[];
let prev=0;
for(const [next,alt] of stationAltitude){
  const start=stationAltitude.get(prev);
  for(let j=prev;j<=next;j++)
    elevations[j]=lerp(start,alt,(j-prev)/Math.max(1,next-prev));
  prev=next;
}
// Optional short panoramic ascent from Gorak Shep, not part of the EBC goal.
export const viewpointSite=["Kala Patthar",476,-1311,5644];
const viewpointAnchors=[
 [550,-1230,95],[550,-1252,103],[570,-1278,116],
 [600,-1305,133],[575,-1328,148],[525,-1328,173],
 [476,-1311,194],
];
export const viewpointPath=[];
for(let i=0;i<viewpointAnchors.length-1;i++){
 const a=viewpointAnchors[Math.max(0,i-1)], b=viewpointAnchors[i],
   c=viewpointAnchors[i+1], d=viewpointAnchors[Math.min(i+2,viewpointAnchors.length-1)];
 const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/3.5);
 for(let j=0;j<n;j++){
   const t=j/n;
   // Straight traverses with eased turns; vertical grade follows the traverse.
   viewpointPath.push([curve(a[0],b[0],c[0],d[0],t),curve(a[1],b[1],c[1],d[1],t),curve(a[2],b[2],c[2],d[2],t)]);
 }
}
viewpointPath.push(viewpointAnchors.at(-1).slice());
const viewpointElevations=viewpointPath.map((_,i)=>lerp(5164,viewpointSite[3],i/(viewpointPath.length-1)));
// A walkable connector from Base Camp across the compressed lower moraine to the fixed-rope staging point.
export const summitApproachSite=["Summit climbing station",0,-799,5364];
const approachAnchors=[[395,-1210,114],[416,-1210,112],[438,-1180,94],[430,-1140,77],[416,-1100,58],[407,-1050,44],[417,-1000,38],[403,-950,36],[404,-900,28],[385,-855,25],[380,-825,42],[360,-795,62],[330,-775,82],[294,-774,100],[256,-776,99],[215,-785,79],[176,-790,60],[137,-787,42],[100,-785,29],[65,-785,35],[32,-791,45],[0,-799,53]];
export const summitApproachPath=[];
for(let i=0;i<approachAnchors.length-1;i++){
 const a=approachAnchors[i],b=approachAnchors[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3.5);
 for(let j=0;j<n;j++){const t=j/n;summitApproachPath.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]);}
}
summitApproachPath.push(approachAnchors.at(-1).slice());
const approachElevations=summitApproachPath.map(()=>5364);
// Segment spatial hash: thousands of terrain and material queries per tile;
// far-away areas must not scan or allocate for every path segment.
const CELL=32, MAX_GRADE=26, grid=new Map;
const key=(i,j)=>i*8192+j;
for(const [path,altitudes] of [[trekPath,elevations],[viewpointPath,viewpointElevations],[summitApproachPath,approachElevations]])for(let i=0;i<path.length-1;i++){
  const [ax,az,ay]=path[i], [bx,bz,by]=path[i+1];
  const dx=bx-ax,dz=bz-az,length2=dx*dx+dz*dz;
  const segment={ax,az,ay,dx,dz,dy:by-ay,length2,index:i,altitudes,approach:path===summitApproachPath};
  for(let cx=Math.floor((Math.min(ax,bx)-MAX_GRADE)/CELL);cx<=Math.floor((Math.max(ax,bx)+MAX_GRADE)/CELL);cx++)
    for(let cz=Math.floor((Math.min(az,bz)-MAX_GRADE)/CELL);cz<=Math.floor((Math.max(az,bz)+MAX_GRADE)/CELL);cz++){
      const id=key(cx,cz);
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(segment);
    }
}
function nearby(x,z){
  return x>=-30&&x<=1220&&z>=-1370&&z<=-115
    ?grid.get(key(Math.floor(x/CELL),Math.floor(z/CELL))):undefined;
}
function nearest(x,z){
  const candidates=nearby(x,z);
  if(!candidates)return null;
  let best=Infinity,item=null,tBest=0;
  for(const s of candidates){
    const t=clamp(((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.length2,0,1),
      dx=x-(s.ax+t*s.dx),dz=z-(s.az+t*s.dz),q=dx*dx+dz*dz;
    if(q<best){best=q;item=s;tBest=t}
  }
  return {distance:Math.sqrt(best),segment:item,t:tBest};
}
export function trekTrailDistance(x,z){
  return nearest(x,z)?.distance??Infinity;
}
export function inTrekRegion(x,z){
  // Include the old optional Everest fixed-rope ascent too, and keep Kirat
  // settlements, lower-valley farming and gathering unchanged.
  return (x>=320&&x<=1350&&z<=-85&&z>=-1500)||
    (x>=-180&&x<320&&z<=-755&&z>=-1510);
}
export function trekAltitude(x,z,y=0){
  if(!inTrekRegion(x,z))return null;
  const near=nearest(x,z);
  // Smooth the displayed game altitude when leaving the footpath. Named
  // stage elevations are preserved, but the terrain is intentionally compressed.
  let weighted=0,weight=0;
  for(const [,sx,sz,alt] of [...trekWaypoints,viewpointSite]){
    const d2=(x-sx)**2+(z-sz)**2;
    const w=1/(d2+10000)**2;
    weighted+=w*alt;weight+=w;
  }
  const regional=weighted/weight+(y-90)*.8;
  if(near){
    const {segment:s,t,distance}=near,yPath=s.ay+s.dy*t;
    const route=lerp(s.altitudes[s.index],s.altitudes[s.index+1],t)+(y-yPath)*2;
    return Math.round(lerp(regional,route,1-fade((distance-4)/22)));
  }
  return Math.round(regional);
}
export function trekTerrain(x,z,base,detail=0){
  if(x< -30||x>1220||z< -1420||z> -90)return base;
  // Open the final moraine shelf and scenic terrace so nearby steep survey
  // cells do not obscure the mountain panorama. Blend into the imported relief.
  for(const [cx,cz,cy] of [[395,-1210,114],[476,-1311,194]]){
    const d=Math.hypot(x-cx,z-cz);
    if(d<95){const capped=Math.min(base,cy+Math.max(0,d-13)*.72);base=lerp(base,capped,1-fade((d-32)/63));}
  }
  const near=nearest(x,z);
  if(near&&near.distance<MAX_GRADE){
    const {distance,segment:s,t}=near;
    // A broad stable shoulder and a narrow worn walking strip; the shelf
    // fades into the survey instead of carving a vertical artificial wall.
    const width=4.5, shoulder=MAX_GRADE;
    const trail= s.ay+s.dy*t + Math.min(0.6,Math.abs(distance)*0.025)
      + detail*0.045*fade((distance-1.8)/2.7);
    // Preserve the established ascent profile where the walking trail meets the climbing line.
    const ropeClear=x<4&&x>-4&&z< -800?fade((Math.abs(x)-1.5)/2.5)*fade((z+815)/15):1;
    const oldRidge=s.approach&&z> -834&&z< -722?fade((Math.abs(x-275)-8)/12):1;
    base=lerp(base,trail,(1-fade((distance-width)/(shoulder-width)))*ropeClear*oldRidge);
  }
  // Compact village bench on dry east bank, no extension across the lake.
  if(x>=990&&x<=1100&&z>=-210&&z<=-100){
    const edge=fade((x-990)/18)*fade((1100-x)/20)*
      fade((z+210)/20)*fade((-100-z)/20);
    base=lerp(base,12,edge);
  }
  return base;
}