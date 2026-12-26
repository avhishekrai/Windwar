import * as T from "three";

// World-space burn marks shared by terrain and instanced vegetation.
export const step = 1.2,
  size = 128;
const pixels = new Uint8Array(size * size);
const texture = new T.DataTexture(pixels, size, size, T.RedFormat);
texture.minFilter = texture.magFilter = T.LinearFilter;
texture.needsUpdate = true;
export const burnMap = { value: texture },
  burnOrigin = { value: new T.Vector2() };
export const burnShader = `
uniform sampler2D burnMap;
uniform vec2 burnOrigin;
float scorchAt(vec2 p){
 vec2 uv=(p-burnOrigin)/${(size * step).toFixed(2)};
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
 return texture2D(burnMap,uv).r;
}
`;
export function paintScars(marks, p) {
  const i = Math.floor(p.x / step) - size / 2,
    j = Math.floor(p.z / step) - size / 2;
  burnOrigin.value.set(i * step, j * step);
  pixels.fill(0);
  for (const a of marks) {
    const x = a.i - i,
      z = a.j - j;
    if (x > 0 && x < size - 1 && z > 0 && z < size - 1)
      pixels[x + z * size] = Math.round(255 * a.char);
  }
  texture.needsUpdate = true;
}
