import * as T from "three";
import { lineX, baseZ, topZ, nearestSummitRoute, routeDistanceAtZ, routePointAtDistance, summitRouteLength } from "./summitRoute.js";
const { smoothstep: s, clamp } = T.MathUtils;
export function avalanche(world, player, keys) {
  const group = new T.Group();
  world.scene.add(group);
  group.visible = false;
  group.name = "Avalanche runout";
  const snow = new T.MeshStandardMaterial({
    color: 0xdceaf7,
    roughness: 1,
    flatShading: false,
  });
  const blocks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    snow,
    170,
  );
  blocks.frustumCulled = false;
  group.add(blocks);
  const mound = new T.Mesh(new T.SphereGeometry(1, 32, 18), snow);

  const crust = mound.geometry.attributes.position;
  for (let i = 0; i < crust.count; i++) {
    const x = crust.getX(i),
      y = crust.getY(i),
      z = crust.getZ(i);
    const r =
      1 +
      0.08 * Math.cos(x * 7 + y * 5) * Math.sin(z * 11) +
      0.04 * Math.sin(31 * y + 17 * x);
    crust.setXYZ(i, x * r, y * r - 0.36 * z, z * r);
  }
  mound.geometry.computeVertexNormals();
  group.add(mound);
  // Feathered powder billows between the heavier fragments.
  const bytes = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const x = ((i % 64) - 31.5) / 32,
      y = ((i >> 6) - 31.5) / 32;
    const a = Math.max(0, 1 - x * x - y * y);
    bytes.set(
      [
        255,
        255,
        255,
        Math.floor(
          255 * a * a * (0.8 + 0.2 * Math.sin(x * 14 + Math.sin(y * 11))),
        ),
      ],
      i * 4,
    );
  }
  const tex = new T.DataTexture(bytes, 64, 64);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const geo = new T.BufferGeometry(),
    centers = new T.BufferAttribute(new Float32Array(138 * 3), 3);
  geo.setAttribute("position", centers);
  const plume = new T.Points(
    geo,
    new T.PointsMaterial({
      map: tex,
      color: 0xeaf4ff,
      size: 4.7,
      opacity: 0.44,
      transparent: true,
      depthWrite: false,
    }),
  );
  plume.frustumCulled = false;
  group.add(plume);
  const dummy = new T.Object3D();
  let load = 0,
    cooldown = 0,
    event = null;
  function clear() {
    group.visible = false;
    world.slide = event = null;
    load = 0;
    cooldown = 60;
  }
  // A local right-hand vector follows the actual switchback instead of a
  // fixed global X-axis. Escape stays on the wide, graded mountain shelf.
  function atRoute(distance,lateral=0){
    const u=clamp(distance,0,summitRouteLength),p=routePointAtDistance(u),
      a=routePointAtDistance(u-.35),b=routePointAtDistance(u+.35),
      dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
    const rightX=-dz/len,rightZ=dx/len;
    const x=p.x+rightX*lateral,z=p.z+rightZ*lateral;
    return {x,z,y:world.sample(x,z).h,rx:rightX,rz:rightZ};
  }
  function start() {
    const s0=nearestSummitRoute(player.x,player.z)?.s??routeDistanceAtZ(player.z),
      center=atRoute(s0),h=player.y;
    const cost=side=>{
      let sum=0;
      for(let j=1;j<7;j++)sum+=Math.abs(atRoute(s0,j*.44*side).y-h);
      return sum;
    };
    const side=cost(1)<=cost(-1)?1:-1;
    const leader=world.leader;
    // The guide can rescue on a walking traverse as well as on technical ice.
    const guided=!!(leader?.visible&&Math.hypot(leader.position.x-player.x,leader.position.z-player.z)<15&&Math.abs(leader.position.y-player.y)<13);
    const lateral=clamp((player.x-center.x)*center.rx+(player.z-center.z)*center.rz,-2.65,2.65);
    event=world.slide={time:0,x:center.x,z:center.z,s0,s:s0,side,guided,lateral,offset:lateral*side,buried:false,dig:0,cover:0,
      guideX:leader?.position.x,guideZ:leader?.position.z,guideReady:false,recoveredAt:null,safe:false,moving:false};
    group.visible=true;
  }
  function advance(dt, slope) {
    cooldown=Math.max(0,cooldown-dt);
    if(!event){
      const danger=world.snowRate>.71&&slope>.42&&player.z<baseZ-12&&player.z>topZ+22&&!world.haul;
      load=clamp(load+dt*(danger?.8+.5*world.snowRate+.22*world.gust:-1.5),0,18);
      if(load<18||!danger||cooldown>0)return false;
      start();
    }
    const e=event,t=(e.time+=dt),side=e.side,key=side>0?"D":"A",oldX=player.x,oldZ=player.z;
    const forward=Number(keys.has("KeyW"))-Number(keys.has("KeyS")),
      lateral=Number(keys.has("KeyD"))-Number(keys.has("KeyA"));
    const effort=!!(forward||lateral||keys.has("Space"));
    // During the warning, and once sheltered, WASD keeps working.
    // Do not overwrite the longitudinal coordinate with the trigger point.
    if(t<8||e.safe||e.recoveredAt!==null){
      const norm=Math.max(1,Math.hypot(forward,lateral));
      e.s=clamp(e.s+forward*dt*1.7/norm,0,summitRouteLength);
      e.lateral=clamp(e.lateral+lateral*dt*1.65/norm,-2.65,2.65);
    }
    e.offset=e.lateral*side;
    const sheltered=e.offset>=2.05||Math.abs(e.s-e.s0)>=10.5;
    if(t>=8&&!e.safe&&!e.buried){e.safe=sheltered;e.buried=!sheltered;}
    if(e.buried&&e.recoveredAt===null){
      // Snow limits travel, but player input contributes to scrambling/digging.
      // Guide digging progresses only once he has reached Kiran.
      const canDig=e.guided?e.guideReady:t>=9.15;
      if(canDig)e.dig=clamp(e.dig+dt*((e.guided?1/6.5:1/10)+(effort?.038:0)),0,1);
      if(e.dig>=1)e.recoveredAt=t;
    }
    const finishAt=e.safe?12:e.recoveredAt;
    const back=finishAt===null?0:s(t,finishAt,finishAt+2.3);
    const pos=atRoute(e.s,e.lateral*(1-back));
    player.set(pos.x,pos.y,pos.z);e.moving=Math.hypot(player.x-oldX,player.z-oldZ)>.002;
    e.yaw=e.moving?Math.atan2(player.x-oldX,player.z-oldZ):null;
    e.effort=effort;
    e.cover=e.buried?s(t,8,8.85)*(1-s(e.dig,.05,1)):0;
    e.swing=(e.dig*5)%1;
    if(e.guided){
      const approach=e.buried&&e.recoveredAt===null;
      const target=approach?atRoute(e.s,e.lateral*(1-back)+side*1.30):
        atRoute(e.s+2.0,side*2.6*(1-back));
      const dx=target.x-e.guideX,dz=target.z-e.guideZ,d=Math.hypot(dx,dz),k=d>1e-6?Math.min(1,dt*(approach?2.25:2.7)/d):0;
      e.guideX+=dx*k;e.guideZ+=dz*k;e.guideReady=approach&&d<.22;
      e.guideReturnS=nearestSummitRoute(e.guideX,e.guideZ)?.s??e.s;
    }
    e.message=t<8?sheltered?"Sheltered - keep clear of the slide":"Avalanche! WASD move - hold "+key+" to shelter - "+Math.ceil(8-t)+" s":
      e.safe?t<12?"Sheltered - you can keep moving":"Rejoin the trail":
      e.recoveredAt!==null?"Clear - regain your footing":
      e.guided&&!e.guideReady?"Buried - Nims Dai is coming to help":
      (e.guided?"Digging you out - Nims Dai":"Digging free - move to help")+" - "+Math.floor(e.dig*100)+"%";
    mound.visible = e.cover > 0.001;
    mound.position.copy(player);
    mound.scale.set(
      0.57 + 0.32 * e.cover,
      1.97 * e.cover,
      0.39 + 0.33 * e.cover,
    );
    blocks.count = 0;
    // Broken snow slabs accelerate down the terrain, followed by finer powder.
    for (let i = 0; i < 138; i++) {
      const seed = ((i * 73) % 139) / 139,
        age = t - 5.1 - seed * 2.8;
      if (age < 0 || age > 4.5) continue;
      const z = e.z - 16 + 1.9 * age * age;
      const x = e.x + Math.sin(i * 71.4 + age * 0.84) * 1.1;
      const size =
        (0.07 + 0.25 * (0.5 + 0.5 * Math.cos(i * 4))) *
        s(age, 0, 0.52) *
        (1 - s(age, 3.1, 4.5));
      dummy.position.set(
        x,
        world.sample(x, z).h +
          size * (0.52 + 0.76 * Math.abs(Math.sin(i + age * 3))),
        z,
      );
      centers.setXYZ(
        blocks.count,
        x + Math.sin(i * 17) * 0.48,
        dummy.position.y + 0.45 + 0.5 * Math.sin(i * 17 + age),
        z,
      );
      dummy.rotation.set(age * 3 + i, i * 1.7, age + i);
      dummy.scale.set(size, size * 1.18, size * 1.4);
      dummy.updateMatrix();
      blocks.setMatrixAt(blocks.count++, dummy.matrix);
    }
    geo.setDrawRange(0, blocks.count);
    centers.needsUpdate = true;
    plume.material.opacity = 0.53 * s(t, 5.1, 6) * (1 - s(t, 10.8, 12));
    if (e.buried && e.dig > 0 && e.dig < 1 && e.guided) {
      for (let i = 0; i < 26; i++) {
        const u = (e.swing - 0.51 - i * 0.003) * 2.6;
        if (u <= 0 || u >= 1) continue;
        dummy.position.set(
          e.guideX - side * 0.4 + side * u * (1 + i * 0.033),
          world.sample(e.guideX, e.guideZ).h + 0.69 + 2.1 * u - 3.1 * u * u,
          player.z + 0.36 + u * (i % 7) * 0.15,
        );
        dummy.scale.setScalar(0.024 + 0.032 * Math.abs(Math.sin(i)));
        dummy.updateMatrix();
        blocks.setMatrixAt(blocks.count++, dummy.matrix);
      }
    }
    blocks.instanceMatrix.needsUpdate = true;
    if(finishAt!==null&&t>=finishAt+2.3)clear();
    return true;
  }
  return { advance, clear };
}
