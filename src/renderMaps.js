import * as T from "three";
import {noise} from "./land.js";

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
    const h=T.MathUtils.clamp(.5+noise(u,v,2.4)*.56+noise(u,v,.56)*.18,0,1);
    const k=(y*size+x)*4, c=Math.round(255*h);
    data.set([c,c,c,255],k);
  }
  const t=new T.DataTexture(data,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
