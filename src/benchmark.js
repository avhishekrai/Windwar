// Optional reproducible diagnostics for development builds.
export function benchmark(scene, renderer, world, controller, player) {
  const output = document.createElement("pre");
  output.style.cssText =
    "position:fixed;left:12px;top:50px;color:white;background:#101c22dc;padding:12px";
  document.body.append(output);
  const passes = [
    "All",
    "Shadows frozen",
    "Water hidden",
    "Instances hidden",
    "Terrain hidden",
    "All restored",
  ];
  let pass = 0,
    start = 0,
    n = 0,
    highest = -Infinity,
    lowest = Infinity;
  const hidden = [];
  function hide(obj) {
    if (obj.visible) {
      hidden.push(obj);
      obj.visible = false;
    }
  }
  return (now) => {
    if (pass >= passes.length || world.map.size < world.wanted.size) return;
    if (!start) {
      start = now;
      return;
    }
    n++;
    if (now - start < 1800) return;
    output.textContent +=
      passes[pass] +
      "  " +
      ((n * 1000) / (now - start)).toFixed(1) +
      " fps   " +
      renderer.info.render.calls +
      " draws   " +
      Math.round(renderer.info.render.triangles / 1000) +
      "k tris\n";
    start = now;
    n = 0;
    pass++;
    if (pass === 1) renderer.shadowMap.autoUpdate = false;
    if (pass === 2)
      scene.traverse((o) => {
        if (o.isWater || o.material?.uniforms?.mirrorSampler) hide(o);
      });
    if (pass === 3)
      scene.traverse((o) => {
        if (o.isInstancedMesh) hide(o);
      });
    if (pass === 4) for (let c of world.map.values()) hide(c.group);
    if (pass === 5) {
      renderer.shadowMap.autoUpdate = true;
      hidden.forEach((o) => (o.visible = true));
    }
    if (pass === 6) {
      let checks = [];
      const press = (code, count) => {
        controller.keys.add(code);
        for (let i = 0; i < count; i++) controller.update(1 / 60);
        controller.keys.delete(code);
      };
      press("KeyW", 90);
      checks.push(["movement", player.z < -2]);
      controller.keys.clear();
      for (let i = 0; i < 60; i++) controller.update(1 / 60);
      let y = player.y;
      controller.jump();
      for (let i = 0; i < 120; i++) {
        controller.update(1 / 60);
        highest = Math.max(highest, player.y);
        lowest = Math.min(lowest, player.y);
      }
      checks.push(
        ["jump", highest > y + 0.6],
        [
          "ground",
          Math.abs(player.y - world.sample(player.x, player.z).h) < 0.02,
        ],
        ["obstacle", world.blocked(20.27, 15, -36, 0.29, 1.4)],
      );
      controller.reset(0, -216);
      press("ControlLeft", 35);
      checks.push(["dive", player.y < -2]);
      press("Space", 50);
      checks.push(["surface", player.y > -1.6]);
      controller.reset();
      output.textContent += checks
        .map(([label, ok]) => label + " " + (ok ? "PASS" : "FAIL"))
        .join("   ");
    }
  };
}
