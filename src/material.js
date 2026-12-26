import { applyScans } from "./terrainTextures.js";
import {sierraUniforms,causticGLSL,causticEconomyGLSL} from "./sierraSurface.js";
import * as T from "three";
import { hash, mix, smooth } from "./land.js";
import {wind,rainStrength} from "./weatherUniforms.js";
export {wind,rainStrength};
export const clock = {value:0},player={value:new T.Vector3()},wetness={value:0};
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
  const maps = grain();
  return patch(
    new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide }),
    far ? "distant" : "land",
    (s) => {
      s.uniforms.grit = { value: maps };
      if(!far)Object.assign(s.uniforms,sierraUniforms);
      s.vertexShader =
        "attribute vec4 biome; varying vec4 cover; varying vec3 loc,axis;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncover=biome;loc=position;axis=normalize(normal);",
        );
      s.fragmentShader =
        `varying vec4 cover; varying vec3 loc,axis;
uniform sampler2D grit;uniform vec3 hiker;uniform float elapsed,rainfall;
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
float puddle=rainfall*smoothstep(.88,1.,axis.y)*(1.-smoothstep(.28,.53,grain.r));
float cloud=texture2D(grit,loc.xz*.0014+elapsed*.0006).r;
diffuseColor.rgb=albedo*clamp(.96+fleck*1.24,.35,1.65)*(.66+cloud*.73)*(1.-rainfall*.24);
vec3 contact=loc-hiker;diffuseColor.rgb*=1.-.52*exp(-dot(contact,contact)*7.);if(loc.y<0.) {
 float waterDepth=-loc.y;
 diffuseColor.rgb*=mix(vec3(.82,.91,.88),vec3(.39,.73,.77),smoothstep(.15,4.8,waterDepth));
 ${far?"":"if(waterDepth<4.78 && distance(cameraPosition,loc)<42. && sierraSun.y>.06){float focus=bedFocus(sierraSlope,loc.xz,1./5.82,waterDepth,sierraForce,sierraSun,sierraDay*(1.-rainfall)*smoothstep(.06,.26,sierraSun.y));diffuseColor.rgb*=clamp(focus,.65,2.1);}"}
}
`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\n roughnessFactor=clamp(.95-rainfall*.26-puddle*.61+fleck*.1,.06,1.);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            "#include <normal_fragment_maps>\n normal=normalize(normal+vec3(micro.ba+grain.ba-1.,0.)*.6*(1.-puddle));",
          );
      if (!far) applyScans(s);
    },
  );
}
export function sway(mat, grass = false) {
  return patch(mat, grass ? "meadow" : "canopy", (s) => {
    s.vertexShader =
      "uniform float elapsed,breeze;uniform vec3 hiker;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vec3 base=instanceMatrix[3].xyz;
float wave=sin(dot(base.xz,vec2(.56,.39))+elapsed*2.4)+.5*sin(base.z*2.+elapsed*3.);
float amount=max(position.y,0.);
transformed.x+=amount*wave*breeze*${grass ? ".076" : ".009"};
${grass ? "vec2 away=base.xz-hiker.xz;transformed.xz+=amount*away*max(0.,1.-length(away))*.73;" : ""}
`,
      );
  });
}
