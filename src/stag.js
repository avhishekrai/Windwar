import * as T from "three";
const { lerp, clamp, smoothstep } = T.MathUtils;
// Pixel landmarks in the supplied 941 x 1672 portrait. Keep the original
// intact and unwrap each moving section separately on the 3D skeleton.
export function stagMaterial(fur) {
  const map = new T.TextureLoader().load("/spotted-stag.png");
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  fur.map = map;
  fur.bumpMap = map;
  fur.bumpScale = 0.0013;
  return fur;
}
function uv(g, i, u, v) {
  g.attributes.uv.setXY(i, u / 941, 1 - v / 1672);
}
export function stagUV(g, i, region, x, y, z, h, coat, col) {
  // Small solid-colour details use the ivory bib as a neutral swatch.
  let u = 626 + 26 * x,
    v = 729 - 26 * y;
  if (coat) {
    col.setRGB(0.98, 0.95, 0.93);
    if (region === "body") {
      // Follow the curve down each flank rather than projecting through the back.
      const t = clamp((x + 0.726) / 1.414, 0, 1);
      const a = lerp(
        0.5,
        Math.acos(clamp(Math.cos(((i % 25) * Math.PI) / 12), -1, 1)) / Math.PI,
        Math.min(1, Math.sqrt((1 - t) * 8), Math.sqrt(t * 9)),
      );
      const top =
        712 +
        60 * Math.pow(Math.abs(t - 0.42) * 1.8, 2) +
        90 * (1 - smoothstep(t, 0, 0.245));
      const bottom =
        1120 + 29 * smoothstep(t, 0.28, 0.65) - 42 * smoothstep(t, 0.69, 1);
      u = 119 + 390 * t + 19 * Math.sin(a * Math.PI);
      v = lerp(top, bottom, a);
      const brisket = smoothstep(t, 0.82, 1);
      u = lerp(u, 620 + g.attributes.position.getZ(i) * 310, brisket);
      v = lerp(v, 996 - y * 494, brisket);
      col.multiplyScalar(1 - 0.31 * (1 - smoothstep(a, 0, 0.2)));
      col.lerp(new T.Color(1.38, 1.66, 1.93), smoothstep(a, 0.69, 0.9));
    } else if (region === "neck") {
      u = lerp(548, 616, smoothstep(-y, -0.07, 0.15)) + z * 90;
      v = lerp(995, 661, smoothstep(x, -0.09, 0.65));
    } else if (region === "head") {
      const across = clamp(z / 0.132, 0, 1);
      const front = smoothstep(x, 0.08, 0.36);
      u =
        629 +
        (g.attributes.position.getZ(i) < 0 ? -1 : 1) *
          across *
          (49 - 10 * front);
      v = clamp(485 + 164 * x - 283 * y, 438, 568);
      col.multiplyScalar(1 + 0.35 * (1 - front));
      if (y < -0.09) {
        u = 557 + z * 102;
        v = 544 - y * 374;
      }
    } else if (region === "leg") {
      u = lerp(
        455,
        528,
        clamp(
          (x - g.boundingBox.min.x) /
            (g.boundingBox.max.x - g.boundingBox.min.x),
          0,
          1,
        ),
      );
      v = lerp(1241, 933, smoothstep(y, -0.41, 0.16));
    }
  } else if (region === "bib") {
    col.setRGB(1, 1, 1);
    u = 624 + g.attributes.position.getZ(i) * 412;
    v = lerp(978, 662, smoothstep(x, 0, 0.59));
  } else if (region === "ear") {
    col.setRGB(1, 1, 1);
    const t = clamp((z - 0.06) / 0.22, 0, 1);
    u = 507 - 114 * t;
    v = clamp(491 - 86 * t + (0.13 + 0.85 * (z - 0.1) - y) * 300, 393, 492);
  } else if (region === "cannon") {
    col.setRGB(0.98, 0.95, 0.93);
    u = 514 + clamp(x * 370, -13, 15);
    v = lerp(1580, 1395, h);
  } else if (region === "nose") {
    col.setRGB(0.94, 0.94, 0.94);
    u = 632 + g.attributes.position.getZ(i) * 413;
    v = lerp(635, 578, h);
  } else col.multiplyScalar(1.17);
  uv(g, i, u, v);
}

// Main beam and three offset tines per side. Each beam follows the silhouette
// in the portrait, with depth along the forward axis for the side view.
export function rack(sign, add) {
  function beam(rows) {
    const path = new T.CatmullRomCurve3(
      rows.map(
        ([x, y, d]) =>
          new T.Vector3(d, (500 - y) * 0.00155, sign * (x - 622) * 0.00155),
      ),
    );
    const n = rows.length * 5;
    const g = new T.TubeGeometry(path, n, 1, 12, false),
      a = g.attributes.position;
    for (let k = 0; k <= n; k++) {
      const t = path.getUtoTmapping(k / n),
        c = path.getPoint(t);
      const j = Math.min(rows.length - 2, Math.floor(t * (rows.length - 1))),
        f = t * (rows.length - 1) - j;
      const radius = lerp(rows[j][3], rows[j + 1][3], f);
      for (let m = 0; m <= 12; m++) {
        const i = k * 13 + m;
        const p = new T.Vector3()
          .fromBufferAttribute(a, i)
          .multiplyScalar(radius)
          .addScaledVector(c, 1 - radius);
        a.setXYZ(i, p.x, p.y, p.z);
        const v = lerp(232, 131, k / n);
        const center = 854 - 5 * ((v - 185) / 54) ** 2;
        uv(g, i, center + 9 * Math.sin((m * Math.PI) / 6), v);
      }
    }
    g.computeVertexNormals();
    const colors = [];
    for (let i = 0; i < a.count; i++) {
      const light = 0.76 + 0.69 * smoothstep(i / a.count, 0.35, 1);
      colors.push(light, light, light);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    add(g);
  }
  beam([
    [661, 453, 0.036, 0.042],
    [667, 429, 0.02, 0.042],
    [692, 391, 0.002, 0.037],
    [771, 345, -0.05, 0.033],
    [830, 295, -0.102, 0.029],
    [855, 228, -0.147, 0.028],
    [854, 130, -0.163, 0.023],
    [837, 61, -0.129, 0.015],
    [813, 13, -0.087, 0.001],
  ]);
  beam([
    [702, 384, -0.004, 0.023],
    [726, 341, 0.085, 0.018],
    [739, 285, 0.136, 0.012],
    [733, 248, 0.167, 0.001],
  ]);
  beam([
    [846, 240, -0.131, 0.026],
    [817, 190, -0.076, 0.022],
    [771, 153, -0.018, 0.015],
    [736, 111, 0.032, 0.001],
  ]);
  beam([
    [843, 265, -0.123, 0.027],
    [891, 196, -0.17, 0.02],
    [900, 132, -0.189, 0.014],
    [888, 77, -0.18, 0.001],
  ]);
}
