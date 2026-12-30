import {mountainAtlas} from "./textures.js";
import {snowfallDepth,snowLayerGLSL} from "./snowAccumulation.js";
import {burnMap,burnOrigin,burnShader} from "./burnMap.js";
import { applyScans } from "./terrainTextures.js";
import {proceduralTexture} from "./proceduralTextures.js";
import {sierraUniforms,causticGLSL,causticEconomyGLSL} from "./sierraSurface.js";
import * as T from "three";
import { hash, mix, smooth } from "./land.js";
import {wind,rainStrength,windDirection,surfaceWetness} from "./weatherUniforms.js";
export {wind,rainStrength};
export const clock = {value:0},player={value:new T.Vector3()},wetness=surfaceWetness;
export function grain(normal = false) {
  const n = 256,
    a = new Float32Array(n * n),
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < a.length; i++) {
    for (let s = 4, w = 0.38; s <= 256; s *= 2, w *= 0.67) {
      let x = ((i % n) * s) / n,
        z = (Math.floor(i / n) * s) / n,
        u = Math.floor(x),
        v = Math.floor(z),
        f = smooth(0, 1, x - u),
        g = smooth(0, 1, z - v);
      a[i] +=
        w *
        mix(
          mix(hash(u, v), hash((u + 1) % s, v), f),
          mix(hash(u, (v + 1) % s), hash((u + 1) % s, (v + 1) % s), f),
          g,
        );
    }
  }
  for (let i = 0; i < a.length; i++) {
    let x = a[(i + 1) % a.length] - a[i],
      y = a[(i + n) % a.length] - a[i];
    data.set(
      normal
        ? [128 + 600 * x, 128 + 600 * y, 244, 255]
        : [a[i] * 220, hash(i, 4) * 255, 128 + x * 700, 128 + y * 700],
      i * 4,
    );
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
export function patch(mat, key, edit) {
  let prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    Object.assign(s.uniforms, {
      elapsed: clock,
      breeze: wind,
      hiker: player,
      rainfall: wetness,
    });
    edit(s);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
export function groundMaterial(far = false,q=1) {
  const maps = proceduralTexture("terrain");
  return patch(
    new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide }),
    (far ? "distant" : "land")+"-procedural-"+q,
    (s) => {
      Object.assign(s.uniforms,{burnMap,burnOrigin,snowfallDepth});
      s.uniforms.grit = { value: maps };
      s.uniforms.himalaya={value:mountainAtlas};
      if(!far)Object.assign(s.uniforms,sierraUniforms);
      s.vertexShader =
        snowLayerGLSL + "\nattribute vec4 biome; varying vec4 cover; varying vec3 loc,axis;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncover=biome;loc=position;axis=normalize(normal);transformed.y+=snowSurfaceLift(loc,axis.y);",
        );
      s.fragmentShader =
        `
${burnShader}
${snowLayerGLSL}
varying vec4 cover; varying vec3 loc,axis;
uniform sampler2D grit,himalaya;uniform vec3 hiker;uniform float elapsed,rainfall;
${far?"":"uniform sampler2D sierraSlope; uniform float sierraForce,sierraDay; uniform vec3 sierraSun;\n"+(q>=2?causticGLSL:causticEconomyGLSL)}
vec4 tri(vec3 p){
${far ? "return texture2D(grit,p.xz+p.y*.44);" : ""} vec3 w=pow(abs(axis),vec3(4.));w/=dot(w,vec3(1.));
return texture2D(grit,p.xy)*w.z+texture2D(grit,p.xz)*w.y+texture2D(grit,p.zy)*w.x;
}
` +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
vec4 macro=texture2D(grit,loc.xz*.013);
vec4 grain=tri(loc*.137+macro.r*1.3),micro=tri(loc*1.63); grain.r=mix(grain.r,tri(loc*.021+macro.r*.96).r,.46);
float fleck=(grain.r-.47)*1.7+(micro.r-.46)*.8+(micro.g-.5)*.18;
float damp=clamp(cover.x+fleck+.07,0.,1.);
vec3 turf=mix(vec3(.39,.273,.083),vec3(.049,.112,.023),damp);
turf=mix(turf,vec3(.072,.047,.023),smoothstep(.72,.96,damp));
float beach=1.-smoothstep(1.,5.,loc.y+fleck*6.);
turf=mix(turf,vec3(.53,.41,.235),beach);
float dirt=smoothstep(.25,.72,cover.y+fleck*.85);
turf=mix(turf,mix(vec3(.19,.106,.046),vec3(.43,.29,.16),grain.g),dirt);
vec3 rock=mix(vec3(.045,.041,.039),vec3(.39,.35,.31),smoothstep(.24,.73,macro.r+fleck*.56));
rock*=.76+.23*macro.r+.1*sin(loc.y*.31+macro.r*28.+loc.x*.13);
float stone=smoothstep(.17,.91,cover.z+fleck*.53);
vec3 albedo=mix(turf,rock,stone);
albedo=mix(albedo,vec3(.98,1.,1.),smoothstep(.24,.76,cover.w+fleck*.45));
// Match the two height-field footprints. Keep triplanar detail at walking distance.
vec2 ePos=loc.xz-vec2(0.,-1295.);
float valley=smoothstep(0.,145.,max(abs(loc.x+80.)-275.,abs(loc.z+270.)-450.));
float gw=min(valley,max(smoothstep(95.,295.,abs(loc.x)),smoothstep(30.,135.,abs(loc.z+790.))));
float ew=smoothstep(550.,865.,length(loc.xz+vec2(0.,250.)))*(1.-smoothstep(165.,425.,abs(loc.x))*smoothstep(-1520.,-1125.,loc.z))*smoothstep(0.,395.,min(1600.-abs(ePos.x),952.-abs(ePos.y)));
vec2 gUV=clamp(vec2(.5,1./3.)+loc.xz/vec2(10200.,-15300.),vec2(.0002),vec2(.9998,.66645));
vec2 eUV=vec2(.5,5./6.)+ePos/vec2(3200.,-5712.);
vec3 gokyoRGB=texture2D(himalaya,gUV).rgb;
vec3 everestRGB=texture2D(himalaya,eUV).rgb;
float scanMix=mix(.42,.92,smoothstep(15.,155.,distance(cameraPosition,loc)))*smoothstep(.5,6.,loc.y);
albedo=mix(albedo,gokyoRGB*.83+vec3(.028,.032,.038),gw*scanMix);
albedo=mix(albedo,everestRGB*.82+vec3(.04,.048,.055),ew*scanMix);
float puddle=rainfall*smoothstep(.88,1.,axis.y)*(1.-smoothstep(.28,.53,grain.r));
float cloud=texture2D(grit,loc.xz*.0014+elapsed*.0006).r;
diffuseColor.rgb=albedo*clamp(.96+fleck*1.24,.35,1.65)*(.66+cloud*.73)*(1.-rainfall*.24);
float soot=smoothstep(.06,.9,scorchAt(loc.xz)+fleck*.12);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.018,.014)*(.52+grain.r),soot);
float depositSnow=snowCoating(loc,axis.y,grain.r,dirt*.76);
vec3 freshSnow=vec3(.84,.90,.96)*(.91+.09*micro.r)*(.91+.09*cloud);
diffuseColor.rgb=mix(diffuseColor.rgb,freshSnow,depositSnow);
vec3 contact=loc-hiker;diffuseColor.rgb*=1.-.52*exp(-dot(contact,contact)*7.);if(loc.y<0.) {
 float waterDepth=-loc.y;
 diffuseColor.rgb*=mix(vec3(.82,.91,.88),vec3(.39,.73,.77),smoothstep(.15,4.8,waterDepth));
 ${far?"":"if(waterDepth<4.78 && distance(cameraPosition,loc)<42. && sierraSun.y>.06){float focus=bedFocus(sierraSlope,loc.xz,1./5.82,waterDepth,sierraForce,sierraSun,sierraDay*(1.-rainfall)*smoothstep(.06,.26,sierraSun.y));diffuseColor.rgb*=clamp(focus,.65,2.1);}"}
}
`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\n roughnessFactor=clamp(.95-rainfall*.26-puddle*.61+fleck*.1,.06,1.);roughnessFactor=mix(roughnessFactor,.91,depositSnow);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            "#include <normal_fragment_maps>\n normal=normalize(normal+vec3(micro.ba+grain.ba-1.,0.)*.6*(1.-puddle)*(1.-depositSnow*.72));",
          );
      // Keep upper snowfields visible above valley haze, fading before the streaming edge.
      s.fragmentShader=s.fragmentShader.replace("#include <fog_fragment>",`
        #if defined(USE_FOG) && defined(FOG_EXP2)
        float air=1.-.55*ew*smoothstep(190.,475.,loc.y);
        float mist=1.-exp(-pow(fogDensity*vFogDepth*air,2.));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,max(mist,ew*smoothstep(${[730,1180,1320,1580][q]}.0,${[880,1350,1500,1810][q]}.0,vFogDepth)));
        #else
        #include <fog_fragment>
        #endif
      `);
      if (!far) applyScans(s);
    },
  );
}
// Wind runs in world XZ. Project the final displacement back through the
// rotated, non-uniform instance axes so adjacent trees share a gust.
export function sway(mat, grass = false, wood = false, depth = false) {
  const key=(depth?"depth-":"")+(grass?"meadow":wood?"branch":"canopy");
  if(!depth&&!grass){
    mat.userData.windDepth=sway(new T.MeshDepthMaterial({
      depthPacking:T.RGBADepthPacking,map:mat.alphaTest?mat.map:null,alphaMap:mat.alphaTest?mat.alphaMap:null,alphaTest:mat.alphaTest,side:mat.side
    }),false,wood,true);
  }
  return patch(mat,key,(s)=>{
    s.uniforms.airflow=windDirection;
    if(!depth){
      Object.assign(s.uniforms,{burnMap,burnOrigin});
      s.vertexShader=burnShader+"varying float ash;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nash=scorchAt(instanceMatrix[3].xz);"+(grass?"transformed.y*=1.-.91*ash;":""));
      s.fragmentShader="varying float ash;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.015,.011),smoothstep(.07,.83,ash));");
    }
    if(grass)s.vertexShader="attribute float meadowReach;\n"+s.vertexShader;
    s.vertexShader="uniform vec2 airflow; uniform float elapsed,breeze;uniform vec3 hiker;\n"+
      s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 anchor=instanceMatrix[3].xyz;
vec3 rel=mat3(instanceMatrix)*position;
vec2 atXZ=anchor.xz+rel.xz;
float high=max(0.,rel.y);
float phase=dot(anchor.xz,vec2(.46,.17))-elapsed*1.87;
float gust=.74+.34*sin(phase)+.19*sin(phase*1.63+anchor.z*.19);
vec2 bend;
${grass?`
vec2 away=anchor.xz-hiker.xz;
float coverage=1.-smoothstep(meadowReach*.62,meadowReach,length(away));
transformed*=coverage;
high*=coverage;
bend=high*(airflow*breeze*(gust*.19+.066*sin(phase*3.2))+away*max(0.,1.-length(away))*.73);
`:`
float flex=smoothstep(0.,7.,high);
float crown=high*flex*.031*gust;
float branch=length(rel.xz)*smoothstep(.25,3.,high)*(.033+.024*sin(dot(atXZ,vec2(1.36,.86))-elapsed*3.4));
float flutter=${wood?"0.":".043*sin(dot(atXZ,vec2(5.7,3.3))+rel.y*4.3-elapsed*8.7)*smoothstep(.2,2.,high)"};
bend=breeze*airflow*(crown+branch+flutter);
`}
vec2 bx=instanceMatrix[0].xz,bz=instanceMatrix[2].xz;
transformed.xz+=vec2(dot(bend,bx),dot(bend,bz))/max(vec2(.000001),vec2(dot(bx,bx),dot(bz,bz)));
#endif
`);
  });
}
