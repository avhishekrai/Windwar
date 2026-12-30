import * as T from "three";
import {watchScene} from "./performance.js";
// Keep a fixed number of unshadowed point-light shader slots. Fire, lamp and
// torch visibility otherwise changes NUM_POINT_LIGHTS and recompiles the
// majority of the world materials during ordinary village movement.
export function stablePointLights(scene,count=4){
 const slots=Array.from({length:count},()=>{const l=new T.PointLight(0xffffff,0,1,2);scene.add(l);return l;});
 const pool=new Set(slots),sources=new Set(),position=new T.Vector3(),eye=new T.Vector3();
 watchScene(scene,o=>{if(o.isPointLight&&!o.castShadow&&!pool.has(o)){o.layers.set(31);sources.add(o);}});
 function attachedVisible(o){for(let n=o;n;n=n.parent){if(!n.visible)return false;if(n===scene)return true;}return false;}
 return {slots,sync(camera){
   camera.getWorldPosition(eye);
   const active=[];
   for(const l of sources){
     if(!l.parent){sources.delete(l);continue;}
     if(l.intensity<=.001||!attachedVisible(l))continue;
     l.getWorldPosition(position);
     const dist=position.distanceTo(eye),range=l.distance||100;
     if(dist>range+36)continue;
     active.push({l,p:position.clone(),score:dist/(range+2)});
   }
   active.sort((a,b)=>a.score-b.score);
   for(let i=0;i<slots.length;i++){
     const slot=slots[i],a=active[i];
     if(!a){slot.intensity=0;continue;}
     slot.position.copy(a.p);slot.color.copy(a.l.color);slot.intensity=a.l.intensity;
     slot.distance=a.l.distance;slot.decay=a.l.decay;
   }
 }};
}
