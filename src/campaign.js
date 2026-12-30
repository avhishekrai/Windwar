// Expanded Alder Expedition. The old seven chapter save is migrated by ID.
export const missions=[
 {id:"wood",title:"A Cold Beginning",desc:"Fit an axe at a marked timber tree with G, then chop it to collect wood.",goal:"gather",target:4,story:"The range is vast. Make your first foothold."},
 {id:"stone",title:"Gather a Foundation",desc:"Craft a pickaxe with G at a rock outcrop, then mine stone.",goal:"stone",target:6},
 {id:"shelter",title:"Shelter Before Dark",desc:"Find clear, level ground. Press B to preview, then B to build your shelter (10 wood).",goal:"shelter",scene:"shelter"},
 {id:"fire",title:"Warmth in the Wild",desc:"Return to your shelter. Press T to construct a campfire using 3 wood and 3 stone.",goal:"fire"},
 {id:"hunt",title:"The First Hunt",desc:"Harvest raw meat from a wild animal. Approach the animal and press G.",goal:"hunt"},
 {id:"cook",title:"The First Meal",desc:"Stand by your burning campfire and press K to cook raw meat.",goal:"cook"},
 {id:"eat",title:"Strength for the Journey",desc:"Press N to eat a cooked meal and recover health.",goal:"eat"},
 {id:"home",title:"A Stronger Foundation",desc:"Return within 10 m of the shelter and press B to build a cabin (12 wood + 6 stone).",goal:"home"},
 {id:"gate",title:"The Watch Gate",desc:"Follow the trail to the ancient stone gateway.",goal:"place",point:[18,-36],radius:10,scene:"gate"},
 {id:"row",title:"Across Stillwater",desc:"Board the rowboat and row 30 m across Alder Lake.",goal:"row",target:30,scene:"row"},
 {id:"falls",title:"Whiteveil's Secret",desc:"Reach Whiteveil Falls. Follow the waterfall's sound through the valley.",goal:"place",point:[-155,-299],radius:44,scene:"falls"},
 {id:"lodge",title:"A Place to Call Home",desc:"Return to your cabin and press B to upgrade it to a lodge (20 wood + 12 stone).",goal:"lodge",scene:"finale"}
];
const oldIds=["wood","shelter","hunt","gate","row","falls","home"];
const key="windward.expedition.2",oldKey="windward.expedition.1";
const count=(n,max)=>Math.max(0,Math.min(max,Number(n)||0));
function clean(raw,legacy){return {completed:Array.isArray(raw?.completed)?raw.completed.filter(id=>missions.some(m=>m.id===id)):legacy?oldIds.slice(0,count(raw?.stage,7)):[],gathered:count(raw?.gathered,4),stone:count(raw?.stone,6),rowed:count(raw?.rowed,30),introSeen:!!raw?.introSeen};}
export function expedition(storage){
 let data;
 try{const saved=storage?.getItem(key);data=clean(JSON.parse(saved||storage?.getItem(oldKey)||"null"),!saved);}catch{data=clean(null,false);}
 let lastBoat=null,dirty=false,since=0;
 const stage=()=>{const n=missions.findIndex(m=>!data.completed.includes(m.id));return n<0?missions.length:n;};
 const save=()=>{try{storage?.setItem(key,JSON.stringify(data));}catch{}dirty=false;since=0;};
 function gather(n,type="wood"){const field=type==="stone"?"stone":"gathered";data[field]=count(data[field]+Math.max(0,n),type==="stone"?6:4);save();}
 function markIntro(){if(!data.introSeen){data.introSeen=true;save();}}
 const close=(p,camp)=>camp.site&&Math.hypot(p.x-camp.site.x,p.z-camp.site.z)<=10;
 function update(dt,p,boat,camp){
  const index=stage(),m=missions[index];if(!m)return null;
  since+=dt;let done=false;
  if(m.goal==="row"){
   if(boat.aboard){const pos=boat.root.position;if(lastBoat&&dt>0){const d=Math.hypot(pos.x-lastBoat[0],pos.z-lastBoat[1]);if(d<=dt*4.5+.025){data.rowed=Math.min(30,data.rowed+d);dirty||=d>0;}}lastBoat=[pos.x,pos.z];}else lastBoat=null;
   done=data.rowed>=30;
  }else{
   lastBoat=null;
   if(m.goal==="gather")done=data.gathered>=4;
   else if(m.goal==="stone")done=Math.max(data.stone,camp.stone||0)>=6;
   else if(m.goal==="shelter")done=camp.level>=1;
   else if(m.goal==="fire")done=!!camp.fire;
   else if(m.goal==="hunt")done=(camp.hunted||camp.meat||camp.cooked||0)>0;
   else if(m.goal==="cook")done=(camp.mealsCooked||camp.cooked||0)>0;
   else if(m.goal==="eat")done=(camp.mealsEaten||0)>0;
   else if(m.goal==="place")done=Math.hypot(p.x-m.point[0],p.z-m.point[1])<=m.radius;
   else if(m.goal==="home")done=camp.level>=2&&close(p,camp);
   else if(m.goal==="lodge")done=camp.level>=3&&close(p,camp);
  }
  if(done){data.completed.push(m.id);lastBoat=null;save();return {completed:index,mission:m};}
  if(dirty&&since>1.6)save();return null;
 }
 function objective(p,boat,camp){
  const m=missions[stage()];if(!m)return {title:"Expedition Complete",desc:"Explore freely. Your lodge is ready.",progress:1,detail:missions.length+" / "+missions.length+" chapters complete"};
  let target=null,progress=0,detail="";
  const homeTarget=()=>{if(camp.site)target=[camp.site.x,camp.site.z];};
  const hearthTarget=()=>{if(camp.fire)target=[camp.fire.x,camp.fire.z];else homeTarget();};
  switch(m.goal){
   case "gather":progress=data.gathered/4;detail=data.gathered+" / 4 wood collected";break;
   case "stone":progress=Math.min(1,Math.max(data.stone,camp.stone||0)/6);detail=Math.floor(progress*6)+" / 6 stone collected";break;
   case "shelter":detail="10 wood required";break;
   case "fire":homeTarget();detail="3 wood + 3 stone required";break;
   case "hunt":detail="Harvest one animal";break;
   case "cook":hearthTarget();detail="1 raw meat + a lit fire";break;
   case "eat":detail="Eat one cooked meal";break;
   case "place":target=m.point;detail="Reach the landmark";break;
   case "row":progress=data.rowed/30;detail=Math.floor(data.rowed)+" / 30 m rowed";if(!boat.aboard)target=[boat.root.position.x,boat.root.position.z];break;
   case "home":homeTarget();detail=camp.level>=2?"Return to your cabin":"12 wood + 6 stone";break;
   case "lodge":homeTarget();detail=camp.level>=3?"Return to your lodge":"20 wood + 12 stone";break;
  }
  return {...m,progress,detail,target,distance:target?Math.hypot(p.x-target[0],p.z-target[1]):0};
 }
 return {get state(){return {...data,completed:[...data.completed],stage:stage()};},gather,markIntro,update,objective,save};
}
