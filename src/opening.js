
import * as T from "three";

// Original first-chapter narration and dialogue. English is a translation, not
// a separate voice track; the spoken language is Nepali throughout.
const cue=(at,end,speaker,voice,ne,en)=>({at,end,speaker,voice,ne,en});
export const introCues=[
  cue(2.2,8.35,"Kiran (narration)","/intro-kiran-1.mp3","म किरण राई। उधौली मनाउन सहरबाट आफ्नो गाउँ फर्किँदै थिएँ।","I'm Kiran Rai. I was returning from the city to my village to celebrate Udhauli."),
  cue(11,20.15,"Kiran (narration)","/intro-kiran-2.mp3","तर म आइपुग्नुअघि नै ठूलो आँधीले यो उपत्यका तहसनहस पारिसकेको थियो। पुल बग्यो, गाउँमा खानेकुरा सकिँदै छ।","But before I arrived, a great storm had devastated this valley. The bridge washed away, and the village is running out of food."),
  cue(22.8,30.3,"Kiran (narration)","/intro-kiran-3.mp3","बाजेलाई अन्तिम पटक झरनातिर जाने बाटोमा देखेका रहेछन्। मैले उहाँलाई खोज्नै पर्छ।","They last saw Baje on the trail toward the waterfall. I have to find him.")
];
export const homeCues=[
  cue(1.1,8.8,"Aama","/home-aama.mp3","किरण, बाबु! यति टाढाबाट आइपुग्यौ। बाटोमा बाजेलाई देख्यौ?","Kiran, my boy! You've come all this way. Did you see Baje on the trail?"),
  cue(9.3,17.6,"Kiran","/home-kiran.mp3","बाजेको झोला मात्रै भेटेँ, आमा। पुल बगेको छ। उहाँ किन झरनातिर जानुभएको होला?","I only found Baje's bag, Aama. The bridge washed away. Why might he have gone toward the waterfall?")
];
homeCues[0].rms="0001288899999849666358631000000000000000000059705921999799557416434410232444210000000000000000000459861199999989885176687426301167642000000000000000000";
homeCues[1].rms="00003999749719537768788705795563276212677774100000000000000000079968993971573467521000000000000000003999981149994696688428583586795465315656566310000000000000000";
export const openingScenes={
  intro:{title:"Echoes of Kirat",subtitle:"WINDWARD  /  पुर्खाको बाटो",lines:["The path of the ancestors"],duration:35,range:9,story:"intro",cues:introCues,score:"/intro-score.mp3"},
  homecoming:{title:"Homecoming",subtitle:"CHAPTER I  /  घर फर्कँदा",lines:["Aama and Kiran"],duration:20,range:5,story:"homecoming",cues:homeCues,score:"/intro-score.mp3"}
};
export function cueAt(scene,t){return scene.cues?.find(c=>t>=c.at&&t<c.end)||null}
const V=T.Vector3;
const clamp=(t)=>Math.max(0,Math.min(1,t));
const smooth=(t)=>{t=clamp(t);return t*t*(3-2*t)};
const ground=(world,x,z)=>world.sample(x,z).h;
const lerp=(a,b,u)=>a+(b-a)*u;
const path=(world,x,z,offset)=>new V(x,ground(world,x,z)+offset,z);
const local=(root,x,y,z)=>new V(x,y,z).applyAxisAngle(new V(0,1,0),root.rotation.y).add(root.position);
const fadeAt=(t,bounds)=>{
 const dist=Math.min(...bounds.map(b=>Math.abs(t-b)));
 return 1-smooth(dist/.30);
};
export function openingFrame(scene,t,world,hero,aama){
 const anchor=hero.root, a=anchor.position;
 let position,focus,fov=53,fade=0,label="";
 if(scene.story==="intro"){
  // Four spatially distinct shots, cut under brief black transitions. Their
  // coordinates are on the actual existing map, not substituted video stills.
  fade=fadeAt(t,[0,6.5,11.5,17.8,22.8,29.8]);
  if(t<6.5){
   const u=smooth(t/6.5);
   position=path(world,lerp(16,10,u),lerp(17,12,u),lerp(11,9,u));
   focus=new V(-6,20,-135);fov=62;label="EASTERN HIMALAYAS";
  }else if(t<11.5){
   const u=smooth((t-6.5)/5);
   position=local(anchor,lerp(.8,.25,u),lerp(1.72,1.59,u),lerp(3.4,2.6,u));
   focus=local(anchor,0,1.35,0);fov=46;
  }else if(t<17.8){
   const u=smooth((t-11.5)/6.3);
   position=new V(lerp(33,42,u),lerp(29,25,u),lerp(-65,-68,u));
   focus=new V(49,16.1,-82);fov=49;label="BLUE THREAD BRIDGE";
  }else if(t<22.8){
   const u=smooth((t-17.8)/5);
   position=path(world,lerp(-1,3.4,u),lerp(-8,-13,u),lerp(2.75,1.32,u));
   focus=path(world,7,-17,.56);fov=53;label="UDHAULI  /  AFTER THE FLOOD";
  }else if(t<29.8){
   const u=smooth((t-22.8)/7);
   position=path(world,lerp(-8,-3.14,u),lerp(-123,-119.4,u),lerp(5,1.17,u));
   position.y=Math.max(position.y,1.14);
   focus=path(world,-2,-118,.28);fov=49;label="ALDER LAKE  /  THE WATERLINE";
  }else{
   const u=smooth((t-29.8)/5.2);
   position=local(anchor,lerp(-4.5,-1.5,u),lerp(3.4,2.3,u),lerp(-6.0,-4.2,u));
   focus=local(anchor,0,1.2,0);fov=56;
  }
 }else{
  const other=aama?.position||new V(a.x+1, a.y,a.z);
  const first=t<9.04,speaker=first?other:a,listener=first?a:other;
  // Shot / reverse shot across the real participating villagers. Keep both
  // actors still for the scene; the listening character faces the speaker.
  const front=listener.clone().sub(speaker);front.y=0;
  if(front.lengthSq()<.09)front.set(0,0,1);
  front.normalize();
  const side=new V(front.z,0,-front.x);
  const u=smooth((first?t:t-9.04)/(first?9.04:10.96));
  position=speaker.clone().addScaledVector(front,lerp(2.05,1.66,u)).addScaledVector(side,first?.70:-.70);
  position.y=speaker.y+(first?1.40:1.62);
  focus=speaker.clone().add(new V(0,first?1.37:1.57,0));
  fov=44;fade=fadeAt(t,[0,9.04]);label=first?"AAMA":"KIRAN";
  if(t>=13.25&&t<16.65){
   // An insert shows the wet satchel and the two actors instead of
   // hiding the discovery behind a static portrait.
   const axis=other.clone().sub(a);axis.y=0;if(axis.lengthSq()<.01)axis.set(0,0,1);axis.normalize();
   const across=new V(axis.z,0,-axis.x),k=smooth((t-13.25)/3.4);
   focus=a.clone().addScaledVector(axis,.48).add(new V(0,1.17,0));
   position=focus.clone().addScaledVector(across,lerp(2.24,1.84,k)).addScaledVector(axis,.20);position.y=focus.y+.37;
   fov=50;fade=fadeAt(t,[13.25,16.65]);label="BAJE’S SATCHEL";
  }else if(t>=16.65)fade=fadeAt(t,[16.65]);
 }
 // Above terrain. Close conversational cameras avoid a too-high generic
 // orbit; the terrain clearance is small enough to keep eye-level framing.
 position.y=Math.max(position.y,ground(world,position.x,position.z)+.65);
 return {position,focus,fov,fade,label};
}

// A short time-varying mouth driver for dialogue. This is a phoneme-inspired
// approximation; the recorded speech is the source of the actual words.
export function speechEnvelope(t,c){
 if(!c||t<c.at||t>=c.end)return 0;
 const x=t-c.at, length=c.end-c.at;
 if(c.rms){const n=x*20,i=Math.floor(n),a=Number(c.rms[i]||0)/9,b=Number(c.rms[i+1]||0)/9;return lerp(a,b,n-i);}
 const gate=smooth(x/.13)*(1-smooth((x-length+.2)/.2));
 return gate*Math.max(0,.20+.40*Math.sin(x*19.1)+.29*Math.sin(x*12.2+1.3)+.19*Math.sin(x*31.4));
}
