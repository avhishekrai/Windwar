import * as T from "three";
import {wind,windDirection,rainStrength} from "./weatherUniforms.js";

const N=40, clamp=T.MathUtils.clamp, TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const frac=x=>x-Math.floor(x);
function hash(x,y,seed){return frac(Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453123);}
function noise(x,y,seed){
 const i=Math.floor(x),j=Math.floor(y),dx=frac(x),dy=frac(y),u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
 return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v);
}
function fbm(x,y,seed){return .57*noise(x,y,seed)+.29*noise(x*2.07+13,y*2.07-2,seed)+.14*noise(x*4.11-5,y*4.11+7,seed);}
let atlas;
function smokeAtlas(){
 if(atlas)return atlas;
 const side=64,n=side*2,data=new Uint8Array(n*n*4);
 // Four seeded, low-frequency density clouds, soft silhouette and internal
 // billows. Texture is small and generated once, no per-frame noise cost.
 for(let k=0;k<4;k++)for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const x=(i+.5)/side*2-1,y=(j+.5)/side*2-1,f=fbm(x*2.5+7,y*2.5-3,k+9);
   const radius=Math.hypot(x,y*.88),outer=1-smooth(.29,.99,radius+(f-.5)*.20);
   const cloud=smooth(.20,.70,fbm(x*3.6-4,y*3.6+5,k+2));
   const dens=outer*(.33+cloud*.67)*(1-smooth(.75,1,Math.max(Math.abs(x),Math.abs(y))));
   const shade=.48+.50*fbm(x*2.8+11,y*2.8-3,k+5);
   const p=((j+Math.floor(k/2)*side)*n+i+(k%2)*side)*4;
   data[p]=data[p+1]=data[p+2]=Math.round(255*shade);data[p+3]=Math.round(dens*255);
 }
 atlas=new T.DataTexture(data,n,n);atlas.minFilter=T.LinearFilter;atlas.magFilter=T.LinearFilter;
 atlas.generateMipmaps=false;atlas.needsUpdate=true;return atlas;
}
export function createCampSmoke(scene,root){
 const geo=new T.InstancedBufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 geo.setIndex([0,1,2,2,1,3]);
 const centers=new T.InstancedBufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage);
 const looks=new T.InstancedBufferAttribute(new Float32Array(N*4),4).setUsage(T.DynamicDrawUsage);
 const ages=new T.InstancedBufferAttribute(new Float32Array(N),1).setUsage(T.DynamicDrawUsage);
 geo.setAttribute("puffCenter",centers);geo.setAttribute("puffLook",looks);geo.setAttribute("puffAge",ages);
 geo.instanceCount=0;geo.boundingSphere=new T.Sphere(new T.Vector3(2,2,0),10);
 const material=new T.ShaderMaterial({
   transparent:true, depthTest:true,depthWrite:false,fog:true,toneMapped:true,side:T.DoubleSide,
   uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{densityMap:{value:null},lightLevel:{value:.8}}]),
   vertexShader:`attribute vec3 puffCenter;attribute vec4 puffLook;attribute float puffAge;
    varying vec2 smokeUV;varying float smokeAlpha,smokeAge,smokeCell;
    #include <fog_pars_vertex>
    void main(){
      vec4 mvPosition=modelViewMatrix*vec4(puffCenter,1.);
      float c=cos(puffLook.z),s=sin(puffLook.z);
      vec2 pos=position.xy;
      smokeUV=pos*.5+.5;
      mvPosition.xy+=mat2(c,s,-s,c)*vec2(pos.x,pos.y*1.13)*puffLook.x;
      smokeAlpha=puffLook.y*smoothstep(.24,.72,-mvPosition.z);
      smokeAge=puffAge;smokeCell=puffLook.w;
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader:`uniform sampler2D densityMap;uniform float lightLevel;
     varying vec2 smokeUV;varying float smokeAlpha,smokeAge,smokeCell;
     #include <fog_pars_fragment>
     void main(){
        vec2 cell=vec2(mod(smokeCell,2.),floor(smokeCell*.5));
        vec2 uv=(cell+(smokeUV*.969+.0155))*.5;
        vec4 cloud=texture2D(densityMap,uv);
        vec3 gray=vec3(.32,.32,.305)*(.69+.59*cloud.r)*lightLevel;
        // Soft warm light from the flames near the source, fading into cooler gray.
        vec3 warmth=vec3(.18,.071,.016)*(1.-smoothstep(0.,.36,smokeAge));
        float alpha=cloud.a*smokeAlpha;
        if(alpha<.002)discard;
        gl_FragColor=vec4(gray+warmth,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
     }`
 });
 material.uniforms.densityMap.value=smokeAtlas();
 const obj=new T.Mesh(geo,material);obj.name="Soft rolling campfire smoke";obj.visible=false;obj.castShadow=false;obj.receiveShadow=false;
 root.add(obj);
 const puffs=Array.from({length:N},()=>({age:10,life:0}));
 let last=0,credit=0,cursor=0,serial=0;
 function spawn(){
   const i=serial++,r=k=>hash(i,k,53),p=puffs[cursor++%N],a=r(1)*TAU,dist=.06+r(2)*.13;
   Object.assign(p,{age:0,life:3.5+1.35*r(3),x:Math.cos(a)*dist,y:.29+r(4)*.12,z:Math.sin(a)*dist,
     lift:.58+r(5)*.27,phase:r(6)*TAU,rot:(r(7)-.5)*TAU,spin:(r(8)-.5)*.38,base:.12+r(9)*.07,
     scale:.115+r(10)*.07,opacity:.18+r(11)*.12,cell:Math.floor(r(12)*4)});
 }
 function update(time,lit,cooking=false){
   const dt=clamp(time-last,0,.2);last=time;
   if(lit){
     credit+=dt*(6.6+(cooking?.45:0)+rainStrength.value*.7);
     while(credit>=1){credit--;spawn();}
   }else credit=0;
   let k=0;
   for(const p of puffs){
     p.age+=dt;
     if(p.age>=p.life)continue;
     const a=p.age,t=a/p.life;
     const gust=.85+.21*Math.sin(time*.61)+.13*Math.sin(time*1.28);
     // Slow buoyant ascent and spreading eddies that drift with the game's wind.
     p.x+=dt*(windDirection.value.x*(.09+.42*wind.value*gust)*smooth(0,1,a)+Math.sin(a*1.7+p.phase)*(.055+.095*t));
     p.z+=dt*(windDirection.value.y*(.09+.42*wind.value*gust)*smooth(0,1,a)+Math.cos(a*1.4+p.phase)*(.065+.12*t));
     p.y+=dt*p.lift*(.86+.14*Math.sin(a*1.7+p.phase));
     const radius=p.base+a*p.scale*(.84+.19*wind.value);
     const opacity=p.opacity*smooth(0,.25,a)*(1-smooth(.13,1,t))*(1+.24*rainStrength.value);
     centers.setXYZ(k,p.x,p.y,p.z);looks.setXYZW(k,radius,opacity,p.rot+a*p.spin,p.cell);ages.setX(k,t);k++;
   }
   geo.instanceCount=k;obj.visible=k>0;
   if(k){centers.needsUpdate=true;looks.needsUpdate=true;ages.needsUpdate=true;}
   const f=scene.fog?.color;
   material.uniforms.lightLevel.value=f?clamp(.34+(f.r*.2126+f.g*.7152+f.b*.0722)*.94,.36,1):.88;
 }
 return {object:obj,update};
}
