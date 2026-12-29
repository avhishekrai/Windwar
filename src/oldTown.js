import {furnish} from "./interiors.js";
import * as T from "three";
import {oldTown} from "./district.js";
import {originalQuarter} from "./originalQuarter.js";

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

export async function loadOldTown(world){
 const colliders=[],root=new T.Group();
 root.name="Greyhaven • Old Quarter";
 const replacement=originalQuarter(world,root,colliders);
 world.shopAt=furnish(root,colliders);
 world.oldTownBlock=streetCollision(colliders);
 for(const g of colliders)g.dispose();
 world.scene.add(root);
 return {root,...replacement};
}
