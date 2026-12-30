import { grass, trail, rock } from "./textures.js";

// Bind only on the inner LODs. Fall back to the biome palette before
// the first low-detail tile, preserving the existing horizon and snow.
export function applyScans(shader) {
  for (const [key, t] of Object.entries({
    grassColor: grass.map,
    grassNormal: grass.normalMap,
    grassArm: grass.aoMap,
    pathColor: trail.map,
    pathNormal: trail.normalMap,
    pathArm: trail.aoMap,
    rockColor: rock.map,
  }))
    shader.uniforms[key] = { value: t };
  shader.fragmentShader =
    `
uniform sampler2D grassColor,grassNormal,grassArm,pathColor,pathNormal,pathArm,rockColor;
` +
    shader.fragmentShader
      .replace(
        "vec3 albedo=mix(turf,rock,stone);",
        `
float scanWeight=1.-smoothstep(55.,133.,distance(cameraPosition,loc));
vec2 surfaceUV=loc.xz+.54*vec2(macro.r,texture2D(grit,loc.zx*.04).r)+.14*(grain.ba-.5);
vec2 grassUV=surfaceUV*mat2(.84,.54,-.54,.84)/2.7;
vec2 pathUV=surfaceUV/1.8;
vec3 scanned=mix(texture2D(grassColor,grassUV).rgb,texture2D(pathColor,pathUV).rgb,dirt);
scanned*=clamp(1.+(macro.r-.46)*.9+(micro.g-.45)*.18,.80,1.18);
vec2 packedAR=mix(texture2D(grassArm,grassUV).rg,texture2D(pathArm,pathUV).rg,dirt);
vec2 grassXY=mat2(.84,.54,-.54,.84)*(texture2D(grassNormal,grassUV).rg*2.-1.);
vec2 detailXY=mix(grassXY,texture2D(pathNormal,pathUV).rg*2.-1.,dirt);
float groundWeight=scanWeight*(1.-beach)*(1.-stone)*(1.-cover.w);
turf=mix(turf,scanned*mix(.67,1.,packedAR.r)*mix(vec3(1.15,1.11,.83),vec3(1.08,.98,.92),dirt),groundWeight*.94);
vec3 blendAxis=pow(abs(axis),vec3(4.));blendAxis/=max(.001,dot(blendAxis,vec3(1.)));
vec3 rockUV=loc*.32;
vec3 graniteScan=texture2D(rockColor,rockUV.yz).rgb*blendAxis.x+texture2D(rockColor,rockUV.xz).rgb*blendAxis.y+texture2D(rockColor,rockUV.xy).rgb*blendAxis.z;
graniteScan*=clamp(1.+(grain.r-.47)*.55+(micro.g-.46)*.21,.82,1.18);
rock=mix(rock,graniteScan,.79*scanWeight);
vec3 albedo=mix(turf,rock,stone);
`,
      )
      .replace(
        "clamp(.95-rainfall",
        "clamp(mix(.95,packedAR.g,groundWeight)-rainfall",
      )
      .replace(
        "clamp(.96+fleck*1.24",
        "clamp(.96+fleck*mix(1.24,.43,groundWeight)",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
vec3 bumpWorld=vec3(detailXY.x,0.,detailXY.y);
bumpWorld-=axis*dot(axis,bumpWorld);
normal=normalize(normal+mat3(viewMatrix)*bumpWorld*groundWeight*.95*(1.-puddle));
`,
      );
}
