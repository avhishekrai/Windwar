import * as T from "three";
import {windDirection} from "./weatherUniforms.js";
import {createPBREnvironment} from "./pbrMaterials.js";
import { CSM } from "three/addons/csm/CSM.js";
import {applyPCSS,pcssTexelScale} from "./pcss.js";
import { grain, wind, wetness, clock } from "./material.js";
import { smooth } from "./land.js";
import { watchScene } from "./performance.js";
const vertexShader = `varying vec3 direction;
void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`;
const fragmentShader = `varying vec3 direction;
uniform vec3 sun,haze;uniform float daylight,time,cover,alpine;uniform sampler2D clouds;
float fractal(vec2 uv){
return texture2D(clouds,uv).r*.6+texture2D(clouds,uv*2.73).r*.27+texture2D(clouds,uv*6.1).r*.13;}
void main(){
vec3 d=normalize(direction);float y=max(.001,d.y),mu=dot(d,sun);
float rayleigh=.75*(1.+mu*mu);
float mie=.009/pow(1.025-mu,1.45);
vec3 zenith=mix(vec3(.004,.009,.028),vec3(.027,.145,.42),daylight);
vec3 color=mix(haze,zenith,1.-exp(-y*4.1)); float dusk=(1.-smoothstep(.025,.30,abs(sun.y)))*(1.-cover*.78)*alpine; color+=dusk*exp(-y*5.)*(vec3(.075,.022,.008)+pow(max(0.,mu),3.)*vec3(.62,.16,.042));
vec3 warm=mix(vec3(1.,.48,.19),vec3(1.,.91,.74),smoothstep(.03,.55,sun.y));
color+=daylight*(warm*mie*.58+vec3(.037,.07,.108)*rayleigh)+warm*daylight*mix(15.,7.5,alpine)*smoothstep(.99991,.99997,mu);
float star=fract(sin(dot(floor(d.xy*924.+d.z*357.),vec2(48.23,74.12)))*7343.);
color+=(1.-daylight)*(smoothstep(.9988,1.,star)*.92+smoothstep(.99975,.99986,-mu)*2.+.002/(1.009+mu));
vec2 uv=d.xz/(y+.045)*.061+time*vec2(.00085,.00023);
float density=fractal(uv);
float lit=clamp(.58+(density-fractal(uv+sun.xz*.006))*5.,.04,1.);
vec3 cloud=mix(vec3(.015,.026,.06),mix(vec3(.37,.41,.53),warm*1.76,lit),daylight);
color=mix(color,cloud,smoothstep(.424-cover*.19,.54-cover*.19,density)*smoothstep(.01,.16,y));
color=mix(color,haze,mix(.64,.42,alpine)*cover);color=mix(haze,color,smoothstep(-.01,.09,d.y));
gl_FragColor=vec4(color,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function atmosphere(scene, camera, renderer, q) {
  const sun = new T.Vector3(),
    hemi = new T.HemisphereLight(0xddeaff, 0x9e896a, 1.5);
  scene.add(hemi);
  const pbr=createPBREnvironment(renderer,scene,q);
  const csm = new CSM({
    camera,
    parent: scene,
    cascades: q < 2 ? 1 : 2,
    mode: "practical",
    maxFar: [34, 68, 112, 145][q],
    shadowMapSize: [768, 1024, 1024, 1536][q],
    shadowBias: q>=2?-.000043:-.000075,
    lightMargin: 155,
  });
  csm.fade = true;
  for (let l of csm.lights) {
    l.shadow.normalBias = q>=2?.042:.065;
    l.shadow.radius = q>=2?pcssTexelScale(l.shadow.camera,l.shadow.mapSize.x,.023):[1.45,2.0][q];
  }
  const known = new WeakSet(),knownTextures=new WeakSet();
  const anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),[2,4,8,16][q]);
  function setup(obj) {
    for (const m of (Array.isArray(obj.material) ? obj.material : [obj.material])) {
    if (
      !m ||
      known.has(m) ||
      !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)
    )
      continue;
    known.add(m);
    for(const name of ["map","normalMap","aoMap","roughnessMap","metalnessMap","bumpMap","emissiveMap"]){const t=m[name];if(t?.isTexture&&!knownTextures.has(t)){knownTextures.add(t);if(t.generateMipmaps||t.userData.coverageMask){t.anisotropy=Math.min(anisotropy,m.alphaTest>0?8:16);t.needsUpdate=true;}}}
    const before = m.onBeforeCompile;
    csm.setupMaterial(m);
    const edit = m.onBeforeCompile;
    m.onBeforeCompile = function (s, r) {
      edit.call(this, s, r);
      before.call(this, s, r);
      if(q>=2)applyPCSS(s,T.ShaderChunk.lights_fragment_begin,q);
    };
    }
  }
  watchScene(scene, setup);
  scene.fog = new T.FogExp2(0xffefce, 0.0009);
  const uniforms = {
    sun: { value: sun },
    haze: { value: scene.fog.color },
    daylight: { value: 1 },
    time: clock,
    cover: { value: 0 },
    alpine: { value: 0 },
    clouds: { value: grain() },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(3500, 40, 20),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthWrite: false,
      side: T.BackSide,
    }),
  );
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  scene.add(dome);
  const skyColor = new T.Color(),
    night = new T.Color(0x243757),
    gold = new T.Color(0xffd399),
    white = new T.Color(0xfff5df),
    blueSky = new T.Color(0xbad9ed), overcast = new T.Color(0x82939e), hemiDay = new T.Color(0xe1efff), sunTone = new T.Color();
  let weather = 0; const coldGround=new T.Color(0xc1cbd8), valleyGround=new T.Color(0x9e896a), alpineBlue=new T.Color(0x9abfe5), alpineDawn=new T.Color(0xc0cce4), alpineDusk=new T.Color(0xe1bcc0);
  return {
    sun,volumeState:{lights:csm.lights,breaks:csm.breaks,far:csm.maxFar},
    update(hour, target, dt, under, flash, refreshShadows = true, alpine = false) {
      weather = T.MathUtils.damp(weather, target, 0.28, dt);
      let angle = ((hour - 6) * Math.PI) / 12;
      if(alpine) sun.set(Math.cos(angle)*.94, Math.sin(angle)*.92, .29).normalize(); else sun.set(-Math.cos(angle) * 0.62, Math.sin(angle), -0.77).normalize();
      let day = smooth(-0.23, 0.16, sun.y),
        warm = smooth(0.04, 0.56, sun.y),
        morning = 1 - smooth(0.02, 0.32, Math.abs(sun.y));
      uniforms.daylight.value = day;
      uniforms.cover.value = weather; uniforms.alpine.value=alpine?1:0;
      const t=clock.value, bearing=.32+.61*Math.sin(t*.063)+.22*Math.sin(t*.19);
      windDirection.value.set(Math.cos(bearing),Math.sin(bearing));
      wind.value = (0.42 + weather * 1.6)*(1+.2*Math.sin(t*.73)+.15*Math.sin(t*.23));
      wetness.value = T.MathUtils.damp(
        wetness.value,
        alpine ? 0 : smooth(0.5, 0.96, weather),
        0.23,
        dt,
      );
      skyColor
        .set(0xffdebb)
        .lerp(blueSky, warm)
        .lerp(overcast, weather);
      if(alpine) skyColor.copy(hour<12?alpineDawn:alpineDusk).lerp(alpineBlue,warm).lerp(overcast,weather*.66);
      scene.fog.color.copy(night).lerp(skyColor, day);
      scene.fog.density =
        [0.00212, 0.00146, 0.00115, 0.00083][q] +
        morning * 0.00068 +
        weather ** 3 * 0.0062;
      if(alpine) scene.fog.density=[.00082,.00069,.00053,.00042][q] + morning*.00024 + weather**3*.0048;
      if (under) {
        scene.fog.color.set(0x146074);
        scene.fog.density = 0.087;
      }
      dome.visible = !under;
      scene.background = scene.fog.color;
      dome.position.copy(camera.position);
      scene.environmentIntensity = 0.04 + day * (0.24 + wetness.value*.12);
      hemi.intensity = 0.46 + day * (1.29 - weather * 0.27) + flash;
      hemi.color.set(0x749bda).lerp(hemiDay, day);
      hemi.groundColor.copy(alpine?coldGround:valleyGround);
      if(alpine){hemi.color.set(0x799fe3).lerp(hemiDay,day);hemi.intensity=.44+day*(1.03-weather*.10)+flash;scene.environmentIntensity=.04+day*.20;}
      pbr.update({sun,day,weather,alpine},dt);
      if(renderer.domElement){renderer.domElement.dataset.pbrEnvironment=scene.environment?"ggx-hdr":"direct";renderer.domElement.dataset.pbrRevision=String(pbr.revision);}
      csm.lightDirection.copy(sun).multiplyScalar(sun.y < 0 ? 1 : -1);
      sunTone.copy(gold).lerp(white, warm);
      if(alpine) sunTone.set(hour<12?0xffc176:0xff9468).lerp(white,warm);
      for (let l of csm.lights) {
        l.color.set(0x90bfff).lerp(sunTone, day);
        l.intensity = 0.25 + day * (2.84 + warm * 0.7) * (1 - weather * 0.91);
        if(alpine) l.intensity=.18+day*(2.48+warm*.46)*(1-weather*.89);
        l.shadow.radius = [1.45,2.0,2.75,3.2][q] * (1 + .36 * weather + .25 * morning);
      }
      camera.updateMatrixWorld();
      // Freeze shadow projection together with its cached texture.
      if (refreshShadows) csm.update();
      if(q>=2)for(const light of csm.lights)light.shadow.radius=pcssTexelScale(light.shadow.camera,light.shadow.mapSize.x,.023+weather*.022);
      renderer.toneMappingExposure = T.MathUtils.damp(
        renderer.toneMappingExposure,
        alpine ? 1.01+.13*(1-day)-.11*warm : 1.12 + 0.16 * (1 - day) - 0.15 * warm - wetness.value*.07,
        1.8,
        dt,
      );
      return { day, weather };
    },
    resize() {
      csm.updateFrustums();
    },
  };
}
