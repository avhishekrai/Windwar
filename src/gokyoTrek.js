import {trekPath,trekWaypoints,viewpointPath,viewpointSite,trekAltitude} from "./gokyoRoute.js";
export function createTrekGuide(trekPath,trekWaypoints,viewpointPath,viewpointSite,trekAltitude){
  const makeTrack=(path)=>{
    if(path.length<2)throw Error("Trek track requires two points");
    const length=[0];for(let i=1;i<path.length;i++)length.push(length[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const total=length.at(-1);
    function nearest(x,z){let best=null;
      for(let i=0;i<path.length-1;i++){
        const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1],d2=dx*dx+dz*dz;
        const t=d2?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/d2)):0;
        const xx=a[0]+t*dx,zz=a[1]+t*dz,d=Math.hypot(x-xx,z-zz);
        if(!best||d<best.d)best={i,t,d,point:[xx,zz],s:length[i]+t*(length[i+1]-length[i])};
      }return best;
    }
    function target(hit,limit,dir){
      // First regain the corridor; then follow one or two small trail segments rather than skipping bends.
      if(hit.d>7)return hit.point;
      const maxLook=10;
      let j=dir>0?hit.i+1:hit.i;
      if(dir>0){while(j<path.length-1&&length[j]<Math.min(limit,hit.s+3))j++;
      }else{while(j>0&&length[j]>Math.max(limit,hit.s-3))j--;}
      if(Math.abs(length[j]-hit.s)>maxLook||dir*(length[j]-limit)>0){
        const s=Math.max(0,Math.min(total,limit,hit.s+maxLook));
        const goal=dir>0?s:Math.max(0,limit,hit.s-maxLook);
        let k=length.findIndex(v=>v>=goal);if(k<=0)return path[0].slice(0,2);
        const t=(goal-length[k-1])/Math.max(1e-7,length[k]-length[k-1]);
        return [path[k-1][0]+(path[k][0]-path[k-1][0])*t,path[k-1][1]+(path[k][1]-path[k-1][1])*t];
      }
      return path[j].slice(0,2);
    }
    return {path,length,total,nearest,target};
  };
  const main=makeTrack(trekPath),view=makeTrack(viewpointPath);
  const stages=trekWaypoints.map(([name,x,z,altitude])=>({name,x,z,altitude,s:main.nearest(x,z).s}));
  const junction=view.path[0],branchS=main.nearest(junction[0],junction[1]).s;
  const end=stages.at(-1);
  const distance=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
  const round=n=>Math.max(0,Math.round(n));
  return function trekObjective(p,scenic=false,requiredIndex=null){
    const m=main.nearest(p.x,p.z),v=view.nearest(p.x,p.z);
    const altitude=Math.round(trekAltitude(p.x,p.z,p.y));
    const onBranch=(scenic&&distance(p,junction[0],junction[1])<8)||(v.s>5&&v.d<=15&&v.d+2<m.d);
    if(Number.isInteger(requiredIndex)&&requiredIndex>0&&requiredIndex<stages.length&&!scenic){
      const dest=stages[requiredIndex],dir=dest.s>=m.s?1:-1,d=distance(p,dest.x,dest.z),done=d<=11;
      const target=done?null:main.target(m,dest.s,dir);
      return {title:'The Trail to Base Camp',desc:'Reach '+dest.name+' along the marked trail.',detail:altitude.toLocaleString('en-US')+' m • '+round(Math.abs(dest.s-m.s)+m.d)+' m along trail',progress:Math.max(0,Math.min(.99,m.s/main.total)),target,distance:target?distance(p,target[0],target[1]):0,destination:dest.name,interaction:'',stage:requiredIndex,count:stages.length,complete:done,altitude};
    }
    const dest=scenic?{name:viewpointSite[0],x:viewpointSite[1],z:viewpointSite[2]}:end;
    const complete=distance(p,dest.x,dest.z)<=7;
    const nextIndex=stages.findIndex(s=>s.s>m.s+4);const stage=scenic&&onBranch?stages.length:nextIndex<0?stages.length-1:Math.max(1,nextIndex);
    let next,travelRemaining,progress,t;
    if(!scenic&&onBranch){next="Gorak Shep";travelRemaining=v.s+main.total-branchS+v.d;progress=branchS/main.total;t=view.target(v,0,-1);}
    else if(scenic&&onBranch){next=dest.name;travelRemaining=view.total-v.s+v.d;progress=(branchS+v.s)/(branchS+view.total);t=view.target(v,view.total,1);}
    else if(scenic){const reverse=m.s>branchS;const dir=reverse?-1:1;const nextStage=reverse?[...stages].reverse().find(s=>s.s<m.s-4&&s.s>=branchS-1):stages.find(s=>s.s>m.s+4&&s.s<=branchS+1);next=nextStage?.name??"Gorak Shep";travelRemaining=Math.abs(branchS-m.s)+view.total+m.d;progress=reverse?branchS/(branchS+view.total):m.s/(branchS+view.total);t=main.target(m,branchS,dir);}
    else {next=stages[stage]?.name??end.name;travelRemaining=main.total-m.s+m.d;progress=m.s/main.total;t=main.target(m,main.total,1);}
    const offTrail=onBranch?v.d>7:m.d>7;
    const title=scenic?"Kala Patthar Panoramic Trek":"Gokyo to Everest Base Camp";
    const detail=complete?`${altitude.toLocaleString("en-US")} m • Destination reached`:`${altitude.toLocaleString("en-US")} m • ${round(travelRemaining)} m along trail`;
    const target=complete?null:t;
    const desc=complete?`${dest.name} reached. Enjoy the Himalayan panorama or return along the trail.`:offTrail?`Return to the marked trail toward ${next}.`:`Follow the marked walking trail toward ${next}.`;
    return {title,desc,detail,progress:complete?1:Math.max(0,Math.min(.99,progress)),target,distance:target?distance(p,target[0],target[1]):0,destination:complete?dest.name:next,interaction:"",stage:complete?(scenic?stages.length:stages.length-1):stage,count:scenic?stages.length:stages.length-1,complete,altitude,offTrail};
  };
}
export const trekObjective=createTrekGuide(trekPath,trekWaypoints,viewpointPath,viewpointSite,trekAltitude);
