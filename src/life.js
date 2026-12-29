import { createSnow } from "./alpineSnow.js";
import {updateSnow,snowLiftAt} from "./snowAccumulation.js";
﻿import * as T from "three";
import { random, smooth, trail } from "./land.js";
import { clock } from "./material.js";
const rng = random(71);
function particles(scene, n, size, color, line = false) {
  let g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(n * (line ? 6 : 3)), 3).setUsage(
      T.DynamicDrawUsage,
    ),
  );
  let opts = { transparent: true, opacity: 0.65, depthWrite: false, color };
  let obj = line
    ? new T.LineSegments(g, new T.LineBasicMaterial(opts))
    : new T.Points(g, new T.PointsMaterial({ ...opts, size }));
  if (!line)
    obj.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\\n diffuseColor.a*=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));".replace(
          "\\n",
          "\n",
        ),
      );
    };
  obj.frustumCulled = false;
  scene.add(obj);
  return obj;
}
export function life(world, audio) {
  const scene = world.scene,
    snow = createSnow(scene,world),
    dust = particles(scene, 290, 0.024, 0xffeb91),
    birds = particles(scene, 30, 0, 0x172732, true),
    fireflies = particles(scene, 72, .045, 0xffda71);
  fireflies.material.color.setRGB(2.6,1.7,.30);
  fireflies.material.blending = T.AdditiveBlending;
  fireflies.material.toneMapped = false;
  const seeds = Array.from({ length: 3500 }, () => [
    rng() * 40,
    rng() * 26,
    rng() * 40,
  ]);
  const steps = Array.from({ length: 34 }, () => {
    const mesh = new T.Mesh(
      new T.CircleGeometry(0.095, 11),
      new T.MeshBasicMaterial({
        color: 0x38251c,
        opacity: 0.3,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.visible = false;
    mesh.scale.y = 1.74;
    scene.add(mesh);
    return mesh;
  });
  let timer = 0,
    last = new T.Vector3(),
    index = 0,
    flash = 0,
    thunder = -1;

  return (p, state, day, weather, dt) => {
    let t = clock.value,
      gust=world.squall||0,
      intensity = Math.max(gust,smooth(0.51, 0.98, weather)),
      alpine = !!world.alpineTrek,
      cold = alpine || p.y > 248 || gust>.12;
    updateSnow(world,p,weather,gust,day,dt);
    snow(p,weather,gust,dt,cold,alpine,world.gust||0);
    dust.visible=!alpine;
    if(dust.visible){
      const a=dust.geometry.attributes.position;
      dust.position.copy(p);
      for(let i=0;i<a.count;i++){
        const [x,y,z]=seeds[i];
        a.setXYZ(i,((x+t*.22)%40)-20+Math.sin(t*.8+i), (18-((y+t*.18)%26))*.25+Math.sin(t+i)*.46,z-20);
      }
      a.needsUpdate=true;
    }
    dust.material.opacity = (0.48 + (1 - day) * 0.44) * (1 - intensity);
    dust.material.size = 0.027 + (1 - day) * 0.037;
    fireflies.visible = !alpine && day < .63 && weather < .55 && p.y < 160;
    if(fireflies.visible){
      const glow=fireflies.geometry.attributes.position;
      fireflies.position.copy(p);
      for(let i=0;i<glow.count;i++){const [x,y,z]=seeds[i];
        glow.setXYZ(i, x*.55-11 + Math.sin(t*.43+i)*1.3, Math.max(.2,.4+y*.13+Math.sin(t*.7+i)*.65), z*.55-11+Math.cos(t*.34+i)*1.7);}
      glow.needsUpdate=true;
      fireflies.material.opacity=(1-day)*(.42+.18*Math.sin(t*1.2))*(1-intensity);
    }
    let a = birds.geometry.attributes.position;
    birds.visible = day > 0.23;
    birds.position.copy(p);
    for (let i = 0; i < 15; i++) {
      let x = 100 * Math.sin(0.043 * t + i * 0.037) + seeds[i][0] * 0.6 - 16,
        y = 44 + Math.sin(i * 46) * 6 + Math.cos(t * 0.6 + i) * 2,
        z = -136 - seeds[i][2],
        f = 0.45 * Math.sin(t * 5 + i);
      a.setXYZ(i * 4, x - 0.89, y + f, z);
      a.setXYZ(i * 4 + 1, x, y, z);
      a.setXYZ(i * 4 + 2, x, y, z);
      a.setXYZ(i * 4 + 3, x + 0.89, y + f, z);
    }
    a.needsUpdate = true;
    if (
      state.grounded &&
      state.moving &&
      last.distanceTo(p) > 0.81 &&
      (alpine || p.y > 245 || p.y < 4 || Math.abs(p.x - trail(p.z)) < 1.65)
    ) {
      let foot = steps[index++ % steps.length],
        side = index % 2 ? 0.115 : -0.115;
      const heading = state.moveAz ?? state.az;
      let x = p.x + side * Math.cos(heading),
        z = p.z - side * Math.sin(heading);
      const h = world.sample(x, z).h,
        n = new T.Vector3(
          h - world.sample(x + 0.05, z).h,
          0.05,
          h - world.sample(x, z + 0.05).h,
        ).normalize();
      foot.position.set(x, h + 0.013 + snowLiftAt({x,y:h,z},n.y), z);
      foot.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
      foot.rotateZ(heading);
      foot.visible = true;
      foot.material.opacity = 0.32;
      last.copy(p);
    }
    for (let foot of steps)
      if (foot.visible) {
        foot.material.opacity -= dt * 0.017;
        if (foot.material.opacity < 0) foot.visible = false;
      }
    timer -= dt;
    if (!alpine && timer < 0 && weather > 0.91) {
      timer = 7 + rng() * 18;
      flash = 6;
      thunder = 0.9 + rng() * 2;
    }
    if(alpine){thunder=-1;flash=0;} else if (thunder > 0 && (thunder -= dt) <= 0) audio.thunder();
    flash *= Math.exp(-dt * 13);
    audio.update(p, state, day, Math.max(weather,gust), dt, alpine);
    return flash;
  };
}
