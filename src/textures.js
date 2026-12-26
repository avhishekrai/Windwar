import * as T from "three";
import { displacementMap } from "./renderMaps.js";

// Vite serves the original JPEG files. The single-file export supplies the
// same bytes in a JSON block so loading never depends on a texture CDN.
const embedded = JSON.parse(
  document.getElementById("polyhaven-data")?.textContent || "{}",
);
const loader = new T.TextureLoader();
const pending = [];
function load(id, channel) {
  const name = id + "_" + channel + ".jpg";
  let texture;
  pending.push(
    new Promise((resolve, reject) => {
      texture = loader.load(
        embedded[name] || "/polyhaven/" + name,
        resolve,
        undefined,
        () => reject(Error("Could not load " + name)),
      );
    }),
  );
  texture.name = name;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  if (channel === "Diffuse") texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function set(id) {
  const arm = load(id, "arm");
  return {
    map: load(id, "Diffuse"),
    normalMap: load(id, "nor_gl"),
    aoMap: arm,
    roughnessMap: arm,
    metalnessMap: arm,
  };
}
export const pine = set("pine_bark"),
  grass = set("grass_ground"),
  trail = set("stony_dirt_path"),
  rock = set("rock_01");
export const texturesReady = Promise.all(pending);
export function tuneSurfaceTextures(renderer,q){const limit=renderer.capabilities.getMaxAnisotropy();const all=new Set([pine,grass,trail,rock].flatMap(m=>Object.values(m)));for(const t of all){t.anisotropy=Math.min(limit,[2,4,8,16][q]);t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;}}
const rockHeight = displacementMap();
export function rockMaterial(tint) {
  return new T.MeshStandardMaterial({
    ...rock,
    displacementMap: rockHeight,
    displacementScale: .075,
    displacementBias: -.0375,
    color: tint,
    normalScale: new T.Vector2(1.05, 1.05),
    aoMapIntensity: 0.68,
    roughness: 1,
    metalness: 0,
  });
}
