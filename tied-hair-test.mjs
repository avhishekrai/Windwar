import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
T.TextureLoader.prototype.load=()=>new T.Texture();
globalThis.fetch=async url=>{const b=fs.readFileSync("public/"+String(url).split("/").filter(Boolean).join("/"));return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const {loadHero}=await import("./src/hero.js");
const hero=await loadHero({appearance:"refined"}),h=hero.visual.hairstyle,geo=hero.visual.mesh.geometry;
assert(h.group.parent===hero.visual.lookup.Head&&h.bun.visible&&h.tie.visible);
assert(h.locks.parent===h.group&&h.fibers.parent===hero.visual.lookup.Head&&h.fibers.userData.strandCount>=80);
assert(geo.attributes.hairMask.count===geo.attributes.position.count);
assert(geo.attributes.hairMask.array.filter(v=>v>.5).length>10000);
const p=geo.attributes.position;
for(let i=0;i<p.count;i++){assert([p.getX(i),p.getY(i),p.getZ(i)].every(Number.isFinite));if(p.getZ(i)>.045&&p.getY(i)<1.775&&p.getY(i)>1.635)assert(geo.attributes.hairMask.getX(i)===0,"face must be protected");}
const local=h.group.position.clone();
for(const clip of Object.keys(hero.clips)){hero.animate(clip,.05);hero.syncVisual();assert(h.group.position.distanceTo(local)<1e-9);const world=h.group.getWorldPosition(new T.Vector3()),head=hero.visual.lookup.Head.localToWorld(local.clone());assert(world.distanceTo(head)<1e-7);}
assert(h.bun.material.roughness>.7&&h.bun.material.map?.isTexture);
console.log("Verified protected facial skin, separate textured bun and hair tie, exact head-bone attachment across all clips.");
