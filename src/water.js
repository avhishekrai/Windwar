import * as T from "three";
import {whiteveil,impactGLSL} from "./waterfallImpact.js";
import {impactSpray} from "./impactSpray.js";
import { Water } from "three/addons/objects/Water.js";
import {createPlanarReflection,reflectionGLSL} from "./planarReflection.js";
import { flowMap } from "./renderMaps.js";
import {createWorldFlow,worldFlowGLSL} from "./worldFlow.js";
import { incrementalDepth } from "./performance.js";
import { createBoatWake, waterGrid } from "./boatWake.js";
import { grain, player, clock, wetness, rainStrength } from "./material.js";
import { createSierraSurface,sierraUniforms,sierraCommonGLSL,sierraSlopeGLSL,clearWaterGLSL } from "./sierraSurface.js";
export function waters(scene, sun, q, world, renderer) {
  const surface=createSierraSurface(renderer,q,world,sun);
  world.waterSurface=surface;
  // Water supplies its shader, while the dedicated planar renderer owns the mirror target.
  const wakeFx = createBoatWake(q === 0 ? 16 : 28, q === 0 ? 60 : 120);
  const water = new Water(waterGrid(5200,[96,112,128,144][q]), {
    textureWidth: 1,
    textureHeight: 1,
    waterNormals: grain(true),
    sunDirection: sun,
    waterColor: 0x127080,
    alpha: 0.97,
    side: T.DoubleSide,
    distortionScale: 3.4,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  const m = water.material;
  const planar=createPlanarReflection(q,water,renderer,scene);
  world.planarReflection=planar;
  m.uniforms.mirrorSampler.value=planar.target.texture;
  m.uniforms.textureMatrix.value=planar.textureMatrix;
  m.uniforms.eye.value=planar.eye;
  m.uniforms.planarTexel={value:planar.texel};
  m.uniforms.planarValid={value:0};
  Object.assign(m.uniforms,sierraUniforms);
  const N = 192,
    depths = new Uint8Array(N * N),
    depth = new T.DataTexture(depths, N, N, T.RedFormat);
  depth.minFilter = depth.magFilter = T.LinearFilter;
  const origin = new T.Vector2(1e6, 1e6);
  const updateDepth = incrementalDepth(N, 16);
  const sampleHeight = (x,z) => world.heightAt(x,z);
  m.uniforms.bottom = { value: depth };
  m.uniforms.flowMap = { value: flowMap() };
  const currentField=createWorldFlow();world.flowField=currentField;
  m.uniforms.worldFlow={value:currentField.texture};m.uniforms.worldFlowReady={value:0};
  m.uniforms.origin = { value: origin };
  m.uniforms.fallsOrigin={value:whiteveil};
  m.uniforms.fallsGrain={value:grain()};
  m.uniforms.time = clock;
  m.uniforms.hiker = player;
  m.uniforms.hull = { value: new T.Vector4() };
  m.uniforms.rowSpeed = { value: 0 };
  m.uniforms.rowDirection = { value: 1 };
  m.uniforms.boatRipples = { value: wakeFx.ripples };
  m.defines = { ...(m.defines || {}), BOAT_RIPPLES: wakeFx.ripples.length, PLANAR_SOFT_FILTER:q>=2?1:0, ...(surface.economy?{SIERRA_ECONOMY:1}:{}) };
  const entries = [new T.Vector3(0, 0, -30), new T.Vector3(0, 0, -30)];
  m.uniforms.entries = { value: entries };
  m.uniforms.swimming = { value: 0 };
  m.uniforms.heading = { value: new T.Vector2() };
  const lastHeight = [-1, -1],
    hand = new T.Vector3();
  m.uniforms.rainfall = wetness;
  m.uniforms.rainImpact = rainStrength;
  m.uniforms.size.value = 3.5;
  m.vertexShader = m.vertexShader
    .replace("void main()", "uniform float time;uniform sampler2D bottom;uniform vec2 origin;\n"+sierraCommonGLSL+"\nvoid main()")
    .replace(
      "mirrorCoord = modelMatrix * vec4( position, 1.0 );",
      `vec3 wave=position;
vec2 st=vec2(position.x,-position.y)+modelMatrix[3].xz;
vec2 bedUV=(st-origin)/192.+.5;
float column=mix(texture2D(bottom,bedUV).r,1.,smoothstep(.41,.5,max(abs(bedUV.x-.5),abs(bedUV.y-.5))));
wave.z+=sierraDisplacement(st,column);
vSierraCross=sierraCross(st).xy;

#ifdef SIERRA_ECONOMY
vec2 orbital=vSierraCross*sierraShore(column)*sierraForce*.055;
#else
vec2 orbital=(texture2D(sierraSlope,st/26.4).rg-.5)*sierraShore(column)*sierraForce*.095;
#endif
wave.x-=orbital.x; wave.y+=orbital.y;
mirrorCoord=modelMatrix*vec4(wave,1.);`,
    )
    .replace(
      "modelViewMatrix * vec4( position",
      "modelViewMatrix * vec4( wave",
    );
  m.fragmentShader =
    "uniform vec2 fallsOrigin;uniform sampler2D fallsGrain;uniform sampler2D flowMap;uniform vec4 hull;uniform float rowDirection;uniform vec4 boatRipples[BOAT_RIPPLES];uniform float rowSpeed;uniform float swimming;uniform vec2 heading;uniform vec3 entries[2];uniform sampler2D bottom;uniform vec2 origin;uniform vec3 hiker;uniform float rainfall,rainImpact;\n" +
    sierraCommonGLSL+sierraSlopeGLSL+clearWaterGLSL+reflectionGLSL+worldFlowGLSL+
    m.fragmentShader
      .replace(/vec4 getNoise\( vec2 uv \) \{[\s\S]*?\n\s*\}/, "vec4 getNoise(vec2 uv){return texture2D(normalSampler,uv/106.+time*vec2(.023,.017))*2.-1.;}")
      .replace("vec4 noise = getNoise( worldPosition.xz * size );", `vec2 opticalUV=(worldPosition.xz-origin)/192.+.5;
float opticalEdge=max(abs(opticalUV.x-.5),abs(opticalUV.y-.5));
float opticalColumn=mix(texture2D(bottom,opticalUV).r,1.,smoothstep(.41,.5,opticalEdge));
vec4 flowData=sampleWorldCurrent(worldPosition.xz,opticalUV,opticalColumn);
vec2 velocity=(flowData.rg*2.-1.)*maximumFlow;
vec2 advection=velocity/.17;
vec2 current=advection*size;
float phase=fract(time*.17+flowData.b);
float phaseB=fract(phase+.5);
vec2 pos=worldPosition.xz*size;
float blend=abs(phase*2.-1.);
vec4 noise=mix(getNoise(pos-current*phase),getNoise(pos-current*phaseB),blend);
vec2 spectrumSlope=sierraNormalSlope(worldPosition.xz,advection,phase,phaseB,blend,opticalColumn,distance(eye,worldPosition.xyz));`)
      .replace("vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );",
        "vec3 surfaceNormal = normalize(vec3(spectrumSlope.x+.09*noise.x,1.,spectrumSlope.y+.09*noise.y));")
      .replace(
        "vec3 worldToEye",
        `
vec2 boatDelta=worldPosition.xz-hull.xy;
float wake=0., boatFoam=0., rippleTone=0.;
// All boat effects decay to invisibility outside this local region.
if(dot(boatDelta,boatDelta)<2304.){
vec2 boatUV=vec2(dot(boatDelta,vec2(hull.w,-hull.z)),dot(boatDelta,hull.zw));
float bow=boatUV.y/2.18;
float halfWidth=(.02+.81*pow(max(0.,1.-bow*bow),.76))*(1.+bow*.075);
float wetWidth=halfWidth*sqrt(clamp((.29-.234*pow(abs(bow),4.))/ .29,0.,1.))*.765;
if(abs(bow)<1. && abs(boatUV.x)<wetWidth)discard;

float velocity=abs(rowSpeed);
float trail=boatUV.y*rowDirection;
float aft=max(0.,trail-1.35);
float wing=abs(abs(boatUV.x)-(.67+aft*.36));
float envelope=exp(-wing*wing/((.18+aft*.08)*(.18+aft*.08)))*exp(-aft*.16)*smoothstep(1.1,2.4,trail);
float crest=sin(aft*9.8-time*8.4+abs(boatUV.x)*2.4);
wake=velocity*envelope;
boatFoam=wake*(.24+.28*pow(max(0.,crest),4.));
rippleTone=wake*crest*.10;
vec2 sideAxis=vec2(hull.w,-hull.z);
vec2 forwardAxis=hull.zw;
surfaceNormal.xz+=wake*(sideAxis*sign(boatUV.x)*cos(aft*9.8-time*8.4)*.38+forwardAxis*crest*.18);
float hullDistance=max(0.,length(vec2(boatUV.x/.82,boatUV.y/2.18))-1.);
float hullRipple=sin(hullDistance*18.-time*5.6)*exp(-hullDistance*2.8)*.11;
surfaceNormal.xz+=boatDelta/max(.03,length(boatDelta))*hullRipple;
rippleTone+=hullRipple*.46;
if(length(boatDelta)<32.){
 for(int k=0;k<BOAT_RIPPLES;k++){
  vec4 ev=boatRipples[k];
  float age=time-ev.z;
  if(age>=0. && age<3.5 && ev.w>.01){
   vec2 from=worldPosition.xz-ev.xy;
   float d=length(from), front=d-age*1.55;
   float ring=exp(-age*.82-abs(front)*2.6)*ev.w;
   float wave=sin(front*18.);
   surfaceNormal.xz+=from/max(.025,d)*wave*ring*.44;
   rippleTone+=wave*ring*.15;
   boatFoam+=ring*pow(max(0.,cos(front*18.)),8.)*.19;
  }
 }
}

}
vec2 delta=worldPosition.xz-hiker.xz;
float radius=length(delta);
if(radius<20. && hiker.y<=.2) surfaceNormal.xz+=delta/max(radius,.01)*sin(radius*19.-time*8.)*.13*exp(-radius*.73);
float churn=0.;
if(radius<4.){
 for(int i=0;i<2;i++){
 float age=time-entries[i].z;
 vec2 h=worldPosition.xz-entries[i].xy;
 float d=length(h), wavefront=d-age*.78;
 float strength=exp(-age*2.5-abs(wavefront)*5.);
 surfaceNormal.xz+=h/max(d,.025)*strength*.57*sin(wavefront*34.);
 churn+=strength*(.35+.48*noise.y);
 }
}
// Rapidly expanding micro-rings seeded per world cell, independent of the boat wake.
if(rainImpact>.005 && radius<32.){
 for(int j=0;j<2;j++){
 vec2 st=worldPosition.xz*(3.5+float(j)*2.2)+float(j)*.487;
 vec2 cell=floor(st); float seed=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
 vec2 center=.22+.56*vec2(seed,fract(seed*17.71));
 vec2 d=fract(st)-center;
 float age=fract(time*(1.65+float(j)*.28)+seed*13.);
 float front=length(d)-age*.55;
 float pulse=sin(front*95.)*exp(-abs(front)*42.)*(1.-age)*smoothstep(0.,.1,age);
 surfaceNormal.xz+=d/max(.015,length(d))*pulse*rainImpact*.23*(1.-smoothstep(15.,32.,radius));
 rippleTone+=pulse*rainImpact*.026;
 }
}
${impactGLSL}
surfaceNormal.xz*=.92+rainfall*.45;
surfaceNormal=normalize(surfaceNormal);
vec3 worldToEye`,
      )
      .replace("vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );","vec3 reflectionSample=samplePlanarReflection(mirrorSampler,mirrorCoord,normalTilt,invDistance,rainfall,sunColor.r);")
      .replace(
        "vec3 outgoingLight = albedo;",
        `float column=opticalColumn;
float depthM=column*255./26.;
float path=min(15.,depthM/max(.20,theta));
vec3 transmission=exp(-lakeOpticalDepth(path,.65*depthM,depthM));
float opticalAlpha=clamp(reflectance+(1.-reflectance)*(1.-dot(transmission,vec3(.2126,.7152,.0722))),.09,.97);
float foam=smoothstep(.003,.012,column)*(1.-smoothstep(.018,.055,column))*smoothstep(.12,.66,abs(noise.x)+abs(spectrumSlope.x)*2.);
vec3 tint=mix(vec3(.014,.067,.043),vec3(.009,.095,.124),1.-exp(-depthM*.36));
float glacial=smoothstep(250.,350.,worldPosition.x)*(1.-smoothstep(1050.,1180.,worldPosition.x))*smoothstep(-1200.,-1050.,worldPosition.z)*(1.-smoothstep(140.,250.,worldPosition.z));
  tint=mix(tint,mix(vec3(.045,.27,.23),vec3(.011,.17,.19),1.-exp(-depthM*.3)),glacial);
  opticalAlpha=max(opticalAlpha,glacial*.83);
  float reflectionWeight=clamp(reflectance/max(.09,opticalAlpha),0.,1.)*mix(1.,.57,glacial);
vec3 outgoingLight=mix(tint*(.34+.80*sunColor.r),reflectionSample,reflectionWeight)+specularLight*shadowMask*.4;
outgoingLight+=foam*.13+wake*.14+max(0.,churn)*vec3(.49,.68,.74);
outgoingLight*=1.+clamp(rippleTone,-.18,.26);
opticalAlpha=max(opticalAlpha,clamp(boatFoam*.55+foam*.14,0.,.75));
outgoingLight=mix(outgoingLight,vec3(.68,.83,.90)*(.65+.35*sunColor.r),clamp(boatFoam*.53,0.,.56));
vec3 frothLight=vec3(.72,.88,.94)*(.11+.92*sunColor.r);
outgoingLight=mix(outgoingLight,frothLight,whitewater);
opticalAlpha=max(opticalAlpha,whitewater);`,
      );
  water.onBeforeRender=function(renderer,scene,camera){
    planar.render(camera);
    m.uniforms.planarValid.value=Number(planar.valid);
    renderer.domElement.dataset.planarReflection=planar.valid?"active":"inactive";
    renderer.domElement.dataset.planarSize=planar.target.width+"x"+planar.target.height;
    renderer.domElement.dataset.planarUpdates=String(planar.updates);
  };
  m.fragmentShader = m.fragmentShader.replace(
    "vec4( outgoingLight, alpha )",
    "vec4( outgoingLight, opticalAlpha*(1.-.42*swimming*exp(-3.5*pow(abs(dot(delta,vec2(heading.y,-heading.x))),2.)-1.7*pow(abs(dot(delta,heading)+.36),2.))) )",
  );
  scene.add(water);
  const splashGeometry=new T.BufferGeometry();
  splashGeometry.setAttribute("position",new T.BufferAttribute(wakeFx.positions,3).setUsage(T.DynamicDrawUsage));
  splashGeometry.setAttribute("splashFade",new T.BufferAttribute(wakeFx.fades,1).setUsage(T.DynamicDrawUsage));
  const splashMaterial=new T.PointsMaterial({color:0xcceefa,size:.085,transparent:true,opacity:.78,depthWrite:false});
  splashMaterial.onBeforeCompile=s=>{
    s.vertexShader="attribute float splashFade; varying float vSplashFade;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvSplashFade=splashFade;");
    s.fragmentShader="varying float vSplashFade;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vSplashFade*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5)));");
  };
  const paddleSplash=new T.Points(splashGeometry,splashMaterial);
  paddleSplash.frustumCulled=false;paddleSplash.renderOrder=3;scene.add(paddleSplash);
  const fall = new T.Mesh(
    new T.PlaneGeometry(18, 60, 32, 32),
    new T.ShaderMaterial({
      uniforms: { time: clock, light: { value: 1 }, map: m.uniforms.fallsGrain },
      transparent: true,
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;vec3 p=position;p.z-=pow(v.y,5.)*18.;p.x*=1.25-v.y*.49;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D map;uniform float light,time;varying vec2 v;
void main(){float f=texture2D(map,vec2(v.x*2.,v.y*.58+time*.21)).r;
gl_FragColor=vec4(vec3(.63,.72,.75)*(.71+f)*light,(1.-smoothstep(.27,.5,abs(v.x-.5)))*smoothstep(.19,.56,f));}`,
    }),
  );
  fall.position.set(whiteveil.x,25,whiteveil.y);
  scene.add(fall);
  const spray=impactSpray(clock,fall.material.uniforms.light,fall.material.uniforms.map.value,q);
  scene.add(spray);
  const stream = fall.clone();
  stream.geometry = new T.PlaneGeometry(13, 93, 10, 48);
  stream.material = fall.material.clone();
  stream.material.uniforms.time = clock;
  stream.material.vertexShader = fall.material.vertexShader.replace(
    "p.z-=pow(v.y,5.)*18.;p.x*=1.25-v.y*.49;",
    "p.z+=.085*position.y;",
  );
  stream.material.fragmentShader = fall.material.fragmentShader.replace(
    ".63,.72,.75",
    ".16,.45,.53",
  );
  stream.rotation.x = -Math.PI / 2;
  stream.position.set(-155, 58.15, -358.5);
  scene.add(stream);
  return (x, z, day, hero, state, boat, load = 0) => {
    planar.load=load;planar.active=!!state.swim||!!boat.aboard||Math.abs(boat.speed())>.12;
    m.uniforms.hull.value.set(
      boat.root.position.x,
      boat.root.position.z,
      Math.sin(boat.yaw()),
      Math.cos(boat.yaw()),
    );
    const rowSpeed=boat.speed();
    m.uniforms.rowSpeed.value = Math.min(1.25,Math.abs(rowSpeed)*.44);
    if(Math.abs(rowSpeed)>.09)m.uniforms.rowDirection.value=Math.sign(rowSpeed);
    paddleSplash.visible=wakeFx.update(boat,clock.value)>0;
    if(paddleSplash.visible){
      splashGeometry.attributes.position.needsUpdate=true;
      splashGeometry.attributes.splashFade.needsUpdate=true;
      splashMaterial.opacity=.36+.46*day;
    }
    m.uniforms.swimming.value = state.swim ? 1 : 0;
    m.uniforms.heading.value.set(
      Math.sin(hero.root.rotation.y),
      Math.cos(hero.root.rotation.y),
    );
    for (let i = 0; i < 2; i++) {
      if (!state.swim) {
        lastHeight[i] = -1;
        continue;
      }
      hero.boneByName[i ? "hand_l" : "hand_r"].getWorldPosition(hand);
      if (lastHeight[i] > 0 && hand.y <= 0)
        entries[i].set(hand.x, hand.z, clock.value);
      lastHeight[i] = hand.y;
    }
    if (world.map.size >= 25) updateDepth(x,z,origin,sampleHeight,(nx,nz,data)=>{
      origin.set(nx,nz); depths.set(data); depth.needsUpdate=true;
      currentField.publish(data,N,nx,nz);m.uniforms.worldFlowReady.value=1;
    });
    water.position.set(x, 0, z);
    if(currentField.ready){const v=currentField.sample(x,z);renderer.domElement.dataset.flowMap="world";renderer.domElement.dataset.flowSpeed=Math.hypot(...v).toFixed(3);renderer.domElement.dataset.flowUpdates=String(currentField.updates);}
    m.uniforms.sunDirection.value.copy(sun);
    surface.update(clock.value,wetness.value,day);
    m.uniforms.sunColor.value.setScalar(day * 0.86 + 0.07);
    fall.material.uniforms.light.value = stream.material.uniforms.light.value =
      0.12 + 0.88 * day;
    spray.visible = (x + 155) ** 2 + (z + 294) ** 2 < 500 ** 2;

  };
}
