const cardinal=["N","NE","E","SE","S","SW","W","NW"];
const relative=["Straight ahead","Ahead right","Turn right","Behind right","Turn around","Behind left","Turn left","Ahead left"];
const radians=Math.PI/180;
export function navigationInfo(player,target,viewAz=0){
 if(!player||!Array.isArray(target)||target.length!==2||![player.x,player.z,...target].every(Number.isFinite))return null;
 const dx=target[0]-player.x,dz=target[1]-player.z,distance=Math.hypot(dx,dz);
 const rawHeading=Math.atan2(dx,-dz),bearing=((rawHeading/radians)%360+360)%360;
 const turn=distance<.5?0:Math.atan2(Math.cos(viewAz)*dx-Math.sin(viewAz)*dz,-Math.sin(viewAz)*dx-Math.cos(viewAz)*dz);
 const step=Math.round(((turn/radians)%360+360)%360/45)%8;
 const heading=Math.round(bearing)%360;
 return {distance,turn,bearing,cardinal:distance<.5?"":cardinal[Math.round(bearing/45)%8],
 heading:distance<.5?"":String(heading).padStart(3,"0")+"°",
 relative:distance<.5?"At waypoint":relative[step],
 distanceText:distance>=1000?(distance/1000).toFixed(distance>=10000?0:1)+" km":Math.round(distance)+" m"};
}
export const missionDestination={
 bag:"Alder Lake · Baje's satchel",aama:"Aama · hillside kitchen",build:"Aama’s front door",fire:"Aama’s chulo",
 dry:"Aama’s chulo",meal:"Aama · meal delivery",thread:"Blue Thread Fork",hut:"Harka's abandoned hut",
 tracks:"Forest tracks",prints:"Footprints beyond the trees",maya:"Maya · lakeside landing",repair:"Rowboat at Maya's landing",
 row:"Far shore inlet",landing:"Far shore kitchen",cave:"Whiteveil Falls · grotto",listen:"Waterfall opening",
 rai:"Sumi Rai · hillside kitchen",limbu:"Nima · millet terraces",yakkha:"Mira · maize house",sunuwar:"Arun · crossing",
 ledger:"Contractor's ledger",water:"Alder Spring",plant:"Eroded riverbank",rescue:"Pema · stranded family",
 grain:"Village seed baskets",choice:"Dhanraj · damaged bank",camp:"Aama’s chulo",harka:"Harka Baje · high shelter",
 escort:"Aama's hillside kitchen",rebuild:"Communal hearth",harvest:"Aama · Udhauli courtyard",dance:"Udhauli gathering",expeditionLetter:"Baje’s expedition journal",expeditionDepart:"Gokyo departure trail",returnClue:"Baje • communal hearth"
};
