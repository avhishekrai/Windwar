import {openRooms,furnish} from "./interiors.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import streetUrl from "../old-quarter.glb?url";
import { oldTown } from "./district.js";
import { modelBuffer } from "./modelBuffer.js";

// Spatial index for the actual walls, rubble and fences, leaving gaps passable.
function streetCollision(geometries) {
  const cells = new Map(),
    bounds = new T.Box3(),
    probe = new T.Box3();
  const cell = (x) => Math.floor(x / 4);
  function eachCell(box, visit) {
    for (let i = cell(box.min.x); i <= cell(box.max.x); i++)
      for (let j = cell(box.min.z); j <= cell(box.max.z); j++)
        if (visit(i * 4096 + j)) return true;
    return false;
  }
  for (const g of geometries) {
    const p = g.attributes.position,
      idx = g.index,
      point = (i) =>
        new T.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i);
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      const tri = new T.Triangle(point(i), point(i + 1), point(i + 2));
      bounds.setFromPoints([tri.a, tri.b, tri.c]);
      if (bounds.max.y < oldTown.y + 0.18 || bounds.min.y > oldTown.y + 8)
        continue;
      eachCell(bounds, (key) => {
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(tri);
      });
    }
  }
  return (x, y, z, r, h) => {
    if (Math.abs(x - oldTown.x) > 90 + r || Math.abs(z - oldTown.z) > 112 + r)
      return false;
    probe.min.set(x - r, y, z - r);
    probe.max.set(x + r, y + h, z + r);
    return eachCell(probe, (key) => {
      const list = cells.get(key);
      if (list)
        for (const tri of list) if (probe.intersectsTriangle(tri)) return true;
    });
  };
}

export async function loadOldTown(world) {
  const data = await modelBuffer(await fetch(streetUrl));
  const gltf = await new GLTFLoader().parseAsync(data, "");
  const batches = new Map(),
    colliders = [];
  const root = new T.Group();
  root.name = "Greyhaven • Old Quarter";
  const scale = 6,
    streetY = -0.055366;
  const placement = new T.Matrix4()
    .makeScale(scale, scale, scale)
    .setPosition(oldTown.x, oldTown.y + 0.065 - scale * streetY, oldTown.z);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const g = obj.geometry.clone().applyMatrix4(obj.matrixWorld);
    g.computeBoundingBox();
    const b = g.boundingBox;
    // Seat the raised western apartment block on the same grade as its neighbours.
    if (b.max.x < -10 && b.min.z < -4) g.translate(0, -0.37, 0);
    g.applyMatrix4(placement);
    // The source road dips up to 2.6 m below grade. Preserve its UVs and
    // shallow relief while keeping the asphalt over the terrain collider.
    if (b.max.y < oldTown.y + .1 && b.min.y < oldTown.y - 2) {
      const p = g.attributes.position;
      for(let i=0;i<p.count;i++) p.setY(i,oldTown.y+.037+(p.getY(i)-oldTown.y)*.012);
      g.computeVertexNormals();
      g.computeBoundingBox();
    }
    openRooms(g);
    const mat = obj.material;
    if (mat.map) mat.map.anisotropy = 4;
    if (mat.transparent) {
      mat.transparent = false;
      mat.alphaTest = 0.38;
    }
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(g);
    if (b.max.y > oldTown.y + 0.18) colliders.push(g);
  });
  for (const [mat, list] of batches) {
    const mesh = new T.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  world.shopAt = furnish(root,colliders);
  world.oldTownBlock = streetCollision(colliders);
  world.scene.add(root);
}
