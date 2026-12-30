import {inTrekRegion} from "./gokyoRoute.js";
import {houseVegetationClear,pavilionVegetationClear} from "./vegetationFootprints.js";
import {wildlifeAllowed, shrineClear,harvestClear} from "./valleyMap.js";
import {cityLot} from "./district.js";
import TerrainWorker from "./terrain.worker.js?worker&inline";
import * as T from "three";
import { tile, height } from "./land.js";
import { grove, meadow, meadowWork, remove } from "./flora.js";
import { groundMaterial } from "./material.js";
import { obstacleCache,terrainTileRadius } from "./performance.js";
export class World {
  constructor(scene, q) {
    this.scene = scene;
    this.wildlifeAllowed=wildlifeAllowed;
    this.q = q;
    this.mat = groundMaterial(false,q);
    this.far = groundMaterial(true,q);
    this.map = new Map();
    this.queue = [];
    this.done = [];
    this.busy = new Set();
    this.evictionQueue=new Map();this.renderBudget=0;
    this.landmarks = [];
    this.obstacleCache = obstacleCache();
    this.workers = Array.from(
      { length: Math.min(4, Math.max(2, navigator.hardwareConcurrency - 2)) },
      () => {
        let w = new TerrainWorker();
        w.onmessage = (e) => {
          this.done.push(e.data);
          w.id = null;
          this.pump();
        };
        return w;
      },
    );
  }
  pump() {
    for (let w of this.workers)
      if (!w.id && this.queue.length && this.done.length < 12) {
        let item = this.queue.shift();
        w.id = item.id;
        this.busy.add(w.id);
        w.postMessage({...item,q:this.q});
      }
  }
  update(x, z) {
    this.alpineTrek=inTrekRegion(x,z);
    const cx = Math.floor(x / tile),
      cz = Math.floor(z / tile),
      r = terrainTileRadius(this.q,this.renderBudget,this.alpineTrek);
    if (this.center !== cx + "," + cz || this.radius!==r) {
      this.center = cx + "," + cz;this.radius=r;
      this.queue = [];
      this.wanted = new Map();
      for (let i = cx - r; i <= cx + r; i++)
        for (let j = cz - r; j <= cz + r; j++) {
          let d = Math.hypot(i + 0.5 - x / tile, j + 0.5 - z / tile);
          if (d > r + 0.7) continue;
          let id = i + "," + j,
            l = d < 1.52 ? 0 : d < 2.95 ? 1 : d < 4.5 ? 2 : d < 6.45 ? 3 : 4;
          this.wanted.set(id, l);
          if (this.map.get(id)?.l !== l && !this.busy.has(id))
            this.queue.push({
              id,
              i,
              j,
              l,
              priority: d + (j >= cz ? 3 : 0) + Math.abs(i - cx) * 0.36,
            });
        }
      this.queue.sort((a, b) => a.priority - b.priority);
      for (let [id, c] of this.map){
        if (!this.wanted.has(id)) {c.group.visible=false;this.evictionQueue.set(id,c);}
        else{c.group.visible=true;this.evictionQueue.delete(id);}
      }
    }
    // Hide obsolete terrain instantly but spread geometry disposal across
    // frames. A return from Everest no longer destroys hundreds of GPU objects
    // in one frame. Reuse a tile if the player turns back before disposal.
    const trimStart=performance.now();let removed=0;
    for(const [id,c] of this.evictionQueue){
      if(removed>=5||(removed>0&&performance.now()-trimStart>1.4))break;
      this.evictionQueue.delete(id);
      if(this.wanted.has(id)||this.map.get(id)!==c)continue;
      remove(c.group);this.map.delete(id);removed++;
    }
    const installStart = performance.now();
    for (let t = 0; t < Math.max(1,3-this.renderBudget) && this.done.length && (t === 0 || performance.now() - installStart < 3); t++) {
      let data = this.done.shift(),
        { id, l, pos, norm, layers, indices } = data;
      this.busy.delete(id);
      if (!this.wanted.has(id)) continue;
      if (this.wanted.get(id) !== l)
        this.queue.unshift({
          i: data.i,
          j: data.j,
          id,
          l: this.wanted.get(id),
        });
      if (this.map.has(id)) remove(this.map.get(id).group);
      let g = new T.BufferGeometry();
      for (let [name, array, n] of [
        ["position", pos, 3],
        ["normal", norm, 3],
        ["biome", layers, 4],
      ])
        g.setAttribute(name, new T.BufferAttribute(array, n));
      g.setIndex(new T.BufferAttribute(indices, 1));
      let group = new T.Group(),
        mesh = new T.Mesh(g, l > 1 ? this.far : this.mat);
      group.matrixAutoUpdate=false;group.updateMatrix();mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      mesh.receiveShadow = l === 0;
      mesh.castShadow = l === 0 && this.q > 1;
      group.add(mesh);
      this.scene.add(group);
      const { solid, init, refresh } = grove(group, data, this.q);
      init(x, z);
      this.map.set(id, { l, group, pos, solid, refresh });
    }
    this.pump();
    if (
      this.treeX === undefined ||
      Math.hypot(x - this.treeX, z - this.treeZ) > 6
    ) {
      this.treeX = x;
      this.treeZ = z;
      this.treeRefresh=[...this.map.values()].filter(c=>c.refresh);
    }
    // Change nearby tree LODs separately rather than rebuilding every near tile in one frame.
    if(this.treeRefresh?.length){const c=this.treeRefresh.shift();if(c.group.parent&&c.group.visible)c.refresh(x,z);}
    this.obstacles = this.obstacleCache(this.map, cx, cz);
    const moveGrass=Math.hypot(x-this.gx,z-this.gz)>5;
    const forced=this.gx===Infinity;
    if((!this.grass&&this.map.size>=12)||forced||(!this.grassWork&&moveGrass)){
      const gx=Math.round(x/4)*4,gz=Math.round(z/4)*4;
      const args=[this.scene,gx,gz,(a,b)=>this.sample(a,b),this.q,
        (a,b,pad=.42)=>inTrekRegion(a,b)||cityLot(a,b)||shrineClear(a,b)||harvestClear(a,b)||houseVegetationClear(this.household?.doors,a,b,pad)||pavilionVegetationClear(a,b,pad)||this.woodWaterClear?.(a,b)||this.campClear?.(a,b,pad)];
      if(forced||!this.grass||Math.hypot(x-this.gx,z-this.gz)>36){
        this.grassWork=null;
        if(this.grass)remove(this.grass);
        this.grass=meadow(...args);this.gx=gx;this.gz=gz;
      }else this.grassWork={work:meadowWork(...args),gx,gz};
    }
    if(this.grassWork){
      const p=this.grassWork,start=performance.now();
      // Keep the existing meadow visible until its replacement is complete.
      do{
        const next=p.work.next();
        if(next.done){remove(this.grass);this.grass=next.value;this.gx=p.gx;this.gz=p.gz;this.grassWork=null;break;}
      }while(performance.now()-start<2);
    }
  }
  heightAt(x, z) { return this.sample(x, z, true); }
  sample(x, z, heightOnly = false) {
    let i = Math.floor(x / tile),
      j = Math.floor(z / tile),
      c = this.map.get(i + "," + j);
    if (!c) return heightOnly ? height(x, z) : { h: height(x, z), slope: 0 };
    let n = 128 >> c.l,
      a = (x / tile - i) * n,
      b = (z / tile - j) * n,
      k = Math.floor(b) * (n + 1) + Math.floor(a),
      u = a % 1,
      v = b % 1;
    let get = (l) => c.pos[l * 3 + 1],
      A = get(k),
      B = get(k + 1),
      C = get(k + n + 1),
      D = get(k + n + 2);
    if (heightOnly) return u + v < 1
      ? A + (B - A) * u + (C - A) * v
      : D + (B - D) * (1 - v) + (C - D) * (1 - u);
    return u + v < 1
      ? {
          h: A + (B - A) * u + (C - A) * v,
          slope: (Math.hypot(B - A, C - A) * n) / tile,
        }
      : {
          h: D + (B - D) * (1 - v) + (C - D) * (1 - u),
          slope: (Math.hypot(B - D, C - D) * n) / tile,
        };
  }
  blocked(x, y, z, r, h) {
    const overlaps = ([a, b, c, radius, size]) =>
      y + h > b &&
      y < b + size &&
      (a - x) ** 2 + (c - z) ** 2 < (r + radius) ** 2;
    return !!(
      this.gokyoBlock?.(x,y,z,r,h) || this.houseBlock?.(x,y,z,r,h) || this.familyRoofBlock?.(x,y,z,r,h) || this.oldTownBlock?.(x,y,z,r,h) || this.cityBlock?.(x,y,z,r,h) || this.campBlock?.(x, y, z, r, h) ||
      this.landmarks.some(overlaps) ||
      this.obstacles
        ?.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8))
        ?.some(overlaps)
    );
  }
}
