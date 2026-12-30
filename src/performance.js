// Low-overhead helpers shared by gameplay and regression tests.
export function obstacleCache() {
  let centerX, centerZ, sources = [], index = new Map();
  return (tiles, cx, cz) => {
    const next = [];
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cz - 1; j <= cz + 1; j++) next.push(tiles.get(i + "," + j)?.solid);
    if (cx === centerX && cz === centerZ && next.every((s, i) => s === sources[i])) return index;
    centerX = cx; centerZ = cz; sources = next;
    index = new Map();
    for (const solid of sources) for (const row of solid || []) {
      const [x, , z, radius] = row, pad = radius + 1;
      for (let a = Math.floor((x - pad) / 8); a <= Math.floor((x + pad) / 8); a++)
        for (let b = Math.floor((z - pad) / 8); b <= Math.floor((z + pad) / 8); b++) {
          const key = a * 4096 + b;
          let bucket = index.get(key);
          if (!bucket) index.set(key, bucket = []);
          bucket.push(row);
        }
    }
    return index;
  };
}

// Fill a second buffer over several frames. Publish only a complete texture so
// the depth sampler and its world-space origin always describe the same area.
export function incrementalDepth(size, rowsPerFrame = 16) {
  let pending = null;
  return (x, z, origin, sample, publish) => {
    if (pending && (Math.abs(x - pending.x) > 72 || Math.abs(z - pending.z) > 72)) pending = null;
    if (!pending) {
      if (Math.abs(x - origin.x) <= 24 && Math.abs(z - origin.y) <= 24) return false;
      pending = { x: Math.round(x), z: Math.round(z), row: 0, data: new Uint8Array(size * size) };
    }
    const p = pending, end = Math.min(size, p.row + rowsPerFrame);
    for (let row = p.row; row < end; row++) {
      const wz = p.z + row - size / 2;
      for (let col = 0; col < size; col++) {
        const h = sample(p.x + col - size / 2, wz);
        p.data[row * size + col] = Math.min(255, Math.max(0, -h * 26));
      }
    }
    p.row = end;
    if (end !== size) return false;
    publish(p.x, p.z, p.data);
    pending = null;
    return true;
  };
}

// Register materials once when objects enter the scene, rather than walking
// every tree, bone and particle object on every frame.
export function watchScene(root, visit) {
  const watched = new WeakSet();
  function attach(object) {
    if (watched.has(object)) return;
    watched.add(object);
    visit(object);
    object.addEventListener("childadded", e => attach(e.child));
    for (const child of object.children) attach(child);
  }
  attach(root);
}

// Bound actual GPU pixel work, not merely DPR, on large/fullscreen displays.
export function nativeRatio(dpr,width,height){return Math.min(Math.max(.5,dpr||1),Math.sqrt(8294400/Math.max(1,width*height)));}
export function resolutionLimits(q,dpr,width,height,mode="auto") {
  const area=Math.max(1,width*height),native=nativeRatio(dpr,width,height);
  // Native locks the image. Auto starts Ultra at native and backs off only under sustained load;
  // the separate textures, foliage, displacement and other Ultra features are untouched.
  if(mode==="native")return {maximum:native,minimum:native};
  if(q===3&&mode==="auto")return {maximum:native,minimum:Math.min(native,Math.max(.65,native*.78))};
  const maximum=Math.min(native,[.72,.9,1,1.1][q],Math.sqrt([500000,720000,1100000,1500000][q]/area));
  const minimum=Math.min(maximum,[.55,.65,.76,.83][q],Math.max(.48,Math.sqrt([210000,320000,520000,720000][q]/area)));
  return {maximum,minimum};
}
export function renderGovernor() {
  let level=0, slow=0, fast=0;
  return {
    get level(){return level;},
    sample(fps,lateFraction=0){
      // Sustained late frames matter more than the average FPS alone. A rare streaming spike is ignored.
      slow=fps<30||(fps<49&&lateFraction>.20)?slow+1:0;fast=fps>48&&lateFraction<.12?fast+1:0;
      if(slow>=2&&level<2){level++;slow=fast=0;}
      else if(fast>=6&&level>0){level--;slow=fast=0;}
      return level;
    }
  };
}
export function resolutionController(maximum, minimum = .55) {
  let scale = maximum, slow = 0, fast = 0;
  return {
    get scale() { return scale; },
    setBounds(max,min){maximum=max;minimum=Math.min(max,min);scale=Math.max(minimum,Math.min(maximum,scale));return scale;},
    sample(fps,lateFraction=0) {
      slow = fps < 45 || (fps<50&&lateFraction>.25) ? slow + 1 : 0;
      fast = fps > 58 && lateFraction<.12 ? fast + 1 : 0;
      let next = scale;
      if (slow >= 2) { next = Math.max(minimum, scale - (fps < 27 ? .09 : .045)); slow = fast = 0; }
      if (fast >= 4) { next = Math.min(maximum, scale + .025); slow = fast = 0; }
      if (Math.abs(next - scale) < .001) return false;
      scale = next;
      return true;
    },
  };
}

// Fine detail near Kiran stays identical. Only far terrain is shed during
// sustained overload; the mountain panoramas retain their full horizon.
export function terrainTileRadius(q,load=0,alpine=false){
 const base=[6,9,10,12][q]??9;if(alpine)return base;
 return Math.max(5,base-(q>=2?Math.max(0,Math.min(2,load)):load>=2?1:0));
}