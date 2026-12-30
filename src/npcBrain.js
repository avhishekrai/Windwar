// Lightweight local utility AI: no network, prompts or external model calls.
// Values are individual, bounded and updated from actual activities.
export const npcSaveKey="windward.npcs.1";
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const roles={
 Aama:["Community cook",.94,.88,.78,.48],
 Maya:["Trail guide",.83,.78,.63,.94],
 Sumi:["Kitchen keeper",.90,.70,.81,.57],
 Nima:["Millet farmer",.92,.51,.66,.55],
 Mira:["Maize farmer",.85,.83,.73,.62],
 Arun:["Path repairer",.93,.58,.52,.77],
 "Lakeside elder":["Story keeper",.57,.91,.87,.61],
 Tara:["Poultry and goat keeper",.94,.82,.74,.46],
 Bir:["Cattle keeper and builder",.96,.51,.57,.64],
 "Harka Baje":["Elder and trail keeper",.66,.83,.79,.88],
 Dhanraj:["Contractor turned helper",.90,.39,.61,.54],
 Pema:["Family caretaker",.86,.92,.87,.43],
 Dipa:["Shrine caretaker",.75,.73,.89,.47],
 Kaji:["Shrine caretaker",.78,.59,.84,.51],
 Dancer:["Festival participant",.59,.91,.62,.79],
 Lakpa:["Wood and household helper",.89,.70,.80,.55],
 Sanu:["Millet grower and caregiver",.90,.88,.88,.65],
 Nawang:["Water steward",.87,.73,.83,.62],
 Rupa:["Family caregiver",.82,.91,.95,.69],
 Piku:["Young explorer",.35,.91,.94,.95],
 "Nima Junior":["Young basket counter",.72,.76,.95,.86],
 "Tara Junior":["Young storyteller",.52,.94,.93,.91],
 Sonam:["Young learner",.65,.81,.92,.93],
};
const seed=(s)=>{let n=2166136261;for(const ch of s)n=Math.imul(n^ch.charCodeAt(0),16777619);return (n>>>0)/4294967296;};
const youngAges={Piku:6,"Nima Junior":8,"Tara Junior":7,Sonam:9};
export const goalLabel={play:"Playing with family",help:"Helping with a little task",family:"Watching over family",familyRest:"Resting with family",work:"Working",meal:"Preparing a meal",rest:"Taking a break",social:"Visiting a neighbour",shelter:"Sheltering from rain",sleep:"Resting for the night",watch:"Observing the surroundings",flee:"Moving away from danger",care:"Tending livestock",worship:"Visiting the Than",quest:"Ready to help Kiran",festival:"Celebrating Udhauli",story:"Following the story",mystery:"Watching the forest"};
export function createBrain(name,index,saved){
 const id=name+":"+index,r=seed(id),v=roles[name]??["Forest figure",.65,.32,.97,.86];
 const profile={role:v[0],diligence:clamp(v[1]+(r-.5)*.07),sociability:clamp(v[2]+(r-.5)*.08),caution:clamp(v[3]+(r-.5)*.07),curiosity:clamp(v[4]+(r-.5)*.09),pace:.84+.24*r,offset:(r-.5)*.32};
 if(youngAges[name]){profile.child=true;profile.age=youngAges[name];}
 const mem=saved?.[id];
 const b={id,name,profile,hunger:.20+.18*r,fatigue:.13+.16*seed(id+"f"),social:.14+.22*seed(id+"s"),fear:0,trust:.42+.16*r,visits:0,contacts:{},lastTask:"",completed:0,goal:"work",reason:"Daily responsibilities",think:0,workTime:0,workSlot:0,elapsed:0,danger:null,seenPlayer:0,blockedTime:0,mealTime:0,partner:null};
 if(mem){for(const k of ["hunger","fatigue","social","trust","visits","completed","workSlot"])if(Number.isFinite(mem[k]))b[k]=mem[k];b.lastTask=mem.lastTask||"";b.contacts={...mem.contacts};}
 return b;
}
export function validNpcSave(value){
 if(!value||value.version!==1||!value.people||typeof value.people!=="object"||Array.isArray(value.people)||Object.keys(value.people).length>64)return false;
 return Object.entries(value.people).every(([id,b])=>id.length<=90&&b&&typeof b==="object"&&
  ["hunger","fatigue","social","trust"].every(k=>Number.isFinite(b[k])&&b[k]>=0&&b[k]<=1)&&
  ["visits","completed","workSlot"].every(k=>Number.isSafeInteger(b[k])&&b[k]>=0&&b[k]<=1000000)&&
  typeof b.lastTask==="string"&&b.lastTask.length<=60&&b.contacts&&typeof b.contacts==="object"&&!Array.isArray(b.contacts)&&Object.keys(b.contacts).length<=64&&
  Object.entries(b.contacts).every(([k,v])=>k.length<=90&&Number.isSafeInteger(v)&&v>=0&&v<=1000000));
}
export function loadNpcMemories(storage){
 try{const v=JSON.parse(storage?.getItem(npcSaveKey));return validNpcSave(v)?v.people:{}}catch{return {}}
}
export function snapshotBrains(people){
 return {version:1,people:Object.fromEntries(people.map(a=>{const b=a.brain??a;return [b.id,{hunger:clamp(b.hunger),fatigue:clamp(b.fatigue),social:clamp(b.social),trust:clamp(b.trust),visits:b.visits,completed:b.completed,workSlot:b.workSlot,lastTask:b.lastTask,contacts:{...b.contacts}}]}))};
}
export function metPlayer(b,respect=0){
 b.visits=Math.min(1000000,b.visits+1);b.seenPlayer=0;b.social=clamp(b.social-.17);if(b.visits===1)b.trust=clamp(b.trust+.035+clamp(respect/100)*.025);b.think=0;
}
export function meetNeighbor(b,other){
 if(!other||b.id===other.id)return;
 const n=b.contacts[other.id]||0;b.contacts[other.id]=Math.min(1000000,n+1);
 b.social=clamp(b.social-.24);b.think=0;
}
export function observeBrain(b,dt,c){
 if(!(dt>0))return;
 b.elapsed+=dt;b.think-=dt;b.seenPlayer+=dt;
 const work=c.work||"idle",awake=work!=="sleep"&&work!=="doze";
 b.hunger=clamp(b.hunger+dt*(.00135+b.profile.diligence*.0007));
 b.fatigue=clamp(b.fatigue+dt*(awake?(work==="carry"||work==="feed"?.0021:.0012):-.019));
 b.social=clamp(b.social+dt*.00125*b.profile.sociability);
 if(work==="sit"||work==="doze"||b.goal==="rest"&&work==="idle")b.fatigue=clamp(b.fatigue-dt*.011);
 if(work==="talk"||work==="social"||work==="play"||work==="help")b.social=clamp(b.social-dt*.025);
 if(work==="eat"){b.hunger=clamp(b.hunger-dt*.085);b.mealTime+=dt}
 else if(work==="cook"){b.mealTime+=dt;if(b.mealTime>=7)b.hunger=clamp(b.hunger-dt*.045)}
 else b.mealTime=0;
 if(c.offscreen){
  // Abstract needs only while the model is outside its simulation area.
  if(c.hour<5.5||c.hour>=19.6)b.fatigue=clamp(b.fatigue-dt*.012);
  if(c.hour<7.5||c.hour>17)b.hunger=clamp(b.hunger-dt*.013);
 }
 if(c.danger){b.danger={x:c.danger.x,z:c.danger.z,kind:c.danger.kind,ttl:4+b.profile.caution*5};b.fear=clamp(b.fear+dt*.8);b.think=0}
 else {if(b.danger){b.danger.ttl-=dt;if(b.danger.ttl<=0)b.danger=null}b.fear=clamp(b.fear-dt*.12)}
 if(b.think>0&&!c.danger)return;
 b.think=.58+b.profile.offset*.5;
 const set=(goal,reason)=>{if(b.goal!==goal)b.workTime=0;b.goal=goal;b.reason=reason;};
 if(c.special){set(c.special,"Story role");return;}
 if(b.profile.child){
  if(b.danger){set("flee","Find a safe sheltered adult");return;}
  if(c.hour<6||c.hour>=18.7+b.profile.offset*.25){set("familyRest","Home with family");return;}
  if(c.weather>.60){set("shelter","Stay with family in shelter");return;}
  if(b.hunger>.67){set("meal","Snack with family");return;}
  if(b.fatigue>.62){set("rest","Take a quiet break");return;}
  if(b.social>.32||b.workSlot%3!==1){set("play","Safe play near a caregiver");return;}
  set("help","Count or sort small baskets");return;
 }
 if(b.danger){set("flee",b.danger.kind);return;}
 if(c.questWake){set("quest","Answering Kiran at the house");return;}
 if(c.hour<5.5+b.profile.offset*.3||c.hour>=(c.earlyNight?18:19.6)+b.profile.offset*.3){set("sleep","Nightfall");return;}
 if(c.weather>.8+(1-b.profile.caution)*.08){set("shelter","Heavy rain");return;}
 if(c.quest&&c.playerDistance<4){set("quest","A task for Kiran");return;}
 if(c.worship&&b.hunger<.73&&b.fatigue<.70&&(c.hour<9.7||c.hour>15.2||b.social>.58)){set("worship","Personal devotional routine");return;}
 if(c.care){set("care","Livestock need care");return;}
 // Competing utilities. A small continuity bonus keeps decisions stable.
 const scores=[["work",.63+b.profile.diligence*.15,"Daily responsibilities"],["meal",b.hunger*1.23,"Hungry"],["rest",b.fatigue*1.16,"Tired"],["social",c.partner?b.social*(1.04+b.profile.sociability*.22):0,"Needs company"],["watch",c.interesting?(.43+b.profile.curiosity*.27):0,"Curious about a visitor"]];
 if(b.goal==="meal"&&b.hunger>.27)scores[1][1]+=.32;
 if(b.goal==="rest"&&b.fatigue>.25)scores[2][1]+=.22;
 if(b.goal==="social"&&b.social>.34)scores[3][1]+=.16;
 let best=scores[0];for(const pair of scores)if(pair[1]+(b.goal===pair[0]?.035:0)>best[1]+(b.goal===best[0]?.035:0))best=pair;
 set(best[0],best[2]);if(b.goal==="social")b.partner=c.partner;else b.partner=null;
}
export function finishWork(b,dt,action){
 if(!["sweep","carry","feed","cook","eat","social","sit","prayer","play","help","repair"].includes(action))return;
 b.workTime+=dt;
 const duration=action==="feed"?4:6+b.profile.diligence*2;
 if(b.workTime>=duration){
  b.completed=Math.min(1000000,b.completed+1);b.lastTask=action;b.workTime=0;
  if(["sweep","carry","play","help"].includes(action))b.workSlot=(b.workSlot+1)%4;
 }
}
// Only dangerous uncontrolled fire or a nearby large predator, not a hearth.
export function perceivedDanger(world,p,range=10){
 let best=world.npcThreatAt?.(p,range)??null,dist=best?Math.hypot(p.x-best.x,p.z-best.z):Infinity;
 for(const fire of world.burningCells?.values?.()??[]){
  if(fire.age<.15||fire.life<.1||fire.quench>.88||Math.abs(p.y-fire.y)>5)continue;
  const d=Math.hypot(p.x-fire.x,p.z-fire.z);
  if(d<range&&d<dist){dist=d;best={x:fire.x,z:fire.z,kind:"Wildfire"}}
 }
 return best;
}