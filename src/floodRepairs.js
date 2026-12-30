import * as T from "three";
import {houseGeometry,houseMaterial,surfaceUV} from "./houseMaterials.js";
import {random} from "./land.js";
const V=T.Vector3;
export const repairOwners=Object.freeze({Tara:"Nawang",Bir:"Lakpa",Maya:"Maya"});
export function takeDamagedParts(owner,parts){
 if(!repairOwners[owner])return {sound:parts,removed:[]};
 const sound=[],removed=[];
 for(const g of parts){
  const a=g.userData.floodPart;
  // Flood and wind snapped the window lattice and several outer veranda
  // balusters. Keep the structural posts, roof, wall and handrail intact.
  const window=a&&a.z>1.60&&a.z<1.64&&a.x>.95&&a.x<1.87&&
    ((a.h===.845&&Math.round((a.x-1.41)/.112)%2!==0)||(a.h===.023&&a.y>1.46&&a.y<1.74));
  const railing=a&&Math.abs(a.z-3.06)<.001&&a.h===.68&&Math.round((a.x+4.39)/.19)%3!==0;
  (window||railing?removed:sound).push(g);
 }
 return {sound,removed};
}
function colored(g,color,kind,w,h,d,seed){
 surfaceUV(g,kind,w,h,d,seed);
 const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3);
 for(let i=0;i<a.length;i+=3)c.toArray(a,i);
 g.setAttribute("color",new T.BufferAttribute(a,3));return g;
}
function patchShape(seed,x,y,z,w,h){
 const r=random(seed),outline=new T.Shape(),count=19;
 for(let i=0;i<count;i++){const a=i/count*Math.PI*2,k=.78+r()*.25;const xx=Math.cos(a)*w*k*.5,yy=Math.sin(a)*h*k*.5;if(i)outline.lineTo(xx,yy);else outline.moveTo(xx,yy);}
 outline.closePath();
 const g=new T.ShapeGeometry(outline),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.9+.5,uv.getY(i)*.9+.5);
 g.translate(x,y,z);const col=new T.Color(0xfff2de),rgb=new Float32Array(g.attributes.position.count*3);
 for(let i=0;i<rgb.length;i+=3)col.toArray(rgb,i);
 g.setAttribute("color",new T.BufferAttribute(rgb,3));return g;
}
// Local deformation is confined to window screens and exterior plaster.
// A family's home stays safe and collision/roof bounds remain unchanged.
export function damagedHome(d,removed){
 if(!removed.length)return null;
 const root=new T.Group();root.name=d.owner+" flood repair site";d.house.add(root);
 const restored=new T.Mesh(houseGeometry(removed),houseMaterial());restored.name="Restored lattice and balusters";restored.castShadow=restored.receiveShadow=true;d.house.add(restored);
 const debris=[],newTimber=[];
 let n=0;
 function board(x,y,z,w,h,depth,roll=0,yaw=0,replacement=false,color=0xb98d5b){
  const g=colored(new T.BoxGeometry(w,h,depth),color,"wood",w,h,depth,n++);
  g.rotateZ(roll).rotateY(yaw).translate(x,y,z);(replacement?newTimber:debris).push(g);
 }
 // Broken wood remains attached at one end; the missing geometry is real.
 board(1.05,1.57,1.75,.042,.77,.065,-.37,0,false,0x8b6548);
 board(1.69,1.66,1.77,.037,.55,.059,.56,0,false,0x8b6548);
 board(1.50,1.20,1.885,1.04,.14,.065,.11,0,false,0xc3a06d);
 board(1.40,1.50,1.92,.96,.15,.07,-.16,0,true,0xe2b98a);
 board(1.42,1.76,1.92,1.04,.16,.07,.04,0,true,0xe2b98a);
 board(-3.92,.59,3.085,.075,.65,.082,-.48,0,false,0x79553a);
 board(-3.18,.45,3.11,1.45,.12,.08,.16,0,false,0xbb976e);
 // Spare planks and a torn shutter stacked against the base, not the doorway.
 for(let i=0;i<4;i++)board(1.67,.13+i*.065,2.00,.97,.05,.17,.02*i,0,false,0xcfaa7b);
 const dirty=new T.Mesh(houseGeometry(debris),houseMaterial());dirty.name="Broken window and scattered shutters";dirty.castShadow=dirty.receiveShadow=true;root.add(dirty);
 const fresh=new T.Mesh(houseGeometry(newTimber),houseMaterial());fresh.name="Replacement timber";fresh.castShadow=fresh.receiveShadow=true;root.add(fresh);
 const patchMat=new T.MeshStandardMaterial({color:0xe0cfb2,vertexColors:true,map:houseMaterial()[2].map,normalMap:houseMaterial()[2].normalMap,roughness:.91});
 const patch=new T.Mesh(patchShape(203+d.x,1.57,.71,1.758,1.22,.77),patchMat);
 patch.name="Spalled plaster exposing masonry";patch.receiveShadow=true;root.add(patch);
 const cracks=new T.Group();root.add(cracks);cracks.name="Cracked plaster";
 const crackMat=new T.MeshStandardMaterial({color:0x463b32,roughness:1});
 for(const [x,y] of [[1.97,.92],[1.13,.56],[1.76,.43]]){
  const pts=[new V(x-.18,y+.27,1.762),new V(x-.09,y+.12,1.762),new V(x+.025,y+.06,1.762),new V(x,y-.09,1.762),new V(x+.13,y-.17,1.762)];
  cracks.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.007,3,false),crackMat));
 }
 const site={owner:d.owner,worker:repairOwners[d.owner],door:d,root,restored,dirty,fresh,patch,cracks};
 // Nail on the wooden repair strap, above the low damaged plaster.
 site.position=new V(d.x+1.43,d.house.position.y,d.z+2.58);
 site.contact=new V(d.x+1.43,d.house.position.y+1.27,d.z+1.924);
 site.phase=-1;return site;
}
export function floodRepairSystem(world,sites,audio,ui){
 const byWorker=new Map(sites.filter(Boolean).map(s=>[s.worker,s]));let placed=false;
 const api={sites:[...byWorker.values()],stage:0,active:new Set(),
  update(s,hour,weather){
   api.active.clear();
   api.stage=ui.menuReplay?0:s.stage;
   for(const site of api.sites){
    const repaired=api.stage>=3;
    site.root.visible=!repaired;site.restored.visible=repaired;
    // Progress is tied to the story rather than wall-clock time or FPS.
    site.fresh.visible=api.stage>=1;
    site.position.y=world.heightAt(site.position.x,site.position.z);
    site.contact.y=site.door.house.position.y+1.27;
    // Homecoming starts with the recovery crew already at work, instead of
    // waiting for them to walk across the village after the camera arrives.
    if(!placed&&hour!=null&&s.stage<3&&hour>=7&&hour<17.7&&weather<.68){const npc=world.scene.getObjectByName(site.worker);if(npc){npc.position.copy(site.position);npc.rotation.y=Math.PI;}}
   }
   if(hour!=null)placed=true;
  },
  assignment(a,s,hour,weather){
   const site=byWorker.get(a.name),b=a.brain;
   if(!site||s.stage>=3||hour<7||hour>=17.7||weather>.68||b.danger||a.indoor||a.bedRoute||a.route||
     ["flee","sleep","shelter","quest","meal","rest","worship"].includes(b.goal)||a.farmDuty)return null;
   return site;
  },
  worked(site,actor,phase,player){
   api.active.add(site.worker);
   if(site.phase===phase)return;site.phase=phase;
   if(phase>=0&&Math.hypot(actor.x-player.x,actor.z-player.z)<9&&!ui.cinematic&&!ui.photo)audio?.impact?.("hammer",{x:actor.x,y:actor.y,z:actor.z});
  }
 };
 api.update({stage:0});return api;
}
