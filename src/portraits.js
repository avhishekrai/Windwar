import * as T from "three";
// Shared landmarks in bind space keep the eyelids, teeth and brows on the skin.
export function sculpt(source, name, profile) {
  if (!["Body3", "Eye", "Eyebrows", "Mouth1"].includes(name)) return source;
  const { id, age, woman } = profile,
    geometry = source.clone(),
    a = geometry.attributes.position;
  const ageWeight = T.MathUtils.smoothstep(age, 30, 76);
  const jaw = (woman ? -0.105 : 0.015) + Math.cos(5.3 * id) * 0.079;
  const cheek = Math.sin(4.9 * id) * 0.065 + (woman ? 0.04 : 0);
  const nose = (woman ? -0.004 : 0.002) + Math.cos(1.85 * id) * 0.005;
  const spread = Math.sin(2.17 * id) * 0.065;
  const chin = Math.sin(5.6 * id) * 0.009;
  const face = [];
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i);
    face.push(x, y, z);
    if (y < 1.566 || Math.abs(x) > 0.115) continue;
    const bell = (y0, r) => Math.exp(-(((y - y0) / r) ** 2));
    const front = T.MathUtils.smoothstep(z, 0.055, 0.145);
    const eye = bell(1.734, 0.024),
      mouth = bell(1.662, 0.016);
    const width =
      1 +
      front *
        (jaw * bell(1.64, 0.039) +
          cheek * bell(1.705, 0.023) +
          spread * eye +
          0.06 * Math.sin(id) * mouth);
    a.setXYZ(
      i,
      x * width,
      y +
        front *
          (chin * bell(1.621, 0.028) -
            ageWeight * 0.003 * bell(1.683, 0.033) +
            x * Math.sin(id) * 0.027 * eye),
      z +
        front *
          (nose * bell(1.696, 0.018) * Math.exp(-((x / 0.022) ** 2)) +
            0.004 * Math.cos(id) * mouth),
    );
  }
  if (name === "Body3")
    geometry.setAttribute("portrait", new T.Float32BufferAttribute(face, 3));
  geometry.computeVertexNormals();
  return geometry;
}
// Pixel coordinates on the portraitAtlas sheet: eye midpoint, pupil separation and lip line.
const anchors = [
  [147, 122, 61, 185],
  [424, 121, 61, 185],
  [705, 118, 61, 179],
  [995, 119, 62, 186],
  [145, 396, 61, 459],
  [427, 393, 55, 455],
  [711, 398, 59, 462],
  [996, 398, 62, 461],
  [149, 678, 57, 739],
  [425, 671, 54, 737],
  [709, 674, 59, 729],
  [996, 669, 59, 730],
  [157, 958, 53, 1015],
  [421, 955, 58, 1013],
  [712, 950, 56, 1010],
  [997, 946, 58, 1005],
  [151, 1241, 58, 1298],
  [439, 1223, 58, 1281],
  [710, 1225, 57, 1282],
  [994, 1228, 55, 1288],
];
export function faceMaterial(mat, atlas, profile) {
  const { id, elder } = profile;
  const [x, y, width, mouth] = anchors[id];
  mat.customProgramCacheKey = () => "kiratSkin";
  mat.onBeforeCompile = (s) => {
    s.uniforms.portraitAtlas = { value: atlas };
    s.uniforms.landmarks = { value: new T.Vector4(x, y, width, mouth - y) };
    s.uniforms.grey = { value: elder ? 1 : 0 };
    s.vertexShader =
      "attribute vec3 portrait; varying vec3 vFace;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFace=portrait;",
      );
    s.fragmentShader =
      "uniform sampler2D portraitAtlas;uniform vec4 landmarks;uniform float grey; varying vec3 vFace;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 vec3 p=vFace;
 float dy=1.735-p.y;
 float mask=smoothstep(.09,.15,p.z)*smoothstep(1.593,1.625,p.y)*(1.-smoothstep(1.794,1.824,p.y));
 mask*=1.-smoothstep(.047,.086,abs(p.x));
 if(mask>0.){
  vec2 pixels=landmarks.xy+vec2((p.x+.001)*landmarks.z/.066,dy*landmarks.w/.073);
  vec3 tone=texture2D(portraitAtlas,vec2(pixels.x/1122.,1.-pixels.y/1402.)).rgb;
  diffuseColor.rgb=mix(diffuseColor.rgb,tone*vec3(.84,.69,.61)*(.94+.04*grey),mask*.94);
 }
 `,
      );
  };
}
