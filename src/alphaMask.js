import * as T from "three";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function maskCoverage(data,cutoff){
  let pass=0;for(let i=3;i<data.length;i+=4)if(data[i]>=cutoff*255)pass++;
  return pass/(data.length/4);
}
function bleedEdges(data,w,h){
  // Extend neighboring opaque colors under transparent pixels, preventing
  // dark/white fringes when the texture is bilinearly filtered.
  const source=data.slice();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4;if(source[k+3])continue;
    let r=0,g=0,b=0,sum=0;
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;
      const j=(ny*w+nx)*4,a=source[j+3];if(!a)continue;
      r+=source[j]*a;g+=source[j+1]*a;b+=source[j+2]*a;sum+=a;
    }
    if(sum){data[k]=r/sum;data[k+1]=g/sum;data[k+2]=b/sum;}
  }
}
export function maskMipmaps(rgba,width,height,cutoff=.38){
  let w=width,h=height,raw=new Uint8Array(rgba),levels=[];
  const target=maskCoverage(raw,cutoff);
  while(true){
    const pixels=raw.slice();
    if(levels.length&&w*h>=16&&target>0&&target<1){
      // Coverage is estimated from a 256-bin histogram. Limited gain retains
      // narrow twigs at distance without turning a sparse card into a rectangle.
      const hist=new Uint32Array(256);
      for(let i=3;i<raw.length;i+=4)hist[raw[i]]++;
      const threshold=Math.ceil(cutoff*255),want=Math.round(target*w*h);
      let kept=0;for(let i=threshold;i<256;i++)kept+=hist[i];
      if(kept<want){
        // Find the highest lower alpha bin that restores coverage, using
        // deterministic texel dithering for equal-alpha thin needles.
        let boundary=threshold-1,above=kept;
        while(boundary>=Math.ceil(threshold/2.65)&&above+hist[boundary]<want){
          above+=hist[boundary];boundary--;
        }
        const minBin=Math.ceil(threshold/2.65);
        boundary=Math.max(minBin,boundary);
        const gain=Math.min(2.65,threshold/boundary);
        const fraction=hist[boundary]?clamp((want-above)/hist[boundary],0,1):1;
        let carry=.5;
        for(let i=3;i<pixels.length;i+=4){
          const a=raw[i];let v=Math.min(255,Math.round(a*gain));
          if(a===boundary&&fraction<1){
            carry+=fraction;
            const pass=carry>=1;if(pass)carry-=1;
            v=pass?Math.min(255,threshold+12):Math.max(0,threshold-12);
          }
          pixels[i]=v;
        }
      }
    }
    bleedEdges(pixels,w,h);
    levels.push({data:pixels,width:w,height:h});
    if(w===1&&h===1)break;
    const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),next=new Uint8Array(nw*nh*4);
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
      let a=0,r=0,g=0,b=0,n=0;
      for(let sy=Math.floor(y*h/nh);sy<Math.floor((y+1)*h/nh);sy++)for(let sx=Math.floor(x*w/nw);sx<Math.floor((x+1)*w/nw);sx++){
        const j=(sy*w+sx)*4,al=raw[j+3];a+=al;r+=raw[j]*al;g+=raw[j+1]*al;b+=raw[j+2]*al;n++;
      }
      const k=(y*nw+x)*4;
      if(a){next[k]=Math.round(r/a);next[k+1]=Math.round(g/a);next[k+2]=Math.round(b/a);}
      next[k+3]=Math.round(a/n);
    }
    raw=next;w=nw;h=nh;
  }
  return levels;
}
export function maskedDataTexture(rgba,w,h,cutoff){
  const mipmaps=maskMipmaps(rgba,w,h,cutoff);
  const tex=new T.DataTexture(mipmaps[0].data,w,h);
  tex.mipmaps=mipmaps;tex.generateMipmaps=false;
  tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.anisotropy=4;tex.needsUpdate=true;
  tex.userData.coverageMask=true;
  return tex;
}
const cached=new WeakMap();
export function prepareMaskTexture(texture,cutoff){
  if(!texture?.image||texture.userData.coverageMask)return texture;
  const old=cached.get(texture);if(old?.cutoff===cutoff)return old.mask;
  const img=texture.image,w=img.width,h=img.height;
  if(!w||!h)return texture;
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx?.getImageData||!ctx.drawImage)return texture;
  ctx.drawImage(img,0,0,w,h);
  const bytes=ctx.getImageData(0,0,w,h).data,rgba=new Uint8Array(bytes.length);
  for(let y=0;y<h;y++){
    const sy=texture.flipY?h-1-y:y;
    rgba.set(bytes.subarray(sy*w*4,(sy+1)*w*4),y*w*4);
  }
  const mask=maskedDataTexture(rgba,w,h,cutoff);
  mask.colorSpace=texture.colorSpace;mask.wrapS=texture.wrapS;mask.wrapT=texture.wrapT;
  mask.channel=texture.channel;mask.offset.copy(texture.offset);mask.repeat.copy(texture.repeat);
  mask.center.copy(texture.center);mask.rotation=texture.rotation;
  mask.matrixAutoUpdate=texture.matrixAutoUpdate;mask.matrix.copy(texture.matrix);
  mask.name=texture.name+" coverage mask";mask.anisotropy=texture.anisotropy||4;
  cached.set(texture,{cutoff,mask});return mask;
}
export function cutoutMaterial(material,cutoff){
  material.map=prepareMaskTexture(material.map,cutoff);
  material.alphaTest=cutoff;material.transparent=false;material.depthWrite=true;
  return material;
}
// Single masked grass blade; the existing triangle count/instance budget remains.
export function grassMask(size=64){
  const w=size,h=size*2,rgba=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h;
    const center=.5+.06*Math.sin(v*7)*(1-v);
    const width=.43*(1-v)*(.93+.07*Math.sin(v*28));
    const edge=width-Math.abs(u-center);
    const a=clamp(edge*w*1.35+.5,0,1);
    const vein=Math.exp(-Math.pow((u-center)*25,2));
    const light=clamp(.79+.13*v+.065*vein+.045*Math.sin(v*53+u*14),.65,1);
    const k=(y*w+x)*4;rgba.set([light*255,light*255,light*246,a*255],k);
  }
  return maskedDataTexture(rgba,w,h,.4);
}
