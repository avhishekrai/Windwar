import * as T from "three";
import {noise,mix,smooth} from "./land.js";

// A seamless RG vector map: direction in R/G, local phase in B.
export function flowMap(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=2*Math.PI*x/size, v=2*Math.PI*y/size;
    const dx=.43*Math.sin(v+Math.cos(u)) + .22*Math.cos(u*2-v);
    const dz=.42*Math.cos(u-Math.sin(v)) + .24*Math.sin(v*2+u) + .22;
    const k=(y*size+x)*4;
    data[k]=Math.round(127.5*(1+dx));
    data[k+1]=Math.round(127.5*(1+dz));
    data[k+2]=Math.round(127.5*(1+Math.sin(u+v)));
    data[k+3]=255;
  }
  const t=new T.DataTexture(data,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearFilter;
  t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

// Independent procedural height map for the actual vertex displacement of rocks.
export function displacementMap(size = 128) {
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/size*12, v=y/size*12;
    // Blend both sides of the procedural map so wrapped UVs do not split a rock.
    const a=smooth(0,12,u), b=smooth(0,12,v);
    const sample=(scale)=>mix(mix(noise(u,v,scale),noise(u-12,v,scale),a),mix(noise(u,v-12,scale),noise(u-12,v-12,scale),a),b);
    const pole=smooth(0,.7,v)*smooth(12,11.3,v);
    const h=T.MathUtils.clamp(.5+(sample(2.4)*.72+sample(.56)*.24)*pole,0,1);
    const k=(y*size+x)*4, c=Math.round(255*h);
    data.set([c,c,c,255],k);
  }
  const t=new T.DataTexture(data,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
