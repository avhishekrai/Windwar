import {cutWoodMaterial} from "./treeFelling.js";
import {registerCameraProp} from "./cameraOcclusion.js";
import {houseSites} from "./houseSites.js";
import {registerVillageWeatherRoofs,registerPavilionWeatherRoof} from "./roofWeather.js";
import {bedrooms, sleepingPlaces,nightBlock} from "./night.js";
import {doko,milletBed} from "./harvestAssets.js";
import {furnish,household} from "./household.js";
import {houseMaterial,houseGeometry,surfaceUV} from "./houseMaterials.js";
import {villagerRig} from "./villagerRig.js";
import {villagePuja} from "./villagePuja.js";
import {forestVisits} from "./forestVisits.js";
import { villagers } from "./villagers.js";
import { shrine, worshippers } from "./shrine.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {aftermath,satchel} from "./flood.js";
import {takeDamagedParts,damagedHome,floodRepairSystem} from "./floodRepairs.js";
import { strand,home, ridge } from "./kirat.js";
export function valley(world, ui, audio, hero) {
  const scene = world.scene,
    objects = [],
    materials = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
    });
  const clay = 0xc89162,
    wood = 0x573728,
    stone = 0x736961,
    red = 0x913932,
    cream = 0xf0dfb9;
  const box = new T.BoxGeometry(),
    round = new T.SphereGeometry(0.5, 12, 9),
    cone = new T.CylinderGeometry(0.37, 0.5, 1, 12);
  let parts = [], building=false;
  function piece(c, x, y, z, w, h, d, rx = 0, rz = 0, shape = box) {
    const g = shape
        .clone()
        .scale(w, h, d),
      col = new T.Color(c),
      data = new Float32Array(g.attributes.position.count * 3);
    if(building){
      const kind=c===stone?"stone":slate.includes(c)||c===0x41464a?"slate":
        c===wood||timber.includes(c)?"wood":c===clay||(c===red&&h>.2)?"plaster":"plain";
      surfaceUV(g,kind,w,h,d,parts.length,rx<0);
      g.userData.floodPart={x,y,z,w,h,d,c};
      if(kind==="wood") col.lerp(new T.Color(0xffffff),c===wood?.46:.64);
      if(kind==="plaster") col.set(c===clay?0xffeacb:0xb94c50).multiplyScalar(2.75);
      if(kind==="stone") col.set(0xeee9e6);
      if(kind==="slate") col.set(0xb0bfce).multiplyScalar(.87+.06*(parts.length%4));
    }
    g.rotateX(rx).rotateZ(rz).translate(x,y,z);
    for(let i=0;i<data.length;i+=3){
      col.toArray(data,i);
      if(building && (c===clay || c===red)){
        const level=g.attributes.position.getY(i/3);
        const shade=1-.38*T.MathUtils.smoothstep(level,1.85,2.4)-.34*(1-T.MathUtils.smoothstep(level,.05,.58));
        for(let k=0;k<3;k++)data[i+k]*=shade;
      }
    }
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    parts.push(g);
  }
  function place([x, z], name) {
    const obj = building ? new T.Mesh(houseGeometry(parts),houseMaterial()) : new T.Mesh(mergeGeometries(parts), materials);
    parts = [];
    obj.name = name;
    obj.castShadow = obj.receiveShadow = true;
    obj.position.set(x, world.heightAt(x, z), z);
    scene.add(obj);
    objects.push(obj);
    if(!building)registerCameraProp(world,obj);
    return obj;
  }
  function placeModel([x,z],name,obj){obj.name=name;obj.position.set(x,world.heightAt(x,z),z);scene.add(obj);objects.push(obj);return obj;}
  // The first sight on the return trail is the old village threshold.
  const slate = [0x41494a, 0x505658, 0x343d42, 0x616665],
    timber = [0x553428, 0x714129, 0x8d5835];
  function masonry(x, y, z, n, rows) {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const k = (j * 13 + i * 7) % 5;
        piece(
          [0x887762, 0x685f58, 0x948674, 0x726459, 0x776f62][k],
          x + (i - (n - 1) / 2) * 0.48 + (j % 2) * 0.09,
          y + j * 0.218,
          z,
          0.467,
          0.211,
          0.42 + 0.02 * k,
          0,
          0.012 * (k - 2),
        );
      }
  }
  for (const side of [-1, 1]) {
    const x = side * 2.05;
    masonry(x, -0.52, 0, 2, 6);
    piece(wood, x, 1.83, 0, 0.34, 2.96, 0.37);
    for (const y of [0.61, 0.78, 2.65, 2.87])
      piece(red, x, y, 0, 0.42, 0.1, 0.46);
    piece(
      timber[1],
      x - side * 0.43,
      2.64,
      0,
      0.18,
      1.32,
      0.22,
      0,
      side * 0.79,
    );
    piece(0x3a8290, x, 1.96, 0.206, 0.25, 1.12, 0.023);
    for (let j = 0; j < 4; j++)
      piece(cream, x, 1.59 + j * 0.23, 0.226, 0.105, 0.105, 0.022, 0, 0.785);
    for (let i = 0; i < 5; i++)
      piece(
        slate[i % 4],
        0,
        3.76 - i * 0.116,
        side * (0.08 + i * 0.228),
        5.75,
        0.1,
        0.32,
        side * 0.46,
      );
    piece(wood, 0, 3.1, side * 0.8, 5.53, 0.16, 0.18);
    for (let j = 0; j < 2; j++) {
      const lx = side * (1.45 + j * 0.37);
      piece(wood, lx, 2.65, 0, 0.028, 0.77, 0.028);
      piece(0xc38543, lx, 2.28 - j * 0.1, 0, 0.12, 0.45, 0.12, 0, 0, cone);
    }
    world.landmarks.push([2 + x, world.heightAt(2, -11) - 1, -11, 0.42, 4]);
  }
  piece(wood, 0, 3.06, 0, 5.5, 0.32, 0.38);
  piece(0x27383e, 0, 3.83, 0, 5.97, 0.15, 0.19);
  piece(red, 0, 3.03, 0.214, 2.54, 0.32, 0.05);
  for (let i = -5; i <= 5; i++)
    piece(
      i % 2 ? cream : 0xcf913f,
      i * 0.211,
      3.03,
      0.25,
      0.125,
      0.125,
      0.03,
      0,
      0.785,
    );
  place([2, -11], "Village threshold");
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      masonry(0, -0.56, 0, 4, 5);
      place([2 + side * (3.5 + i * 1.91), -11 - i * 0.3], "Terrace wall");
    }
  // The illegal cut has a skid pile with bright end grain, wedges and measuring stakes.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4 - j; i++) {
      const x = (i - (3 - j) / 2) * 0.58,
        y = 0.2 + 0.46 * j;
      piece(wood, x, y, 0, 0.59, 4.8, 0.59, Math.PI / 2, 0, cone);
      piece(0xc89358, x, y, 2.42, 0.42, 0.04, 0.42, Math.PI / 2, 0, cone);
      piece(0x986433, x, y, 2.45, 0.23, 0.03, 0.23, Math.PI / 2, 0, cone);
    }
  place([-151, -115], "Cut alder logs");
  for (const [x, z] of [
    [-155, -117],
    [-144, -123],
    [-147, -115],
  ]) {
    piece(wood, 0, 0.59, 0, 0.095, 1.57, 0.095);
    piece(0xc2492a, 0.25, 1.28, 0, 0.55, 0.24, 0.036);
    place([x, z], "Contractor’s boundary stake");
  }
  for (const [x, z] of [
    [-17, -34],
    [-28, -39],
    [-40, -44],
    [-46, -56],
    [-40, -74],
  ]) {
    for (let i = 0; i < 4; i++)
      piece(
        stone,
        0,
        0.1 + i * 0.18,
        0,
        0.95 - i * 0.14,
        0.32,
        0.8 - i * 0.1,
        0,
        0.035 * i,
        round,
      );
    piece(wood, 0, 1.04, 0, 0.08, 1.05, 0.08);
    piece(0x398da8, 0.28, 1.38, 0, 0.69, 0.16, 0.035, 0, -0.17);
    place([x, z], "Harka’s blue trail cairn");
  }

  const residents = [
    "Aama",
    "Tara",
    "Bir",
    null,
    "Lakeside elder",
    "Sumi",
    "Nima",
    "Mira",
    "Arun",
    "Harka Baje","Dipa","Maya",
  ];
  const doors = [], repairSites=[];
  world.houseBlock = (x, y, z, r, h) =>
    doors.some((d) => {
      const u = Math.abs(x - d.x),
        v = z - d.z;
      const local=x-d.x;
      const rear=nightBlock(d,local,v,y,r,h);
      if(rear!==undefined)return rear;
      // Open passage between the wall and railing, with side access and front steps.
      if(local< -2.19+r && local> -5.73-r && v>1.7 && v<3.19+r && y+h>d.y){
        if(y<d.y+2.3 && Math.abs(v-2.96)<.1+r && Math.abs(Math.abs(local+3.95)-1.52)<.11+r)return true;
        if(y<d.y+.99 && Math.abs(v-3.06)<.055+r && local> -4.43-r && local< -2.36+r)return true;
      }
      if (
        x-d.x < -5.65-r || x-d.x > 2.25+r ||
        Math.abs(v) > 1.7 + r ||
        y + h < d.y - 1 ||
        y > d.y + 3.2
      )
        return false;
      return (
        (x-d.x < -4.39+r && v < .74+r && y<d.y+.75) ||
        (x-d.x < -.99+r && x-d.x > -2.08-r && v < -.68+r && y<d.y+.71) ||
        (Math.abs(x-d.x+2.16)<.12+r && (Math.abs(v-.38)>.72-r || y+h>d.y+2.18)) ||
        (x-d.x > .95-r && Math.abs(v+.18)<.45+r && y<d.y+.95) ||
        (x-d.x > 1-r && v > .8-r && y<d.y+.58) ||
        (u<.96+r && v < -1.01+r && y<d.y+.75) ||
        y + h > d.y + 2.35 ||
        x-d.x < -5.45+r || x-d.x > 2.06-r ||
        v < -1.52 + r ||
        (v > 1.52 - r && (u > 0.74 - r || d.open < 0.83 || (d.owner && !d.beds.some(b=>ui.knows?.(b.name)) && !d.visiting) || y + h > d.y + 2.15))
      );
    });
  function updateDoors(dt, p) {
    ui.doorHint = "";
    for (const d of doors) {
      const u = Math.abs(p.x - d.x),
        v = p.z - d.z,
        inside = p.x-d.x > -5.5 && p.x-d.x < 2.1 && Math.abs(v) < 1.54;
      const near = u < 1.55 && v >= 1.5 && v < 3.95 && Math.abs(p.y - d.y) < 2;
      const known = !d.owner || d.beds.some(b=>ui.knows?.(b.name));
      if (near && !known)
        ui.doorHint = "Locked · Talk to " + d.owner + " first (Y)";
      d.visiting=inside || (d.visiting && near);
      d.y=d.hinge.position.y=d.house.position.y;
      d.open = T.MathUtils.damp(
        d.open,
        d.passing || inside || (near && known) ? 1 : 0,
        7,
        dt,
      );
      d.passing=false;
      d.hinge.rotation.y = 1.54 * d.open;
      d.hinge.visible = d.house.visible;
    }
  }
  function house(x, z) {
    building=true;
    const owner=residents[doors.length];
    piece(stone,-1.7,-.86,0,8.01,2,3.56);
    piece(stone,0,.04,1.98,1.94,.08,.54);
    piece(wood,0,.15,1.66,1.56,.04,.28);
    for(const s of [-1,1]){
      piece(stone,s*1.55,.205,1.71,1.48,.16,.12);
      piece(stone,s>0?2.23:-5.63,.205,0,.12,.16,3.44);
    }
    // Separate sleeping bay with its own recessed window and sheltered timber veranda.
    piece(clay,-2.16,1.2,-1.02,.18,2.4,1.36);
    piece(clay,-2.16,1.2,1.39,.18,2.4,.58);
    piece(wood,-2.16,2.29,.38,.24,.22,1.46);
    for(const z of [-.34,1.10])piece(wood,-2.16,1.18,z,.26,2.27,.1);
    piece(clay,-3.95,.544,1.61,3.4,1.088,.18);
    piece(clay,-3.95,2.19,1.61,3.4,.42,.18);
    piece(red,-3.95,.27,1.63,3.4,.44,.19);
    piece(cream,-3.95,.51,1.73,3.4,.045,.025);
    piece(stone,-3.95,.205,1.71,3.4,.16,.12);
    for(const s of [-1,1]){
      piece(clay,-3.95+s*1.3,1.535,1.61,.8,.90,.18);
      piece(wood,-3.95,1.53+s*.46,1.73,2.14,.13,.39);
      piece(timber[1],-3.95,1.53+s*.374,1.8,1.88,.056,.095);
      piece(wood,-3.95+s*.92,1.53,1.68,.1,1,.34);
      piece(wood,-3.95+s*1.54,1.18,1.72,.175,2.36,.18);
      piece(wood,-3.95+s*1.52,1.24,2.96,.16,2.22,.16);
      piece(stone,-3.95+s*1.52,.22,2.96,.29,.31,.29);
      piece(wood,-3.95+s*1.52,1.96,2.66,.11,.12,.83,.83);
      piece(wood,-3.95+s*1.52,1.96,2.96,.83,.13,.12,0,-s*.76);
    }
    for(let i=-7;i<=7;i++)piece(wood,-3.95+i*.118,1.54,1.65,i%4?.031:.074,.84,.09);
    for(let i=-2;i<=2;i++)piece(wood,-3.95,1.54+i*.13,1.68,1.8,.024,.05);
    piece(wood,-3.95,2.22,2.96,3.48,.15,.18);
    piece(0x41464a,-3.95,2.415,2.55,3.59,.105,1.77,.26);
    piece(stone,-3.95,.01,2.46,3.49,.24,1.53);
    for(let i=0;i<8;i++)piece(timber[i%3],-3.95,.145,1.82+.18*i,3.42,.05,.176);
    for(let i=0;i<=10;i++)piece(timber[1],-4.39+i*.19,.53,3.06,.05,.68,.05);
    piece(wood,-3.41,.88,3.06,2.07,.089,.108);
    piece(stone,-4.98,.037,3.36,1.04,.085,.39);
    piece(stone,-5.86,.037,2.30,.4,.086,1.05);
    if(owner){
      bedrooms(piece,owner,{wood,clay,stone,red,cream});
      piece(clay,-4.81,1.2,-1.61,1.68,2.4,.18);
      piece(clay,-.15,1.2,-1.61,4.8,2.4,.18);
      piece(wood,-3.26,2.29,-1.61,1.52,.22,.26);
      for(const x of [-3.97,-2.55])piece(wood,x,1.2,-1.61,.09,2.34,.24);
      piece(red,-.15,.27,-1.63,4.8,.44,.19);
    }else piece(clay,-1.7,1.2,-1.61,7.9,2.4,.18);
    piece(wood, -1.7, 2.36, 0, 7.88, 0.08, 3.36);
    for (const j of [-1, 1]) {
      const wing=j<0?-3.4:0;
      piece(clay, wing+2.16 * j, 1.2, 0, 0.18, 2.4, 3.4);
      piece(red, wing+2.18 * j, 0.27, 0, 0.18, 0.44, 3.44);
      piece(cream,j*1.53,.51,1.73,1.44,.045,.025);
      piece(cream,j*2.276+wing,.51,0,.025,.045,3.43);
      // Open window reveals, with a recessed timber lattice.
      piece(clay,1.53*j,.56,1.61,1.44,1.12,.18);
      piece(clay,1.53*j,2.21,1.61,1.44,.38,.18);
      piece(clay,.905*j,1.57,1.61,.19,.9,.18);
      piece(clay,2.035*j,1.57,1.61,.43,.9,.18);
      piece(red, 1.53 * j, 0.27, 1.63, 1.44, 0.44, 0.19);
      piece(0x41464a, -1.7, 2.78, j * 1, 8.75, 0.18, 2.45, j * 0.39);
      for(const s of [-1,1]){
        piece(wood,1.41*j+s*.434,1.57,1.65,.085,1.02,.28);
        piece(wood,1.41*j,1.57+s*.455,1.67,1.06,.105,.34);
        piece(timber[2],1.41*j,1.57+s*.36,1.75,.84,.048,.084);
      }
      for(let i=-3;i<=3;i++)piece(wood,1.41*j+i*.112,1.57,1.615,.029,.845,.047);
      for(let i=-2;i<=2;i++)piece(wood,1.41*j,1.57+i*.145,1.626,.85,.023,.051);
      piece(wood,1.41*j,2.126,1.79,1.2,.082,.27);
      piece(wood,wing+2.27*j,2.19,0,.16,.195,3.87);
      piece(wood,wing+2.27*j,1.24,-1.62,.16,2.28,.16);
      piece(wood,wing+2.26*j,1.24,1.61,.16,2.28,.16);
      for(const n of [-1,1]){
        piece(wood,wing+2.29*j,1.95,n*1.31,.12,.12,.86,n*.79);
        piece(timber[1],wing+2.28*j,.33,n*1.61,.2,.24,.2);
      }
      for(let i=0;i<6;i++)piece(wood,wing+2.28*j,2.42-i*.04,0,.13,.06,3.2-i*.44);
      for(let i=-10;i<=4;i++)piece(wood,i*.578,2.406,j*1.50,.107,.145,1.45,j*.39);
      for(let i=0;i<6;i++)piece(timber[i%3],j*1.41,2.175+i*.02,1.78,.97-i*.085,.024,.19);
      for(let i=-2;i<=2;i++)piece(timber[2],j*1.41+i*.173,2.127,1.937,.06,.06,.034,0,.785);
    }
    // Overlapping slate courses and a timber frame anchor the houses on the slope.
    piece(wood, -1.7, 3.25, 0, 8.9, 0.18, 0.19);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++)
        piece(
          slate[(i + 2) % 4],
          -1.7,
          3.24 - i * 0.128,
          side * (0.12 + i * 0.31),
          8.85,
          0.078,
          0.405,
          side * 0.39,
        );
      piece(wood, side * 2.15, 1.25, 1.72, 0.16, 2.4, 0.16);
      piece(wood, side * 0.81, 1.1, 1.73, 0.13, 2.2, 0.13);
      piece(wood, side * 1.38, 1.05, 1.83, 1.26, 0.09, 0.26);
    }
    piece(wood, 0, 2.29, 1.7, 4.62, 0.26, 0.24);
    piece(stone, 1.45, 3, 0, 0.55, 1.52, 0.56);
    piece(wood,-2.295,1.41,-.93,.085,.20,1.03);
    for(const hook of [-1.21,-.66]){
      piece(0xaa7436,-2.396,1.30,hook,.25,.046,.042);
      piece(0xd3ad66,-2.51,1.337,hook,.035,.095,.042);
      piece(wood,-2.348,1.37,hook,.05,.20,.092);
    }
    const damage=takeDamagedParts(owner,parts);parts=damage.sound;
    const house = place([x, z], "Hillside house");
    for (let i = 0; i < 8; i++)
      piece(timber[i % 3], 0.093 + i * 0.186, 1.09, 0, 0.181, 2.12, 0.09);
    for (const y of [0.39, 1.73]) piece(wood, 0.74, y, 0.056, 1.47, 0.12, 0.04);
    piece(wood,.744,1.123,-.053,1.48,1.934,.022);
    for(const y of [.33,1.77]){
      piece(0x3a3028,.29,y,.092,.55,.062,.02);
      for(let i=0;i<4;i++)piece(0xb58a55,.065+i*.139,y,.106,.031,.031,.022,0,0,round);
    }
    piece(0x42362b,1.32,1.11,.073,.112,.217,.027);
    piece(0xdfae52,1.32,1.11,.119,.067,.067,.11,0,0,round);
    const hinge = new T.Mesh(houseGeometry(parts),houseMaterial());
    parts = [];
    building=false;
    hinge.position.set(x - 0.745, house.position.y, z + 1.66);
    hinge.name = (owner || "Abandoned hut") + " door";
    scene.add(hinge);
    const door={ x, z, y: house.position.y, house, owner, beds:sleepingPlaces(owner), hinge, open: 0, room:furnish(house),heat:0 };doors.push(door);
    if(damage.removed.length)repairSites.push(damagedHome(door,damage.removed));
    if (owner==="Tara"||owner==="Dipa"||owner==="Maya"|| x === -52 || x === -73) return;
    for (let i = 0; i < 3; i++) {
      const pt=[x+4.5,z+i*1.14];
      placeModel(pt,"Millet terrace",milletBed((Math.abs(x*17+z*43)*100|0)+i*17));
    }
  }
  for (const [x,z] of houseSites)
    house(x - 1, z - 4);
  world.household=household(world,doors);
  ui.aamaHouse=doors.find(d=>d.owner==="Aama");
  // Two repair workers retire to actual sheltered veranda stools, rather than
  // remaining motionless at their work stations after dark.
  world.workerRestSites={};
  for(const [name,owner] of [["Nawang","Tara"],["Lakpa","Bir"]]){
   const d=doors.find(h=>h.owner===owner);if(!d)continue;
   const bench=new T.Group();bench.name=name+" veranda rest seat";d.house.add(bench);bench.position.set(-4.05,.14,2.18);
   const m=new T.MeshStandardMaterial({color:0x85603b,roughness:.88,map:houseMaterial()[0].map,normalMap:houseMaterial()[0].normalMap});
   const seat=new T.Mesh(new T.BoxGeometry(.58,.095,.43),m);seat.position.y=.37;seat.castShadow=seat.receiveShadow=true;bench.add(seat);
   for(const x of [-.21,.21])for(const z of [-.15,.15]){const leg=new T.Mesh(new T.BoxGeometry(.07,.36,.07),m);leg.position.set(x,.18,z);leg.castShadow=true;bench.add(leg);}
   world.landmarks.push([d.x-4.05,d.y+.14,d.z+2.18,.22,.43]);
   world.workerRestSites[name]={x:d.x-4.05,z:d.z+2.72,y:d.y+.14};
  }
  world.floodRepairs=floodRepairSystem(world,repairSites,audio,ui);
  registerVillageWeatherRoofs(world,doors);
  // Terrain warms before the houses exist; refresh the meadow after registering their floors.
  world.gx=Infinity;
  world.shrine = shrine(world);
  const { person, tick } = villagers(world, ui, hero);
  for (const [pt, name, work] of [
    [home, "Aama", "sweep"],
    [[-9, -104], "Maya", "carry"],
    [[-223, -265], "Sumi", "sweep"],
    [[-246, -232], "Nima", "carry"],
    [[-218, -187], "Mira", "carry"],
    [[-182, -150], "Arun", "sweep"],
    [[-215, -232], "Lakeside elder", "sweep"],
    [[-8, -9.7], "Tara", "carry"],
    [[21.5, -15.7], "Bir", "sweep"],
  ])
    person(pt, null, name, work);
  piece(0x3a86ae, 0, 1.38, 0, 0.65, 0.11, 0.16);
  piece(wood, 0, 0.78, 0, 0.08, 1.65, 0.08);
  place([-9, -31], "Blue thread");
  const baje = person([-72, -48], 0x624239, "Harka Baje", "special"),
    spirit = person(ridge, 0x23342a, "बन झाँक्री", "special"),
    dhan = person([-52, -54], 0x435366, "Dhanraj", "special"),
    family = person([-82, -78], 0x784937, "Pema", "special");
  const circle = Array.from({ length: 8 }, (_, i) =>
    person(home, [red, 0x225454, cream, 0x644058][i % 4], "Dancer", "special"),
  );
  for (const p of worshippers) person(p.home, null, p.name, "shrine", p.portrait);
  // Appended after the original 23 cast IDs so saved memories remain stable.
  person([25.6,-12.8],null,"Lakpa","carry",23);
  const familyRoute=(home,play,guardian,bounds)=>({home,play,guardian,bounds,safe:[[home[0],-10.0],[play[0],-13.9],play]});
  person([16.8,-13.7],null,"Sanu","family",24,familyRoute([16.9,-9.8],[16.8,-13.7],null,[16.2,19.4,-14.9,-8.2]));
  person([11.2,-13.3],null,"Nawang","carry",25);
  person([21.4,-13.7],null,"Rupa","family",26,familyRoute([21.1,-9.8],[21.4,-13.7],null,[19.0,22.6,-14.9,-8.2]));
  person([17.4,-12.05],null,"Piku","child",27,familyRoute([17.4,-8.65],[17.4,-12.3],"Sanu",[16.7,18.3,-14.4,-8.1]));
  person([18.6,-13.1],null,"Nima Junior","child",28,familyRoute([18.55,-8.65],[18.6,-13.1],"Sanu",[17.9,19.3,-14.4,-8.1]));
  person([20,-12.05],null,"Tara Junior","child",29,familyRoute([19.8,-8.65],[20,-12.3],"Rupa",[19.2,20.75,-14.4,-8.1]));
  person([21.25,-12.9],null,"Sonam","child",30,familyRoute([20.9,-8.65],[21.25,-12.9],"Rupa",[20.45,22.0,-14.4,-8.1]));
  // Roofed communal family pavilion and individual woven resting mats. It
  // remains a small outdoor shelter, not a new overlapping home or plot.
  const fx=19,fz=-9.2;building=true;
  piece(stone,0,-.11,0,5.88,.22,3.36);
  piece(wood,0,.015,0,5.75,.06,3.24);
  for(const xx of [-2.72,2.72])for(const zz of [-1.46,1.46]){
    piece(wood,xx,1.10,zz,.17,2.2,.17);world.landmarks.push([fx+xx,world.heightAt(fx+xx,fz+zz),fz+zz,.15,2.2]);
  }
  piece(wood,0,2.09,0,5.85,.16,.19);
  for(const s of [-1,1]){
    piece(wood,0,1.97,s*1.44,5.82,.16,.14);
    piece(0x41464a,0,2.35,s*.83,6.15,.14,1.95,s*.31);
    for(let i=0;i<5;i++)piece(slate[i%4],0,2.57-i*.108,s*(.17+i*.37),6.20,.08,.40,s*.31);
  }
  piece(wood,0,2.63,0,6.28,.12,.16);
  piece(clay,0,.55,1.56,5.65,1.1,.16);
  piece(wood,0,1.12,1.56,5.72,.09,.20);
  for(let i=0;i<12;i++){world.landmarks.push([fx-2.6+i*.47,world.heightAt(fx-2.6+i*.47,fz+1.56),fz+1.56,.23,1.18]);}
  for(let k=0;k<4;k++){const xx=-1.6+k*1.15;piece(wood,xx,.045,.55,.94,.08,1.02);piece(k%2?red:cream,xx,.097,.55,.90,.026,.97);for(let i=0;i<5;i++)piece(k%2?cream:red,xx,.116,.15+i*.20,.90,.012,.027);}
  const pavilion=place([fx,fz],"Family courtyard shelter");building=false;
  registerPavilionWeatherRoof(world,pavilion);
  // Camera and body use the actual pitched roof envelope. The sheltered
  // floor remains walkable, while the camera cannot pass through slate.
  world.familyRoofBlock=(x,y,z,r,h)=>{
    const u=Math.abs(x-fx),v=Math.abs(z-fz);if(u>3.14+r||v>2.02+r)return false;
    const edge=Math.min(1.86,v+r),ridge=Math.max(0,v-r),bottom=pavilion.position.y+2.52-.34*edge,top=pavilion.position.y+2.77-.31*ridge;
    return y+h>bottom&&y<top;
  };
  const bag = world.satchel=placeModel(strand,"Harka’s satchel",satchel());
  const flood=aftermath(world,doors);
  for (let i = 0; i < 8; i++)
    piece(
      0x43352f,
      (i % 2) * 0.24,
      0.04,
      i * 0.32,
      0.14,
      0.09,
      0.28,
      0,
      0,
      round,
    );
  const prints = place([-49, -63], "Tracks"),
    more = prints.clone();
  scene.add(more);
  objects.push(more);
  more.position.set(-27, 0, -86);
  for (let i = 0; i < 6; i++)
    piece(
      0x70685e,
      Math.cos(i * 0.63) * 3,
      Math.sin(i * 0.63) * 3,
      0,
      2.8,
      3.5,
      4,
      0,
      i,
      round,
    );
  place([-155, -298], "Whiteveil grotto");
  piece(0x623c2a, 0, 0.33, 0, 1, 0.68, 0.75);
  piece(cream, 0, 0.69, 0, 0.48, 0.06, 0.38);
  place([-147, -119], "Truck ledger");
  const cutBark=new T.MeshStandardMaterial({...(world.workSurfaces?.pine||{}),color:0xcbb291,roughness:.92,metalness:0,normalScale:new T.Vector2(.9,.9)});
  const cutPaint=new T.MeshStandardMaterial({color:0x467f99,roughness:.97,metalness:0});
  for (let i=0;i<7;i++){
    const r=.35+.045*Math.sin(i*2.17),h=.46+.17*(.5+.5*Math.sin(i*3.1)),obj=new T.Group();
    const geo=new T.CylinderGeometry(r*.91,r*1.13,h,24,3,false);
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++){const x=p.getX(j),z=p.getZ(j),angle=Math.atan2(z,x);const wobble=1+.045*Math.sin(angle*7+i)+.028*Math.sin(angle*11);p.setX(j,x*wobble);p.setZ(j,z*wobble);}
    geo.computeVertexNormals();const trunk=new T.Mesh(geo,[cutBark,cutWoodMaterial(),cutWoodMaterial()]);
    trunk.position.y=h*.5-.04;trunk.castShadow=trunk.receiveShadow=true;obj.add(trunk);
    const paint=new T.Mesh(new T.CylinderGeometry(r*1.025,r*1.04,.095,10,1,true,i*.7,.67),cutPaint);paint.position.y=h*.58;paint.name="Weathered blue boundary paint";obj.add(paint);
    const x=-145-i*1.9,z=-119+Math.sin(i)*4;
    placeModel([x,z],"Marked stump",obj);obj.updateMatrixWorld(true);registerCameraProp(world,trunk);
    world.landmarks.push([x,obj.position.y,z,r*.93,h]);
  }
  piece(wood, 0, 0.32, 0, 0.6, 5, 0.6, 0, 1.5, cone);
  const log = place([-116, -99], "Spring blockage");
  piece(0x548994, 0, 0.08, 0, 4, 0.18, 3, 0, 0, round);
  const pool = place([-116, -99], "Restored spring");
  const trees = [];
  for (let i = 0; i < 4; i++) {
    piece(wood, 0, 0.66, 0, 0.08, 1.4, 0.08);
    piece(0x53773b, 0, 1.35, 0, 1, 1.3, 1, 0, 0, round);
    trees.push(place([-110 + i * 1.7, -95], "New alder"));
  }
  for(let i=0;i<3;i++){
    const basket=placeModel([11+i,-22],"Harvest basket",doko(i!==1,i*41));
    basket.rotation.y=i*.53-.26;basket.scale.set(1-i*.018,.97+i*.016,1-i*.015);
  }
  building=true;
  // Banked fieldstone around a three-legged iron pot stand.
  const rockShape=new T.IcosahedronGeometry(.5,1);
  const indexedRock=rockShape.clone();
  indexedRock.setIndex(Array.from({length:rockShape.attributes.position.count},(_,i)=>i));
  for(let i=0;i<13;i++){
    const angle=i*Math.PI*2/13, radius=.681+.032*Math.sin(i*16);
    piece(stone,Math.cos(angle)*radius,.071,Math.sin(angle)*radius,.36+.094*Math.sin(i*7),.237+.061*Math.cos(i*4),.366,.22*i,.19*Math.sin(i),indexedRock);
  }
  piece(stone,0,-.37,0,1.65,.78,1.65,0,0,cone);
  for(const x of [-.18,0,.18])piece(wood,x,.082,0,.129,.132,.88,.07,x*.31);
  const rod=new T.CylinderGeometry(.5,.5,1,28);
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    piece(0x27221f,.238*Math.cos(a),.211,.238*Math.sin(a),.045,.394,.045,0,0,rod);
  }
  piece(0x302b27,0,.391,0,.545,.036,.545,0,0,rod);
  piece(0x29252a,0,.504,0,.634,.396,.634,0,0,round);
  piece(0x423739,0,.648,0,.53,.104,.53,0,0,rod);
  piece(0xb99762,0,.696,0,.558,.024,.558,0,0,rod);
  piece(0xc37432,0,.709,0,.49,.008,.49,0,0,rod);
  for(const side of [-1,1])piece(0x373131,side*.316,.584,0,.17,.039,.072);
  world.household.outdoor(place([9,-18],"Communal hearth"));
  building=false;
  const planks = [];
  for (let j = 0; j < 4; j++) {
    piece(wood, 0, 0.13, 0, 1.7, 0.21, 0.5);
    planks.push(place([-182, -150 + j * 0.54], "Crossing"));
  }
  for (let j = 0; j < 3; j++) {
    const basket=placeModel([-63+j,-64],"Seed grain",doko(1,800+j*29));basket.rotation.y=j*.45;
  }
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.18),
    new T.MeshBasicMaterial({ color: 0xffda80 }),
  );
  scene.add(marker);
  const glow = Array.from({ length: 9 }, () => {
    const a = marker.clone();
    scene.add(a);
    return a;
  });
  // Keep the occasional visitor outside the persistent resident roster.
  const healer=new T.Group();
  healer.name="Village jhakri";
  healer.visible=false;
  scene.add(healer);
  let animateHealer;
  const visit=forestVisits(world,audio),puja=world.puja=villagePuja(world,ui,audio);
  let t = 0,
    beat = 0,
    path = [],
    prev = "";
  function move(obj, [x, z], lift = 0) {
    obj.position.set(x, world.heightAt(x, z) + lift, z);
  }
  return (dt, p, s, o, weather, hour, az=0) => {
    t += dt;
    const step = s.step;
    if(s.stage>=1&&!ui.knows?.("Aama"))ui.meet?.("Aama");
    const fest = s.stage >= 11;
    for (const obj of objects) {
      const { x, z } = obj.position;
      const distance=Math.hypot(x-p.x,z-p.z);obj.visible=distance<150;
      if(obj.visible){obj.position.y=world.heightAt(x,z);obj.setHarvestLOD?.(distance);}
    }
    planks.forEach((a) => (a.visible &&= s.stage >= 8));
    bag.visible &&= step === "bag";
    flood.visible=s.stage<4||ui.menuReplay;
    world.floodRepairs.update(s,hour,weather);
    for(const stain of flood.userData.stains)stain.visible=s.stage<10||ui.menuReplay;
    dhan.visible = step === "choice" || s.rescue === true;
    if (s.rescue && !dhan.userData.retiring) ui.relocateNpc?.(dhan, [13, -19]);
    family.visible = step === "rescue" || s.stage >= 10;
    if (s.stage >= 10 && !family.userData.retiring) ui.relocateNpc?.(family, [6, -20]);
    log.visible &&= s.stage < 9 && step !== "plant";
    pool.visible &&= !log.visible;
    trees.forEach((a) => (a.visible &&= s.stage >= 9));

    marker.visible =
      !!o.target && o.distance < 84 && !ui.cinematic && !ui.photo && !ui.chore?.woodWater && !(step==="bag"&&(o.distance<3.5||ui.chore?.satchel));
    if (marker.visible) {
      move(marker, o.target, 2.3 + 0.16 * Math.sin(t * 2));
      marker.position.y = Math.max(marker.position.y, 2.2);
      marker.rotation.y = t;
    }
    const dark = s.stage === 4 && hour >= 17 && weather > 0.25;
    glow.forEach((a, i) => {
      a.visible = dark;
      if (dark)
        (move(
          a,
          [o.target[0] + Math.sin(i * 8) * 4, o.target[1] + i * 1.25],
          1 + Math.sin(t + i) * 0.47,
        ),
          a.scale.setScalar(0.26));
    });
    world.drumCue=null;
    const storyDrum=dark&&Math.hypot(p.x-o.target[0],p.z-o.target[1])<36;
    const quiet=ui.cinematic||ui.titleOpen||ui.npcSpeech?.speaker||ui.chore||ui.boat?.aboard||ui.combat?.threat;
    if (storyDrum && !quiet && dt>0 && (beat -= dt) <= 0) {
      if(audio.drum()!==false)world.drumCue={x:o.target[0],z:o.target[1]};
      beat = 5+Math.random()*7;
    }
    const scripted=step==="listen"||(step==="landing"&&weather>.4)||!!ui.vision;
    const town=hero&&puja.update(dt,p,hour,az,weather,scripted||storyDrum||ui.cinematic||ui.titleOpen||ui.menuReplay||ui.chore?.kind==="bed"||ui.combat?.threat||step==="dance");
    const forest=visit(dt,p,hour,az,quiet||scripted||storyDrum||town);
    world.forestFigure=forest||scripted?spirit:null;
    healer.visible=!!town;
    if(town){
      move(healer,[town.x,town.z]);
      healer.rotation.y=town.yaw;
      healer.userData.drumPose=town.pose;
      healer.userData.forestFade=town.fade;
      animateHealer??=villagerRig(hero,healer,17,healer.name);
      animateHealer(dt,t,1.1*town.pose.leave);
    }
    const glimpse=forest;
    spirit.visible=scripted||!!glimpse;
    spirit.userData.forestFade=glimpse?.fade??1;
    spirit.userData.drumPose=glimpse?.pose;
    if(glimpse){
      move(spirit,[glimpse.x,glimpse.z]);
      spirit.rotation.y=glimpse.yaw;
    }else if (scripted)
      move(
        spirit,
        ui.vision ? ridge : step === "landing" ? [-219, -240] : [-155, -300],
      );
    baje.visible =
      step === "harka" || step === "escort" || step === "rebuild" || fest;
    if (step === "escort") {
      if (
        prev !== step ||
        ui.restartEscort ||
        Math.hypot(
          p.x - (path.at(-1) || baje.position).x,
          p.z - (path.at(-1) || baje.position).z,
        ) > 20
      ) {
        ui.restartEscort = false;
        path = [];
        if (Math.hypot(p.x - baje.position.x, p.z - baje.position.z) > 12)
          move(baje, [p.x + 2, p.z]);
      }
      const q = path.at(-1) || baje.position;
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.65) path.push(p.clone());
      const v = baje.position;
      ui.gap = Math.hypot(v.x - p.x, v.z - p.z);
      if (path.length && ui.gap > 1.8) {
        const { x, z } = path[0],
          a = Math.atan2(x - v.x, z - v.z),
          d = Math.min(dt * 3.4, Math.hypot(x - v.x, z - v.z));
        baje.rotation.y = a;
        baje.rotation.z = 0.045 * Math.sin(t * 9);
        move(
          baje,
          [v.x + Math.sin(a) * d, v.z + Math.cos(a) * d],
          Math.abs(Math.sin(t * 9)) * 0.055,
        );
        if (Math.hypot(x - v.x, z - v.z) < 0.15) path.shift();
      }
    } else if ((fest || step === "rebuild") && !baje.userData.retiring) ui.relocateNpc?.(baje, [7, -22]);
    circle.forEach((a, i) => {
      a.visible = fest && Math.hypot(p.x - 9, p.z + 21) < 80;
      if (a.visible) {
        const r = (i * Math.PI) / 4 + t * 0.29;
        move(
          a,
          [9 + Math.sin(r) * 3.7, -21 + Math.cos(r) * 3.7],
          0.08 * Math.abs(Math.sin(t * 3)),
        );
        a.rotation.y = r + Math.PI;
        a.rotation.z = 0.09 * Math.sin(t * 3 + i * 0.4);
      }
    });
    world.shrine.update(dt,p,hour,weather);
    const fastNight=ui.chore?.kind==="bed"&&ui.chore.untilDawn>0&&!ui.chore.exiting;
    const rounds=fastNight?6:1;world.household.setPlayer(p,ui.chore?.kind!=="bed");
    for(let j=0;j<rounds;j++)world.farm?.update(dt,p,hour,weather);
    world.courtyardCooking=false;
    for(let j=0;j<rounds;j++){tick(dt,p,s,hour,weather,o,j===rounds-1?dt*rounds:0);updateDoors(dt,p);}
    world.household.update(dt,p);
    prev = step;
  };
}
