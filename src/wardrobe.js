import * as T from "three";
// The first twelve portraits are the named cast. Dancers occupy the last two rows.
const ages = [
  72, 23, 40, 32, 43, 51, 65, 27, 38, 76, 48, 35, 29, 26, 42, 38, 50, 54, 22,
  21,
];
const shades = [
  0x962838, 0x176459, 0xbf472c, 0xe9d5b3, 0x693865, 0xd9c7aa, 0x763658,
  0xb63942, 0x64838b, 0xd8c8a8, 0x536072, 0x284a77, 0xe3d2b7, 0xa32f38,
  0x888f9b, 0x795493, 0xf2e2c6, 0x9e3237, 0xbb9a73, 0x247d72,
];
// New residents occupy distinct portrait IDs; existing 0..22 are unchanged.
const newResidents=[
  [36,false,0x4f6d58,14],[33,true,0x914453,13],[44,false,0x50698a,16],[29,true,0xb36b50,17],
  [6,true,0xa44a63,null],[8,false,0x536c96,null],[7,true,0xb18844,null],[9,false,0x4b8068,null],
];
export function identity(index) {
  if(index>=23&&index<31){const [age,woman,tint,portrait]=newResidents[index-23];return {id:index-1,age,woman,elder:false,tint,spirit:false,child:age<12,portrait};}
  const id = index > 10 ? index - 1 : index;
  const woman = [0, 1, 2, 4, 6, 7, 11, 13, 15, 17, 19].includes(id);
  return {
    id,
    age: ages[id],
    woman,
    elder: ages[id] >= 60,
    tint: shades[id],
    spirit: index === 10,
  };
}
const ink = 0x202438,
  gold = 0xf4ba62,
  red = 0xad2836;
const C = (c) => new T.Color(c);
const textiles = new Map();
function weave(tone, edge, pattern) {
  const key = [tone, edge, pattern].join("-");
  if (textiles.has(key)) return textiles.get(key);
  const n = 256,
    data = new Uint8Array(n * n * 4),
    base = C(tone),
    stripe = C(edge),
    pale = C(gold),
    col = C(0);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.min(y, 255 - y),
        a = Math.abs((x % 16) - 8),
        b = Math.abs((y % 16) - 8);
      col.copy(base);
      if (d < 22 || pattern === 2) {
        col.copy(stripe);
        if (a + b < 7 !== a + b < 4) col.copy(pale);
        if (a + b <= 3 || a + b > 12) col.copy(base);
      } else if (d < 26 || d === 32) col.copy(pale);
      else if (
        pattern === 1 &&
        (((x + 8 * Math.floor(y / 16)) % 16) - 8) ** 2 + b * b < 3
      )
        col.lerp(pale, 0.52);
      const thread =
        0.91 +
        0.05 * Math.sin(7 * x + 3 * y) +
        0.055 * ((x + y) % 2) +
        0.04 * Math.cos(y * 0.48);
      col.multiplyScalar(thread).convertLinearToSRGB();
      const k = (y * n + x) * 4;
      data[k] = Math.min(255, 255 * col.r);
      data[k + 1] = Math.min(255, 255 * col.g);
      data[k + 2] = Math.min(255, 255 * col.b);
      data[k + 3] = 255;
    }
  const tex = new T.DataTexture(data, n, n);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.wrapS = T.RepeatWrapping;
  tex.needsUpdate = true;
  const m = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.94,
    side: T.DoubleSide,
  });
  textiles.set(key, m);
  return m;
}
// Sew a continuous hem to the pelvis and blend the two sides into the walking legs.
function wrap(rig, model, top, bottom, width, material, sash = false) {
  const p = [],
    uv = [],
    indices = [],
    weights = [],
    faces = [],
    rings = 20,
    segments = 80;
  const bone = (n) => rig.bones.findIndex((b) => b.name === n);
  const pelvis = bone("pelvis"),
    spine = bone("spine_02"),
    thigh = [bone("thigh_r"), bone("thigh_l")],
    calf = [bone("calf_r"), bone("calf_l")];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= segments; i++) {
      const u = i / segments,
        v = j / rings,
        t = u * Math.PI * 2,
        y = top + (bottom - top) * v;
      const x = Math.sin(t),
        z = -Math.cos(t),
        fold = 1 + (0.012 + 0.023 * v) * Math.sin(18 * t + 0.8 * v);
      const radius =
        (sash ? 0.234 : 0.218 + (width - 0.218) * Math.sqrt(v)) * fold;
      p.push(
        radius * x,
        y + 0.006 * Math.sin(3 * t + v * 3),
        0.05 + z * (sash ? 0.192 : 0.181 + v * 0.068) * fold,
      );
      uv.push(u, v);
      let k = j * (segments + 1) + i;
      if (i < segments && j < rings)
        faces.push(
          k,
          k + 1,
          k + segments + 1,
          k + 1,
          k + segments + 2,
          k + segments + 1,
        );
      const l = T.MathUtils.smoothstep(x, -0.68, 0.68),
        knees = T.MathUtils.smoothstep(0.59 - y, 0, 0.24),
        legs = T.MathUtils.smoothstep(0.98 - y, 0, 0.23);
      if (y >= 0.91) {
        const w = T.MathUtils.smoothstep(y, 0.94, 1.1);
        indices.push(pelvis, spine, 0, 0);
        weights.push(1 - w, w, 0, 0);
      } else if (y > 0.59) {
        indices.push(pelvis, thigh[0], thigh[1], 0);
        weights.push(1 - legs, legs * (1 - l), legs * l, 0);
      } else {
        indices.push(thigh[0], thigh[1], calf[0], calf[1]);
        weights.push(
          (1 - l) * (1 - knees),
          l * (1 - knees),
          (1 - l) * knees,
          l * knees,
        );
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.computeVertexNormals();
  const item = new T.SkinnedMesh(g, material);
  item.name = sash ? "Patuka" : bottom < 0.5 ? "Gunyu" : "Daura hem";
  item.bind(rig, new T.Matrix4());
  item.castShadow = item.receiveShadow = true;
  item.frustumCulled = false;
  model.add(item);
}
export function dress(profile, rig, model, head, neck, mesh, details) {
  const { woman, id, tint, elder, child } = profile;
  const border = id % 3 === 1 ? 0xd99a40 : red;
  const dark = [0x30243a, 0x203549, 0x262529, 0x4c222a, 0x103c37][id % 5];
  if(child){
    // Soft patterned everyday tunic over trousers; no adult ornaments.
    wrap(rig,model,1.07,.64,.265,weave(tint,dark,1));
    wrap(rig,model,1.10,1.02,0,weave(dark,0xd8b56b,2),true);return;
  }
  wrap(
    rig,
    model,
    1.07,
    woman ? 0.23 + 0.025 * (id % 4) : 0.665,
    woman ? 0.34 : 0.273,
    weave(woman ? dark : tint, woman ? border : dark, woman ? 1 : 0),
  );
  wrap(
    rig,
    model,
    1.125,
    1.003,
    0,
    weave(woman ? (id % 2 ? 0xead4a2 : 0xae2936) : dark, woman ? dark : red, 2),
    true,
  );
  const brocade = weave(
    id % 2 ? red : ink,
    id % 3 === 1 ? 0x45726b : 0xb74d37,
    2,
  );
  if (!woman) {
    const cap = new T.CylinderGeometry(0.091, 0.117, 0.12, 36, 5);
    const v = cap.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const h = (v.getY(i) + 0.06) / 0.12;
      v.setY(
        i,
        v.getY(i) +
          h * (0.24 * v.getX(i) - (0.024 * Math.abs(v.getZ(i))) / 0.091),
      );
    }
    cap.computeVertexNormals();
    mesh(head, cap, brocade, 0, 0.202, 0.036, 1, 1, 1.19);
  } else {
    mesh(
      head,
      new T.CylinderGeometry(0.112, 0.116, 0.046, 36, 2, true),
      brocade,
      0,
      0.15,
      0.035,
      1,
      1,
      1.18,
    ).rotation.x = -0.11;
    if (elder)
      mesh(
        head,
        new T.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, 1.46),
        weave(tint, red, 1),
        0,
        0.123,
        0.021,
        0.119,
        0.132,
        0.15,
      );
    const beads = new T.MeshStandardMaterial({
      color: id % 2 ? 0x0c6956 : 0xb92224,
      roughness: 0.42,
    });
    const thread = new T.CatmullRomCurve3([
      new T.Vector3(-0.115, 0.006, 0.05),
      new T.Vector3(-0.113, -0.076, 0.166),
      new T.Vector3(0, -0.179, 0.207),
      new T.Vector3(0.113, -0.076, 0.166),
      new T.Vector3(0.115, 0.006, 0.05),
    ]);
    mesh(
      neck,
      new T.TubeGeometry(thread, 28, 0.013, 6),
      beads,
      0,
      0,
      0,
      1,
      1,
      1,
    );
    details.push(
      mesh(
        neck,
        new T.SphereGeometry(1, 16, 10),
        new T.MeshStandardMaterial({
          color: gold,
          roughness: 0.39,
          metalness: 0.38,
        }),
        0,
        -0.19,
        0.21,
        0.023,
        0.027,
        0.009,
      ),
    );
  }
}
export function blouse(mat, woman) {
  mat.customProgramCacheKey = () => (woman ? "cholo" : "daura");
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 garment;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngarment=position;",
      );
    s.fragmentShader =
      "varying vec3 garment;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
 vec3 q=garment;float across=q.x+(1.45-q.y)*.64-.064;
 float trim=1.-smoothstep(.009,.014,abs(across));
 float front=smoothstep(.08,.17,q.z)*step(1.11,q.y)*step(q.y,1.52);
 float stripe=1.-smoothstep(.001,.0025,abs(abs(across)-.019));
 float fiber=dot(texture2D(map,vMapUv).rgb,vec3(.333));
 diffuseColor.rgb*=.58+1.9*fiber;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.037,.022),trim*front);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.52,.21),stripe*front);
 `,
      );
  };
}
