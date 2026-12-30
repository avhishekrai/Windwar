import {setHouseMaps} from "./houseMaterials.js";
import {snowSurface} from "./snowAccumulation.js";
import * as T from "three";
import {outdoorPBR} from "./pbrMaterials.js";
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
    // Scanned wood and masonry are dielectrics, not layered metals.
  };
}
export const pine = set("pine_bark"),
  grass = set("grass_ground"),
  trail = set("stony_dirt_path"),
  rock = set("rock_01");
const houseMaps=["oak_wood_planks","clay_plaster","rustic_stone_wall","roof_slates_02"].map(set);
setHouseMaps(houseMaps);
// Stacked satellite imagery shares a single sampler across all terrain LODs.
export let mountainAtlas;
pending.push(new Promise((resolve,reject)=>{mountainAtlas=loader.load("/himalaya.jpg",resolve,undefined,()=>reject(Error("Could not load Himalayan atlas")))}));
mountainAtlas.colorSpace=T.SRGBColorSpace;
mountainAtlas.flipY=false;
mountainAtlas.anisotropy=4;
export const texturesReady = Promise.all(pending);
export function tuneSurfaceTextures(renderer,q){const limit=renderer.capabilities.getMaxAnisotropy();const all=new Set([pine,grass,trail,rock,...houseMaps].flatMap(m=>Object.values(m)));for(const t of all){t.anisotropy=Math.min(limit,[2,4,8,16][q]);t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;}}
const rockHeight = displacementMap();
export function rockMaterial(tint, relief = .075) {
  return outdoorPBR(snowSurface(new T.MeshStandardMaterial({
    ...rock,
    displacementMap: rockHeight,
    displacementScale: relief,
    displacementBias: -relief * .5,
    color: tint,
    normalScale: new T.Vector2(1.05, 1.05),
    aoMapIntensity: 0.68,
    roughness: 1,
    metalness: 0,
  })),"rock");
}
