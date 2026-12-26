// Individual needs plus a shared family plan. No per-frame route queries here.
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x), clamp=x=>Math.min(1,Math.max(0,x));
const profile=[
 {rate:.004,breeding:46,gestation:40,litter:1,nocturnal:false},
 {rate:.004,breeding:46,gestation:40,litter:1,nocturnal:false},
 {rate:.005,breeding:33,gestation:30,litter:2,nocturnal:true},
 {rate:.008,breeding:24,gestation:21,litter:2,nocturnal:true},
 {rate:.0045,breeding:40,gestation:34,litter:2,nocturnal:true},
 {rate:.0041,breeding:45,gestation:39,litter:2,nocturnal:true},
 {rate:.0035,breeding:66,gestation:54,litter:1,nocturnal:false},
];
const isPredator=a=>a.kind===2||a.kind>=5;
const adults=g=>g.filter(a=>a.hp&&!a.young), young=g=>g.filter(a=>a.hp&&a.young);
export function initializeNeeds(a,sex,rand=a.random){
 a.sex=sex;a.hunger=.16+rand()*(isPredator(a)?.62:.44);a.energy=.65+rand()*.35;
 a.ageLife=0;a.voiceIn=3+rand()*12;return a;
}
export function createFamily(group,den,seed=0){
 const a=group[0];if(!a)return null;const p=profile[a.kind],r=a.random;
 return group.family={den:{x:den.x,z:den.z},cooldown:p.breeding*(.45+r()*.5),court:null,pregnancy:null,meal:null,foodStock:0,seed};
}
export function needsTick(a,dt,day){
 if(!a.hp||!dt)return;const p=profile[a.kind];a.ageLife=(a.ageLife||0)+dt;
 let rate=p.rate*(a.young?1.7:1);
 if(["carry","chase","flee"].includes(a.action))rate*=1.6;
 a.hunger=clamp((a.hunger??.4)+rate*dt);
 a.energy=clamp((a.energy??.9)+(a.action==="den"||a.action==="rest"? .035 : a.speed>3?-.027:-.0035)*dt);
 if(["graze","forage"].includes(a.action)&&a.speed<.25&&a.kind!==5)
  a.hunger=clamp(a.hunger-dt*(a.kind===2?.028:a.kind===6?.033:.044));
 if(a.young){
  a.ageYoung=(a.ageYoung||0)+dt;const growth=Math.min(1,a.ageYoung/160);
  a.scale=a.adultScale*(.48+.52*growth);
  if(growth>=1){a.young=false;a.energy=.88;}
 }
}
export function wantsHunt(a,group){
 if(!group.family)return true;
 if(a.young)return false;const f=group.family;
 if(f.meal||f.foodStock>.4)return false;
 const kids=young(group);
 if(a.kind===6)return (a.hunger??0)>.91;
 if(a.kind===2)return (a.hunger??0)>.58||kids.some(b=>b.hunger>.62);
 if(a.kind===5)return (a.hunger??0)>.6||kids.some(b=>b.hunger>.54);
 return false;
}
export function acceptablePrey(hunter,target,packSize){
 if(!target.hp||!target.rig?.visible||target===hunter)return false;
 if(hunter.kind===2)return target.kind===3;
 if(hunter.kind===5){if(target.kind===0||target.kind===1||target.kind===3)return true;return target.kind===4&&(target.young||packSize>=3);}
 return hunter.kind===6&&target.kind===3;
}
export function familyMeal(group,hunter,prey){
 const f=group.family;if(!f)return false;
 prey.harvested=true;prey.consumed=35;
 f.meal={x:prey.x,z:prey.z,prey,carrier:hunter,serveAfter:0,phase:"eat"};
 return true;
}
export function childPosition(group,i){
 const d=group.family.den,t=i*2.399+group.family.seed*.27;
 return {x:d.x+Math.cos(t)*(1.3+.45*i),z:d.z+Math.sin(t)*(1.3+.45*i)};
}
export function juvenile(a,group,day){
 const f=group.family,mother=group.find(b=>b.hp&&b===a.mother)||group.find(b=>b.hp&&!b.young&&b.sex==="f")||adults(group)[0];
 let home;
 if(a.kind<2||a.kind===4)home=mother||f.den;
 else if(a.ageYoung>70&&mother&&distance(mother,f.den)<5)home=mother;
 else home=childPosition(group,a.sibling||0);
 if(f.foodStock>.005&&distance(a,f.den)<4&&a.hunger>.12){
  if(distance(a,f.den)>.7)return {goal:angle(a,f.den),speed:.75,action:"follow"};
  return {goal:a.yaw,speed:0,action:"feed"};
 }
 if(distance(a,home)>(a.kind<2||a.kind===4?2:1.5))
  return {goal:angle(a,home),speed:a.kind===3?.95:1.15,action:"follow"};
 const rest=a.energy<.4||day<.25&&a.kind<2;
 return {goal:a.turn||a.yaw,speed:rest?0:(Math.sin(a.ageYoung*.9+(a.sibling||0)*1.6)>.3?.55:0),action:rest?"den":"young"};
}
export function familyAction(a,group,day,dt){
 const f=group.family;if(!f)return null;
 if(a.young)return juvenile(a,group,day);
 const m=f.meal;
 if(m&&isPredator(a)){
  if(m.phase==="carry"&&a===m.carrier){
   if(distance(a,f.den)>.85)return {goal:angle(a,f.den),speed:1.5,action:"carry"};
   f.foodStock=clamp(f.foodStock+.95);f.meal=null;
   return {goal:a.yaw,speed:0,action:"feed"};
  }
  if(m.phase==="eat"){
   if(distance(a,m)>1.4)return {goal:angle(a,m),speed:1.7,action:"feed-approach"};
   a.hunger=clamp(a.hunger-dt*.14);a.energy=clamp(a.energy+dt*.015);
   return {goal:angle(a,m),speed:0,action:"feed"};
  }
 }
 if(f.foodStock>.005&&distance(a,f.den)<5&&a.hunger>.2){
  if(distance(a,f.den)>1.3)return {goal:angle(a,f.den),speed:1.25,action:"follow"};
  return {goal:a.yaw,speed:0,action:"feed"};
 }
 if(f.court&&f.court.pair.includes(a)){
  const partner=f.court.pair.find(b=>b!==a);
  if(distance(a,f.den)>3.2)return {goal:angle(a,f.den),speed:.95,action:"court"};
  if(distance(a,partner)>Math.max(1.4,(a.scale+partner.scale)*.77))return {goal:angle(a,partner),speed:.55,action:"court"};
  return {goal:angle(a,partner),speed:0,action:"court"};
 }
 if(f.pregnancy?.mother===a&&f.pregnancy.time<8&&distance(a,f.den)>3)
  return {goal:angle(a,f.den),speed:.9,action:"nest"};
 const p=profile[a.kind],inactive=p.nocturnal?day>.78:day<.28;
 if(a.energy<.27||(inactive&&a.energy<.78&&a.hunger<.47)){
  if(distance(a,f.den)>2.8)return {goal:angle(a,f.den),speed:.9,action:"return"};
  return {goal:a.yaw,speed:0,action:"den"};
 }
 if(a.kind<2||a.kind===3||a.kind===4||a.kind===6||a.kind===2&&!wantsHunt(a,group)){
  if(a.hunger>.44&&a.mode!=="walk")return {goal:a.yaw,speed:0,action:a.kind===2||a.kind===6?"forage":"graze"};
 }
 if(a.kind===5&&!wantsHunt(a,group)&&a.hunger<.42){
  if(distance(a,f.den)>3.3)return {goal:angle(a,f.den),speed:1.2,action:"return"};
  return {goal:a.yaw,speed:0,action:"den"};
 }
 return null;
}
// Update one family, with births supplied by the caller. The family is limited
// to six living animals, including at most three young.
export function tickFamily(group,dt,day,spawn){
 const f=group.family;if(!f||!dt||!group.length)return;
 for(const a of group){needsTick(a,dt,day);if(a.young&&a.kind<2||a.young&&[3,4].includes(a.kind)){const mom=group.find(b=>b===a.mother&&b.hp);if(mom&&distance(a,mom)<3.5){a.hunger=clamp(a.hunger-dt*.025);mom.hunger=clamp(mom.hunger+dt*.002);}}}
 const living=group.filter(a=>a.hp),p=profile[group[0].kind];if(!living.length)return;
 const m=f.meal;
 if(m){
  if(m.phase==="eat"){
   m.serveAfter+=dt;
   if(m.serveAfter>5&&group.some(a=>a.hp&&!a.young&&distance(a,m)<2)){
    if(young(group).some(a=>distance(a,f.den)<12)||adults(group).some(a=>a.hunger>.55&&distance(a,m)>5&&distance(a,f.den)<12)){
     const carriers=adults(group).filter(a=>distance(a,m)<5);
     m.carrier=carriers.includes(m.carrier)?m.carrier:carriers[0];
     if(m.carrier){m.carrier.hunger=.12;m.phase="carry";}else f.meal=null;
    }else f.meal=null;
    for(const a of adults(group))if(distance(a,m)<5)a.hunger=Math.min(a.hunger,.22);
   }else if(m.serveAfter>20)f.meal=null;
  }else{
   m.serveAfter+=dt;if(!m.carrier?.hp||m.serveAfter>40)f.meal=null;
  }
 }
 if(f.foodStock>.005){
  for(const a of living)if(distance(a,f.den)<3&&a.hunger>.1&&a.action==="feed"){
   const take=Math.min(f.foodStock,dt*.075,a.hunger-.08);a.hunger-=take;f.foodStock-=take;
  }
 }
 if(f.pregnancy){
  f.pregnancy.time-=dt;
  if(!f.pregnancy.mother.hp||f.pregnancy.time< -30){f.pregnancy=null;f.cooldown=16;}
  else if(f.pregnancy.time<=0&&distance(f.pregnancy.mother,f.den)<4){
   const mother=f.pregnancy.mother,slots=Math.max(0,Math.min(p.litter,6-living.length,3-young(group).length));
   for(let i=0;i<slots;i++)spawn(mother,i);
   f.pregnancy=null;f.cooldown=p.breeding*1.3;
  }
  return;
 }
 if(f.court){
  const [a,b]=f.court.pair;f.court.wait=(f.court.wait||0)+dt;
  if(f.court.wait>45||!a.hp||!b.hp||a.hunger>.83||b.hunger>.83||a.alarm||b.alarm){f.court=null;f.cooldown=12;return;}
  if(distance(a,b)<Math.max(1.75,(a.scale+b.scale)*.84)&&distance(a,f.den)<4&&distance(b,f.den)<4)f.court.time+=dt;
  if(f.court.time>=2.6){f.pregnancy={mother:a.sex==="f"?a:b,time:p.gestation};f.court=null;}
  return;
 }
 f.cooldown=Math.max(0,f.cooldown-dt);
 if(f.cooldown>0||living.length>=6||young(group).length>=3||f.meal)return;
 const eligible=adults(group).filter(a=>a.hunger<.72&&a.energy>.37&&!a.alarm&&!a.panic);
 const female=eligible.find(a=>a.sex==="f"),male=eligible.find(a=>a.sex==="m");
 if(female&&male)f.court={pair:[female,male],time:0};else f.cooldown=8;
}
