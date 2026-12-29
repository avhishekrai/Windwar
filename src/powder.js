import * as T from "three";
// Work in skinned world space for coverage and in bind space for stable grain.
export function jacketPowder(mesh, bones, levels) {
  if (!mesh) return;
  const shoulders = bones.map(() => new T.Vector4());
  const material = [mesh.material].flat()[0],
    previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-snow-coat-2";
  const old = mesh.onBeforeRender;
  mesh.onBeforeRender = function (...args) {
    old.apply(this, args);
    bones.forEach((b, i) => {
      const e = b.matrixWorld.elements;
      shoulders[i].set(e[12], e[13], e[14], levels[i]);
    });
  };
  material.onBeforeCompile = function (shader, ...args) {
    previous.call(this, shader, ...args);
    shader.uniforms.coatSnow = { value: shoulders };
    const shared = "varying vec3 powderCoord; varying vec2 powderLayer;\n";
    shader.vertexShader =
      shared +
      "uniform vec4 coatSnow[2];\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec3 jacketWorld=(modelMatrix*vec4(transformed,1.)).xyz;
 vec3 jacketNormal=inverseTransformDirection(transformedNormal,viewMatrix);
 powderLayer=vec2(0.);
 for(int side=0;side<2;side++){
   vec3 delta=jacketWorld-coatSnow[side].xyz;
   float coverage=(1.-smoothstep(.088,.246,length(delta)))*smoothstep(-.12,.038,delta.y);
   powderLayer.x=max(powderLayer.x,coverage*coatSnow[side].w);
 }
 powderLayer.y=smoothstep(.08,.88,jacketNormal.y);
 powderCoord=position;
 transformed+=normalize(objectNormal)*(.009*powderLayer.x*powderLayer.y/length(modelMatrix[0].xyz));
 #include <project_vertex>`,
      );
    shader.fragmentShader =
      shared +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
 if(powderLayer.x>.001){
 vec3 grainPos=powderCoord*${bones[0].position.length() > 2 ? "0.01" : "1.0"};
 float grain=fract(sin(dot(floor(grainPos*310.),vec3(12.9898,78.233,37.719)))*43758.54);
 float ripple=sin(grainPos.x*145.+sin(grainPos.z*69.))*cos(grainPos.y*121.+grainPos.z*152.);
 float amount=powderLayer.x*(.35+.82*powderLayer.y);
 float frosting=smoothstep(.04,.76,amount+.17*ripple+.23*(grain-.5))*smoothstep(0.,.18,amount);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.91,.98)*(.87+.13*grain),frosting);
 roughnessFactor=mix(roughnessFactor,.96,frosting);
 }`,
      );
  };
  material.needsUpdate = true;
}
