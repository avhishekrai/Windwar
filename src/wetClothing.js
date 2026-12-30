import * as T from "three";
export function updateSoak(wet, rain, depth, swim, dt, covered=false, spray=0) {
 const exposure=covered?0:Math.max(rain,spray);
 const full=(swim||depth>1.28)?1:exposure;
 const target=full>0? Math.min(1,full*1.55):0;
 const body=T.MathUtils.damp(wet.body,target,target>wet.body?(swim?2.6:.48+spray*1.15):.045,dt);
 const bottomTarget=Math.max(body,Math.min(1,depth/.65));
 const bottom=T.MathUtils.damp(wet.bottom,bottomTarget,bottomTarget>wet.bottom?3.8:.055,dt);
 return {body,bottom};
}
// No artificial white droplets, UV grid, or animated color noise on the character.
// Use restrained absorption and a dielectric film with material-dependent roughness.
// The original texture remains responsible for fabric folds, skin and hair.
export function patchWetClothing(shader, body, lower, waterline, wetClock, i) {
 shader.uniforms.bodySoak=body;shader.uniforms.lowerSoak=lower;shader.uniforms.soakHeight=waterline;
 shader.vertexShader="varying float wetHeight;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nwetHeight=position.y;");
 shader.fragmentShader="varying float wetHeight;uniform float bodySoak,lowerSoak,soakHeight;\n"+shader.fragmentShader
 .replace("#include <color_fragment>",`#include <color_fragment>
 float soak=max(bodySoak,lowerSoak*(1.-smoothstep(soakHeight-.12,soakHeight+.16,wetHeight)));
 float baseLum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 float warmSkin=smoothstep(.022,.09,diffuseColor.r-diffuseColor.b)*smoothstep(.038,.18,baseLum);
 // Lighter fabric absorbs noticeably; dark fabric retains its existing tone.
 // Do not turn skin, black hair, or the whole character into shiny plastic.
 float absorb=${i?".045+.035*warmSkin":".11+.14*smoothstep(.04,.35,baseLum)-.085*warmSkin"};
 diffuseColor.rgb*=1.-soak*absorb;`)
 .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
 float wetRoughness=${i?"mix(.72,.56,warmSkin)":"mix(.72,.59,warmSkin)"};
 roughnessFactor=mix(roughnessFactor,min(roughnessFactor,wetRoughness),soak*.88);`);
}
