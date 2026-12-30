import {waterLevel} from "./land.js";
import {standingFloor} from "./standingFloor.js";

// Mission bearings are directions, not a claim that a straight line is walkable.
// Incremental A* operates on the actual collision/terrain surface. No navigation
// mesh rebuild, worker, or unbounded per-frame search is needed.
const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const lineDistance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/Math.max(.001,dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
class Heap {
  rows=[];
  push(row){let i=this.rows.length;this.rows.push(row);while(i>0){let p=(i-1)>>1;if(this.rows[p].f<=row.f)break;this.rows[i]=this.rows[p];i=p;}this.rows[i]=row;}
  pop(){const a=this.rows,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].f<a[c].f)c++;if(a[c].f>=last.f)break;a[i]=a[c];i=c;}a[i]=last;}return first;}
}
export function routeGround(world,x,z){
  const sample=world.sample(x,z),deck=world.bridgeDeck?.(x,z,Infinity);
  const h=deck??standingFloor(world,x,z,sample.h,sample.h);
  if(!Number.isFinite(h)||h<waterLevel(x,z)-.28||(!Number.isFinite(deck)&&sample.slope>1.26))return null;
  if(world.blocked?.(x,h+.28,z,.36,1.47)||world.bridgeRail?.(x,h+.28,z,.36))return null;
  return h;
}
export function routeSegment(world,a,b){
  const d=distance(a,b),n=Math.max(1,Math.ceil(d/.65));let prev=null;
  for(let i=1;i<=n;i++){const t=i/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,h=routeGround(world,x,z);
    if(h===null||(prev!==null&&Math.abs(h-prev)>Math.max(.52,d/n*1.15)))return false;prev=h;
  }return true;
}
function search(world,start,goal,radius){
 const step=1,baseX=Math.floor(Math.min(start[0],goal[0])-26),baseZ=Math.floor(Math.min(start[1],goal[1])-26),
 maxX=Math.ceil(Math.max(start[0],goal[0])+26)-baseX,maxZ=Math.ceil(Math.max(start[1],goal[1])+26)-baseZ;
 const heap=new Heap(),cells=new Map(),nodes=new Map(),closed=new Set();
 const point=(i,j)=>[baseX+i*step,baseZ+j*step],key=(i,j)=>i*(maxZ+1)+j;
 const cell=(i,j)=>{if(i<0||j<0||i>maxX||j>maxZ)return null;const k=key(i,j);if(cells.has(k))return cells.get(k);
   const p=point(i,j),h=routeGround(world,p[0],p[1]),v=h===null?null:{p,h,key:k,i,j};cells.set(k,v);return v;};
 const heuristic=p=>Math.max(0,distance(p,goal)-radius);
 const si=Math.round(start[0]-baseX),sj=Math.round(start[1]-baseZ);
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  const c=cell(si+di,sj+dj);if(!c||!routeSegment(world,start,c.p))continue;
  const g=distance(start,c.p),n={...c,g,f:g+heuristic(c.p),parent:null};nodes.set(n.key,n);heap.push(n);
 }
 let done=false,path=null,visits=0;
 function finish(n){
   const raw=[];for(let q=n;q;q=q.parent)raw.push(q.p);raw.reverse();
   // Keep the original safe grid edges. Runtime look-ahead may skip points only
   // after rechecking line-of-sight, rather than compressing a path across a corner.
   const reduced=[start,...raw.filter(p=>distance(p,start)>.25)];
   if(distance(reduced.at(-1),goal)>.4&&routeSegment(world,reduced.at(-1),goal))reduced.push(goal);
   path=reduced;done=true;
 }
 return {advance(budget=2.2,maxVisits=150){
    const until=performance.now()+budget;let n=0;
    while(heap.rows.length&&visits<9500&&n<maxVisits&&(n===0||performance.now()<until)){
     const top=heap.pop();if(closed.has(top.key)||nodes.get(top.key)!==top)continue;
     closed.add(top.key);visits++;n++;
     if(distance(top.p,goal)<=radius){finish(top);break;}
     for(const [dx,dz] of directions){
      const c=cell(top.i+dx,top.j+dz);if(!c||closed.has(c.key))continue;
      const cost=Math.hypot(dx,dz),rise=Math.abs(top.h-c.h);
      if(rise>cost*1.12)continue;
      if(dx&&dz&&(!cell(top.i+dx,top.j)||!cell(top.i,top.j+dz)))continue;
      const g=top.g+cost+rise*.24;if(g>=(nodes.get(c.key)?.g??Infinity))continue;
      const next={...c,g,f:g+heuristic(c.p),parent:top};nodes.set(c.key,next);heap.push(next);
     }
    }
    if(!done&&(!heap.rows.length||visits>=9500))done=true;
    return {done,path,visits};
 }};
}
// Route only local terrestrial objectives: the existing boat/water and alpine
// routes remain authoritative. The same actual goal drives interaction and map.
export function createMissionNavigator(world){
 let job=null,goal=null,id="",path=null,origin=null,lastCheck=null,index=0,failedAt=null;
 const clear=()=>{job=null;goal=null;id="";path=null;index=0;origin=null;lastCheck=null;failedAt=null;};
 const direct=(p,target)=>({status:"direct",target,path:valid(target)?[p,target]:[]});
 return {clear,update(player,objective,{step="",swim=false,aboard=false,budget=2.2,maxVisits=150}={}){
   const target=objective?.target,p=[player.x,player.z];
   if(!valid(target)||!valid(p)||objective.interaction||swim||aboard||["row","cave","listen"].includes(step)||distance(p,target)>205){clear();return direct(p,target);}
   const radius=["build","fire","dry","camp"].includes(step)?1.3:step==="bag"||step==="repair"?3:step==="meal"?1.8:2.2;
   const changed=!goal||distance(goal,target)>1.75||id!==step+"|"+objective.destination;
   const displaced=origin&&distance(origin,p)>3.5;
   const routeMiss=path&&index<path.length&&lastCheck&&lineDistance(p,lastCheck,path[index])>3.5;
   if(changed||(!path&&displaced)||routeMiss){clear();goal=target.slice();id=step+"|"+objective.destination;origin=p.slice();
      // Direct nearby lines are checked only on a new plan, not every frame.
      if(routeSegment(world,p,target)){path=[p,target];index=1;}
      else job=search(world,p,target,radius);
   }
   if(job){const r=job.advance(budget,maxVisits);if(r.done){job=null;path=r.path;index=path?1:0;if(!path)failedAt=p.slice();}}
   if(!path)return {status:failedAt?"blocked":"pending",target,path:[]};
   while(index<path.length-1&&distance(p,path[index])<1.45)index++;
   // A look-ahead of up to 18m avoids chasing grid points, with real collision
   // checks and no extra expensive scan until the player moved.
   if(!lastCheck||distance(lastCheck,p)>1.5){
     lastCheck=p.slice();
     for(let j=Math.min(path.length-1,index+10);j>index;j--)if(distance(p,path[j])<=18&&routeSegment(world,p,path[j])){index=j;break;}
     if(index<path.length&&distance(p,path[index])>1.7&&!routeSegment(world,p,path[index])){
        path=null;index=0;origin=p.slice();job=search(world,p,goal,radius);
        return {status:"pending",target,path:[]};
     }
   }
   const next=path[index]??goal;
   // A final approach inside the interaction radius is intentionally not
   // projected through the obstacle itself.
   const atApproach=index===path.length-1&&distance(p,next)<1.4;
   return {status:atApproach?"approach":distance(next,target)<.75?"direct":"route",target:atApproach?target:next,path:[p,...path.slice(index)]};
 }};
}