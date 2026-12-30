import {progressStorage} from "./climbPractice.js";
import {trekWaypoints,viewpointSite,summitApproachSite} from "./gokyoRoute.js";
import {alpineSites} from "./himalaya.js";
import {landmarks} from "./valleyMap.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { height, random, noise } from "./land.js";
import { rockMaterial } from "./textures.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {buildCity} from "./city.js";
import {district,oldTown,oldLot} from "./district.js";
export const sites = [
  ["Sunrise Ridge", 0, 0, 10],
  ...landmarks,
  ...alpineSites,
  ["Summit rope approach",0,-800,20],
  ...[...trekWaypoints,viewpointSite,summitApproachSite].map(([name,x,z])=>[name,x,z,25]),
  ["The Watch Gate", 18, -36, 9],
  ["Juniper Hollow", -64, -63, 11],
  ["Old Quarter", oldTown.x, oldTown.z, 60],
  ["Greyhaven", district.x, district.z, 75],
  ["Whiteveil Falls", -155, -299, 44],
  ["Alder Lake", 0, -234, 136],
  ["The Stone Span", 154, -110, 12],
  ["Windglass Summit", -1900, -3180, 65],
  ["Tern Ridge", 4750, -525, 80],
  ["West Gokyo Lake", -745, -600, 150],
  ["The Old Crossing", -780, 520, 14],
  ["Foxglove Shelter", -510, 480, 14],
];
export function places(world, ui, photo) {
  buildCity(world);
  const rand = random(128),
    stone = [];
  const material = rockMaterial(0xddcdb4);
  const cliff = rockMaterial(0xd1c9c2);
  const solids = world.landmarks;
  function block(x, y, z, w, h, d, angle = 0) {
    let g = new RoundedBoxGeometry(w, h, d, 2, 0.08);
    g.rotateZ(angle);
    g.rotateY((rand() - 0.5) * 0.13);
    g.translate(x, y, z);
    stone.push(g);
    solids.push([x, y - h / 2, z, Math.max(w, d) * 0.49, h]);
  }
  function arch(x, z) {
    let y = height(x, z);
    for (let side of [-1, 1]) {
      let a = x + side * 2.27;
      for (let j = -4; j < 6; j++)
        block(a, y + 0.27 + j * 0.54, z, 1 + rand() * 0.17, 0.535, 1.3);
      for (let j = 0; j < 7; j++) {
        let b = a + side * (1.21 + j * 1.05);
        for (let k = 0; k < Math.floor(1 + rand() * 4); k++)
          block(b, height(b, z) + k * 0.53, z, 1.05, 0.55, 1.09);
      }
    }
    for (let i = 0; i < 15; i++) {
      let a = ((i + 0.5) * Math.PI) / 15;
      block(
        x + Math.cos(a) * 2.27,
        y + 3.24 + Math.sin(a) * 2.27,
        z,
        i === 7 ? 1.33 : 1,
        0.48,
        1.26,
        a,
      );
    }
  }
  arch(18, -36);
  arch(-780, 520);
  const crags = [];
  function boulder(x, y, z, w, h, d) {
    const g = new T.IcosahedronGeometry(1, 3),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i);
      const s = 1 + noise(a + b, c, 0.69) * 0.48 + noise(c, b, 0.29) * 0.24;
      p.setXYZ(i, a * s * w, b * s * h, c * s * d);
    }
    g.translate(x, y, z);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        uv.getX(i) * Math.max(1, 2.5 * w),
        uv.getY(i) * Math.max(1, 1.3 * h),
      );
    g.computeVertexNormals();
    crags.push(g);
    solids.push([x, y - h, z, Math.min(w, d) * 0.87, h * 2]);
  }
  function shelter(x, z, open) {
    const base = height(x, z);
    for (let j = -2; j <= 2; j++) {
      for (let s of [-1, 1])
        boulder(x + s * 4, base + 1, z + j * 2, 2.55, 4 + rand(), 2.5);
      boulder(x, base + 4.85, z + j * 2, 5.6, 1.65, 3);
    }
    if (!open) boulder(x, base + 1, z - 5, 4.7, 3.7, 2.2);
  }
  shelter(-64, -63, false);
  shelter(154, -110, true);
  shelter(-510, 480, false);
  for (let i = 0; i < 44; i++) {
    let x = -155 + (i % 2 ? 1 : -1) * (18 + rand() * 65),
      z = -303 - rand() * 42;
    let h = height(x, z);
    if (h > 1)
      boulder(x, h - 6, z, 5 + rand() * 6, 8 + rand() * 16, 5 + rand() * 6);
  }
  for (let pieces of [stone, crags]) {
    let mesh = new T.Mesh(
      mergeGeometries(pieces),
      pieces === stone ? material : cliff,
    );
    mesh.castShadow = pieces === stone;
    mesh.receiveShadow = true;
    world.scene.add(mesh);
  }
  const journal = document.getElementById("journal"),
    prompt = document.getElementById("prompt");
  let visited=new Set(),active,notice=0;
  try{const saved=JSON.parse(progressStorage().getItem("windward.sites")||"[]");if(Array.isArray(saved))visited=new Set(saved.filter(v=>typeof v==="string"));}catch{}
  ui.discoveredSites=()=>[...visited];
  addEventListener("keydown", (e) => {
    if (
      !ui.boat.aboard &&
      !ui.boat.canBoard(ui.player) &&
      !ui.paused && !ui.cinematic &&
      active &&
      e.code === "KeyE" &&
      !e.repeat
    )
      photo();
  });
  visited=new Set([...visited].filter(name=>sites.some(s=>s[0]===name)));
  return (p, dt) => {
    let found = sites.find(([name, x, z, r]) => name==="Old Quarter"?oldLot(p.x,p.z):Math.hypot(p.x - x, p.z - z) < r);
    if (found !== active || !journal.textContent) {
      active = found;
      if (found && !visited.has(found[0])) {
        visited.add(found[0]);
        try{progressStorage().setItem("windward.sites", JSON.stringify([...visited]));}catch{}
        notice = found === sites[0] ? 0 : 3;
      }
      journal.textContent =
        visited.size +
        " of " +
        sites.length +
        " discovered · " +
        [...visited].join(" / ");
    }
    document.getElementById("location").textContent =
      found?.[0]==="The Broken Crossing"&&ui.campInfo?.().bridge?"Blue Thread Bridge":found?.[0] ??
      (ui.chore?.climb?"Everest · South Ridge":p.y > 280
        ? "The High Divide"
        : Math.hypot(p.x, p.z) > 3920
          ? "Himalayan Highlands"
          : p.y < 0
            ? "Stillwater"
            : world.alpineTrek?"Gokyo Valley":"Kirat Foothills");
    if (!found) notice = 0;
    notice -= dt;
    prompt.textContent =
      notice > 0
        ? "Discovered · " + found?.[0]
        : found && found !== sites[0]
          ? "E　 Frame this view"
          : "";
  };
}
