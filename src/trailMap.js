import {trekPath,trekWaypoints,viewpointPath,viewpointSite,summitApproachPath,summitApproachSite} from "./gokyoRoute.js";
import { alpineSites, mapWidth, settlementBlend } from "./himalaya.js";
import {baseZ,topZ,lineX,summitPath} from "./summitRoute.js";
import { height, waterLevel, trail } from "./land.js";
import { navigationInfo } from "./navigation.js";

export const mapSpans = [120, 240, 480, 960, 1920, 3840, 7680, 10200];
const validPoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);
export function mapPoint(x, z, view, size = 640) {
  return {
    x: (0.5 + (x - view.x) / view.span) * size,
    y: (0.5 + (z - view.z) / view.span) * size,
    visible:
      Math.abs(x - view.x) <= view.span * 0.5 &&
      Math.abs(z - view.z) <= view.span * 0.5,
  };
}
export function fitSpan(player, target) {
  if (
    !validPoint(player) ||
    !Array.isArray(target) ||
    target.length !== 2 ||
    !target.every(Number.isFinite)
  )
    return 1;
  const required = Math.max(
    120,
    2.6 *
      Math.max(Math.abs(target[0] - player.x), Math.abs(target[1] - player.z)),
  );
  const found = mapSpans.findIndex((v) => v >= required);
  return found < 0 ? mapSpans.length - 1 : found;
}
export function mapMarkers(data, sites) {
  const result = [],
    seen = new Set(data.visited || []);
  for (const [name, x, z] of sites)
    if (
      seen.has(name) ||
      name === "Sunrise Ridge" ||
      alpineSites.some((point) => point[0] === name) || (data.trek&&[...trekWaypoints,viewpointSite,summitApproachSite].some(point=>point[0]===name))
    )
      result.push({ name, x, z, kind: "known" });
  if (validPoint(data.site))
    result.push({
      name: "Your camp",
      x: data.site.x,
      z: data.site.z,
      kind: "camp",
    });
  if (validPoint(data.boat))
    result.push({
      name: "Rowboat",
      x: data.boat.x,
      z: data.boat.z,
      kind: "boat",
    });
  const target = data.objective?.target;
  if (
    Array.isArray(target) &&
    target.length === 2 &&
    target.every(Number.isFinite)
  )
    result.push({
      name: data.objective?.destination || "Current objective",
      x: target[0],
      z: target[1],
      kind: "target",
    });
  if (validPoint(data.player))
    result.push({
      name: "Kiran",
      x: data.player.x,
      z: data.player.z,
      kind: "you",
      heading: data.heading || 0,
    });
  return result;
}
export function terrainInk(h, water, shade = 1, contour = false) {
  const immersed = h < water - 0.15;
  const band = Math.max(0, Math.min(1, (h - 12) / 280));
  const rgb = immersed
    ? [40, 76, 90]
    : [79 + band * 83, 104 + band * 41, 82 + band * 39];
  const light = immersed ? shade * 0.95 : shade * (contour ? 0.73 : 1);
  return rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * light))));
}
function drawTerrain(ctx, view, size, terrain, atlas) {
  // One small raster per map interaction, never sampled each game frame.
  const n = 240,
    step = view.span / n,
    p = new Float32Array(n * n),
    sea = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = view.x + (i + 0.5 - n / 2) * step,
        z = view.z + (j + 0.5 - n / 2) * step,
        k = j * n + i;
      p[k] = height(x, z);
      sea[k] = waterLevel(x, z);
    }
  const tc = terrain.getContext("2d"),
    img = tc.createImageData(n, n),
    interval = view.span <= 480 ? 10 : view.span <= 1920 ? 25 : 60;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        h = p[k],
        a = p[j * n + Math.max(0, i - 1)],
        b = p[Math.max(0, j - 1) * n + i];
      const shade = Math.max(
        0.72,
        Math.min(1.25, 1 + (a - h + b - h) / (step * 4 + 8)),
      );
      const contour =
        h > sea[k] &&
        (Math.floor(h / interval) !== Math.floor(a / interval) ||
          Math.floor(h / interval) !== Math.floor(b / interval));
      const color = terrainInk(h, sea[k], shade, contour);
      const x = view.x + (i + 0.5 - n / 2) * step,
        z = view.z + (j + 0.5 - n / 2) * step;
      // Keep the original satellite sheet continuous at regional scale.
      // Fade into local contours and the playable shoreline as the player zooms.
      const regional = Math.min(1, view.span / 3840);
      const aerial =
        atlas?.image && h > sea[k]
          ? Math.min(0.83, view.span / 3300) *
            (regional + (1 - regional) * settlementBlend(x, z))
          : 0;
      img.data.set([...color, 255 * (1 - aerial)], k * 4);
    }
  // The GLB atlas starts at the south edge. Flip only its Gokyo panel north up.
  ctx.fillStyle = "#102125";
  ctx.fillRect(0, 0, size, size);
  if (atlas?.image) {
    const pixels = (mapWidth * size) / view.span,
      origin = mapPoint(-mapWidth / 2, mapWidth / 2, view, size);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.scale(1, -1);
    ctx.drawImage(
      atlas.image,
      0,
      0,
      atlas.image.width,
      (atlas.image.height * 2) / 3,
      0,
      0,
      pixels,
      pixels,
    );
    ctx.restore();
  }
  tc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrain, 0, 0, size, size);
  // World coordinates, including the generated footpath and north-up grid.
  const grid =
    view.span <= 240
      ? 25
      : view.span <= 960
        ? 100
        : view.span <= 3840
          ? 250
          : 1000;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#d7dcc026";
  ctx.fillStyle = "#fff6e3";
  ctx.shadowColor = "#051016";
  ctx.shadowBlur = 3;
  ctx.font = "11px Segoe UI,sans-serif";
  const startX = Math.ceil((view.x - view.span / 2) / grid) * grid,
    stopX = view.x + view.span / 2;
  for (let x = startX; x <= stopX; x += grid) {
    const u = mapPoint(x, view.z, view, size).x;
    ctx.beginPath();
    ctx.moveTo(u, 0);
    ctx.lineTo(u, size);
    ctx.stroke();
    if (u > 45 && u < size - 35) ctx.fillText(String(x), u + 3, size - 11);
  }
  const startZ = Math.ceil((view.z - view.span / 2) / grid) * grid,
    stopZ = view.z + view.span / 2;
  for (let z = startZ; z <= stopZ; z += grid) {
    const v = mapPoint(view.x, z, view, size).y;
    ctx.beginPath();
    ctx.moveTo(0, v);
    ctx.lineTo(size, v);
    ctx.stroke();
    if (v > 48 && v < size - 28) ctx.fillText(String(z), 7, v - 3);
  }
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "#dbbf84b0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let started = false;
  for (
    let z = Math.max(-200, view.z - view.span / 2);
    z <= Math.min(190, view.z + view.span / 2);
    z += Math.max(0.8, view.span / 400)
  ) {
    const x = trail(z),
      r = mapPoint(x, z, view, size);
    if (!r.visible || height(x, z) < waterLevel(x, z) + 0.1) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(r.x, r.y);
      started = true;
    } else ctx.lineTo(r.x, r.y);
  }
  ctx.stroke();
  ctx.restore();
}
function drawMarker(ctx, mark, view, size) {
  const { x, y, visible } = mapPoint(mark.x, mark.z, view, size);
  if (!visible) return;
  const color = {
    known: "#ead8ac",
    camp: "#9be1a5",
    boat: "#8be1ef",
    target: "#ffd273",
    you: "#fff6de",
  }[mark.kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#112b2d";
  ctx.lineWidth = 2.4;
  ctx.fillStyle = color;
  ctx.shadowColor = "#101e23";
  ctx.shadowBlur = 5;
  if (mark.kind === "you") {
    ctx.rotate(-(mark.heading || 0));
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mark.kind === "target") {
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffdc8c98";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#112b2d";
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeRect(-6, -6, 12, 12);
  } else if (mark.kind === "camp") {
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(-8, -1);
    ctx.lineTo(0, -8);
    ctx.lineTo(8, -1);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, mark.kind === "boat" ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function drawLabels(ctx, marks, view, size) {
  const priority = { you: 0, target: 1, camp: 2, boat: 3, known: 4 },
    boxes = marks
      .map((m) => mapPoint(m.x, m.z, view, size))
      .filter((p) => p.visible)
      .map((p) => ({ x: p.x - 7, y: p.y + 6, w: 14 }));
  for (const mark of [...marks].sort(
    (a, b) => priority[a.kind] - priority[b.kind],
  )) {
    const { x, y, visible } = mapPoint(mark.x, mark.z, view, size);
    if (!visible) continue;
    const strong = mark.kind === "you" || mark.kind === "target",
      offset = mark.kind === "target" ? 20 : 12;
    ctx.save();
    ctx.font = (strong ? "600 15px " : "600 13px ") + "Segoe UI,sans-serif";
    const w = ctx.measureText(mark.name).width + 5;
    const candidates = [
      [x + offset, y + 5],
      [x - offset - w, y + 5],
      [x - w * 0.5, y - offset],
      [x - w * 0.5, y + offset + 11],
      [x + offset, y - 13],
      [x - offset - w, y - 13],
      [x + offset, y + 24],
      [x - offset - w, y + 24],
    ];
    const selected = candidates.find(
      ([a, b]) =>
        a >= 5 &&
        a + w < size - 3 &&
        b >= 16 &&
        b < size - 5 &&
        !boxes.some(
          (q) =>
            a < q.x + q.w &&
            a + w > q.x &&
            b - 14 < q.y + 5 &&
            b + 4 > q.y - 14,
        ),
    );
    if (selected) {
      const [a, b] = selected;
      boxes.push({ x: a, y: b, w });
      ctx.fillStyle =
        mark.kind === "target"
          ? "#ffd273"
          : mark.kind === "you"
            ? "#fff6de"
            : "#ead8ac";
      ctx.strokeStyle = "#0b2428";
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.strokeText(mark.name, a, b);
      ctx.fillText(mark.name, a, b);
    }
    ctx.restore();
  }
}
export function createTrailMap({
  atlas,
  panel,
  canvas,
  summary,
  objective,
  scale,
  sites,
  read,
}) {
  const ctx = canvas.getContext("2d"),
    terrain = document.createElement("canvas");
  terrain.width = terrain.height = 240;
  let open = false,
    index = 1,
    centerMode = "player",
    data = null;
  function centerPoint() {
    if (centerMode === "trek") return {x:605,z:-730};
    if (centerMode === "region") return { x: 0, z: 0 };
    if (Array.isArray(centerMode))
      return { x: centerMode[1], z: centerMode[2] };
    const t = data?.objective?.target;
    return centerMode === "objective" &&
      Array.isArray(t) &&
      t.length === 2 &&
      t.every(Number.isFinite)
      ? { x: t[0], z: t[1] }
      : { x: data.player.x, z: data.player.z };
  }
  function render() {
    if (!open || !data || !validPoint(data.player)) return;
    const center = centerPoint(),
      view = { ...center, span: mapSpans[index] },
      size = canvas.width;
    drawTerrain(ctx, view, size, terrain, atlas);
    if(data.trek||centerMode==="trek"||Array.isArray(centerMode)){
      const line=(path,color,dash)=>{ctx.save();ctx.beginPath();path.forEach(([x,z],i)=>{const p=mapPoint(x,z,view,size);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.lineJoin="round";ctx.lineCap="round";ctx.lineWidth=5;ctx.strokeStyle="#26333a";ctx.stroke();ctx.setLineDash(dash);ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.stroke();ctx.restore();};
      line(trekPath,"#ffdb87",[]);line(viewpointPath,"#9ce9f3",[5,3]);line(summitApproachPath,"#ed9a53",[]);let start=0;
      for(let i=1;i<summitPath.length;i++){
       if(summitPath[i][4]!==summitPath[start][4]||i===summitPath.length-1){
        const rope=summitPath[start][4];line(summitPath.slice(start,i+1),rope?"#ff754b":"#ed9a53",rope?[5,3]:[]);
        start=i;
       }
      }
    }
    if(!data.trek&&Array.isArray(data.route)&&data.route.length>1){
      ctx.save();ctx.beginPath();data.route.forEach(([x,z],i)=>{const p=mapPoint(x,z,view,size);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});
      ctx.lineJoin="round";ctx.lineCap="round";ctx.lineWidth=6;ctx.strokeStyle="#162929";ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle="#ffd273";ctx.setLineDash([6,3]);ctx.stroke();ctx.restore();
    }
    const markers = mapMarkers(data.trek||centerMode==="trek"||Array.isArray(centerMode)?{...data,trek:true}:data, sites);
    for (const marker of markers) drawMarker(ctx, marker, view, size);
    drawLabels(ctx, markers, view, size);
    const target = data.objective?.target,
      hasTarget =
        Array.isArray(target) &&
        target.length === 2 &&
        target.every(Number.isFinite);
    objective.textContent = data.objective?.title || "Explore the valley";
    const nav = navigationInfo(data.player, target, data.heading);
    const destination = panel.querySelector("#map-destination");
    destination.textContent = hasTarget
      ? (data.objective?.destination || "Current objective") +
        (nav?.cardinal ? " · " + nav.cardinal + " " + nav.heading : "")
      : "No fixed waypoint";
    const distance = hasTarget
      ? Math.round(
          Math.hypot(target[0] - data.player.x, target[1] - data.player.z),
        )
      : null;
    summary.textContent =
      (data.objective?.desc || "Explore freely.") +
      (hasTarget ? " • " + distance + " m away." : " No active waypoint.");
    if(!data.trek&&Array.isArray(data.route)&&data.route.length>1){const length=data.route.slice(1).reduce((sum,v,i)=>sum+Math.hypot(v[0]-data.route[i][0],v[1]-data.route[i][1]),0);summary.textContent+=" · Gold dashed line: walkable route, about "+Math.round(length)+" m.";}
    if (Array.isArray(centerMode)) {
      const [name, x, z] = centerMode,
        info = navigationInfo(data.player, [x, z], data.heading);
      objective.textContent = name;
      destination.textContent =
        Math.round(Math.hypot(x - data.player.x, z - data.player.z)) +
        " m" +
        (info?.cardinal ? " · " + info.cardinal + " " + info.heading : "");
      summary.textContent =
        name === "Everest Base Camp"
          ? "Follow the marked glacial moraine trail from Gorak Shep to the expedition tents."
          : "Start beside the sacred turquoise lake and follow the paved village path east to Cho La.";
    }
    if(centerMode==="trek"){objective.textContent="Gokyo to Everest Base Camp";destination.textContent="Cho La • Khumbu • Kala Patthar";summary.textContent="Gold: walk from Gokyo to EBC. Blue: Kala Patthar. Orange: walking approach to climbing station. Dashed red: rope ascent to Everest summit. Press 8 at the orange rope. Compressed game route, not for real hiking.";}
    if (centerMode === "region") {
      objective.textContent = "Gokyo Lakes";
      destination.textContent = "Solukhumbu · Nepal";
      summary.textContent =
        "The village lies between the lakes. Follow the east passage by boat, or head north past the city to the Everest rope.";
    }
    scale.textContent = mapSpans[index] + " m across · north up";
    panel.querySelector("#map-goal").disabled = !Array.isArray(
      data.objective?.target,
    );
    panel.querySelector("#map-in").disabled = index === 0;
    panel.querySelector("#map-out").disabled = index === mapSpans.length - 1;
  }
  return {
    open(mode = "player") {
      data = read();
      index =
        mode === "objective"
          ? fitSpan(data.player, data.objective?.target)
          : data.trek?4:mapSpans.length - 1;
      centerMode = mode === "objective" ? "objective" : data.trek?"trek":"region";
      open = true;
      render();
    },
    close() {
      open = false;
      data = null;
    },
    alpine(i) {
      if (!open || i<0||i>1) return;
      centerMode = i===0?["Gokyo Village",1018,-155]:["Everest Base Camp",395,-1210];
      index = 2;
      render();
    },
    center(which) {
      if (!open) return;
      centerMode = which;
      index =
        which === "trek" ? 4 : which === "region"
          ? mapSpans.length - 1
          : which === "player"
            ? 1
            : fitSpan(data.player, data.objective?.target);
      render();
    },
    zoom(delta) {
      if (!open) return;
      index = Math.max(
        0,
        Math.min(mapSpans.length - 1, index + Math.sign(delta)),
      );
      if (index === mapSpans.length - 1) centerMode = "region";
      render();
    },
  };
}
