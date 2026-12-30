import {chapterLines} from "./chapterLines.js";

// Both rescue choices share Aama's response. The Udhauli line already
// contains two translations of the same sentence, so play it only once.
export function chapterScene(m,stage,total,rescue){
 const lines=chapterLines[m.id];
 const storm=m.id==="storm",finale=m.id==="everestClue";
 const selected=storm?[lines[rescue?0:2],lines[1]]:lines;
 const english=storm?[rescue?"Dhanraj is safe. He carried the seed grain up the hill.":"I sent a search party back for Dhanraj.",
 "Smoke at the high shelter! That’s his fire. Go at first light, Kiran."]:m.id==="dance"?[m.lines[1]]:m.lines;
 let clock=.85;
 const cues=selected.map((clip,i)=>{
  const at=clock,end=at+clip.duration;
  clock=end+.53;
  return {...clip,at,end,en:english[i].replace(/^.*? • /,"")};
 });
 const creditsAt=clock+.3;
 return {story:"chapter",title:m.title,subtitle:m.id==="dance"?"UDHAULI   /   HARKA BAJE":"ECHOES OF KIRAT   /   "+stage+" OF "+total,
  lines:m.lines,cues,range:7,creditsAt,finale,duration:creditsAt+(finale?3.3:.5)};
}
