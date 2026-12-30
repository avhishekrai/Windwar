import * as T from "three";
import {hash,smooth} from "./land.js";
let cache;
const mod=(x,n)=>(x%n+n)%n;
// Original procedural emissive mask: only hot fissures glow, never the
// entire charcoal rock. Wrapped cellular distances make the surface seamless.
export function hotCrackMap(n=96){
 const bytes=new Uint8Array(n*n*4),cells=9;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n*cells+.16*Math.sin(y/n*Math.PI*8),v=y/n*cells+.13*Math.cos(x/n*Math.PI*6);
   const ix=Math.floor(u),iy=Math.floor(v);
   let first=9,second=9,tone=0;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     const i=ix+dx,j=iy+dz,a=mod(i,cells),b=mod(j,cells);
     const d=Math.hypot(u-i-.15-.7*hash(a+52,b+33),v-j-.15-.7*hash(a+93,b+18));
     if(d<first){second=first;first=d;tone=hash(a+17,b+17);}
     else if(d<second)second=d;
   }
   const crack=1-smooth(.022,.12,second-first);
   const heat=crack*(.45+.55*tone)*(.77+.23*hash(x,y));
   const k=(y*n+x)*4,c=Math.round(255*heat);
   bytes.set([c,c,c,255],k);
 }
 const map=new T.DataTexture(bytes,n,n);map.colorSpace=T.NoColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;map.name="Procedural charcoal emissive fissures";return map;
}
export function emberMaterial(){
 cache??=hotCrackMap();
 const material=new T.MeshStandardMaterial({color:0x2c1710,emissive:0xff6020,emissiveMap:cache,emissiveIntensity:0,roughness:1});
 material.userData.emissiveSource="charcoal";return material;
}
export function emberIntensity(time,lit){return lit?3.6+.75*Math.sin(time*9.7):0;}
