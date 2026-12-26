import * as T from "three";
import { noise, random, smooth } from "./land.js";

// Local, deterministic maps keep the single-file game usable offline.
function surface(width, height, pixel) {
  const bytes = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      pixel(x, y, bytes, i);
      bytes[i + 3] = 255;
    }
  const map = new T.DataTexture(new Uint8Array(bytes.buffer), width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
export function pelage(fox) {
  const r = random(fox ? 832 : 432),
    w = 1024,
    h = 512;
  const map = surface(w, h, (x, y, data, i) => {
    const patch = noise(x, y, 74) * 35 + noise(x, y, 24) * 23;
    const mottling = noise(x * 0.36, y, 6) * 32;
    const value = 202 + patch + mottling + 24 * r();
    data[i] = value + 7;
    data[i + 1] = value;
    data[i + 2] = value - 4;
  });
  // Tapered guard hairs run back and down, with longer tufts on the fox.
  const pixels = map.image.data;
  for (let j = 0; j < 58500; j++) {
    const x = r() * w,
      y = r() * h,
      len = (fox ? 11 : 7) + r() * (fox ? 29 : 16);
    const direction = 0.31 + noise(x, y, 96) * 0.67 + (r() - 0.5) * 0.52;
    const tone = r() < 0.45 ? 65 + r() * 82 : 242 + r() * 30;
    for (let k = 0; k < len; k++) {
      const t = k / len,
        dy = y - direction * k - 2 * t * t;
      const i = 4 * ((Math.floor(dy) & 511) * w + ((x - k) & 1023));
      const opacity = (0.22 + 0.46 * Math.sin(Math.PI * t)) * (1 - t * 0.46);
      for (let c = 0; c < 3; c++)
        pixels[i + c] += opacity * (Math.min(255, tone) - pixels[i + c]);
    }
  }
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.0022,
    vertexColors: true,
    roughness: 0.91,
  });
}
export function bowSurfaces() {
  const r = random(5433);
  const grain = surface(256, 1024, (x, y, b, i) => {
    const p =
      x +
      noise(x, y * 0.21, 55) * 21 +
      noise(x, y * 0.14, 14) * 5 +
      2 * Math.sin(y * 0.018);
    const line = Math.pow(0.5 + 0.5 * Math.cos(p * 0.72), 5);
    const v =
      218 +
      noise(p, y * 0.04, 10) * 59 -
      49 * line +
      noise(p, y * 0.09, 2) * 44 +
      r() * 14;
    b[i] = v + 9;
    b[i + 1] = v;
    b[i + 2] = v - 9;
  });
  const leather = surface(256, 512, (x, y, b, i) => {
    const row = (y + x * 0.125) % 32;
    const seam = smooth(0, 3, row) * smooth(32, 29, row);
    const edge = 32 * Math.exp(-((row - 4) ** 2) / 2);
    const v =
      (173 +
        noise(x, y, 12) * 34 +
        noise(x, y, 2) * 59 +
        r() * 53 +
        edge +
        row * 0.54) *
      (0.37 + 0.63 * seam);
    b[i] = v + 9;
    b[i + 1] = v;
    b[i + 2] = v - 5;
  });
  const weave = surface(256, 256, (x, y, b, i) => {
    const v =
      183 +
      20 * Math.cos(((x + y) * Math.PI) / 2) +
      25 * Math.sin(((x - y) * Math.PI) / 4) +
      r() * 38 +
      noise(x, y, 15) * 45;
    b[i] = v;
    b[i + 1] = v;
    b[i + 2] = v;
  });
  const cloth = (color) =>
    new T.MeshStandardMaterial({
      map: weave,
      bumpMap: weave,
      bumpScale: 0.001,
      color,
      roughness: 0.91,
    });
  return {
    wood: new T.MeshStandardMaterial({
      map: grain,
      bumpMap: grain,
      bumpScale: 0.0013,
      roughness: 0.42,
    }),
    wrap: new T.MeshStandardMaterial({
      map: leather,
      bumpMap: leather,
      bumpScale: 0.0024,
      color: 0x8a5333,
      roughness: 0.69,
    }),
    glove: cloth(0x474a4e),
    sleeve: cloth(0x59636d),
  };
}
