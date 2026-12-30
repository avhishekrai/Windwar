import { goods } from "./economy.js";
import { exchanges } from "./handoff.js";

export function demand(brain, hour) {
  const role = brain.profile.role;
  if (brain.hunger > 0.56 || (hour >= 11.5 && hour < 13.5))
    return ["cooked", "millet", "eggs"];
  if (hour >= 16.5) return ["wood", "milk", "cooked"];
  if (/cook|kitchen|caretaker/i.test(role)) return ["millet", "wood", "milk"];
  if (/farm/i.test(role)) return ["seeds", "rope", "wood"];
  if (/keeper|goat|cattle/i.test(role)) return ["millet", "rope", "wood"];
  if (/repair|builder|contractor/i.test(role)) return ["rope", "wood", "stone"];
  return ["hides", "eggs", "cooked"];
}
export function settle(buyer, seller, key, price) {
  const a = buyer.m,
    b = seller.m;
  if (
    a === b ||
    a.funds < price ||
    b.stock[key] <= 1 ||
    price !== goods[key][1]
  )
    return false;
  a.funds -= price;
  b.funds += price;
  b.stock[key]--;
  a.stock[key]++;
  if (key === "cooked" && buyer.brain.hunger > 0.46) {
    a.stock[key]--;
    buyer.brain.hunger = Math.max(0, buyer.brain.hunger - 0.36);
  }
  buyer.persist();
  return true;
}
export function trading(world, ui, hero, people, face, playerBlocks) {
  const motion = exchanges(world.scene, hero);
  let customer,
    neighbors,
    delay = 4;
  const pos = (a) => a.root.position;
  const trading = (a) =>
    customer?.npc === a
      ? customer
      : neighbors && (neighbors.buyer === a || neighbors.seller === a)
        ? neighbors
        : null;
  function finish(j) {
    motion.clear(j);
    if (j.player) {
      if (ui.chore === j) ui.chore = null;
      if (!j.paid) ui.tradeNotice?.("Trade cancelled · Nothing exchanged");
      customer = null;
    } else {
      delay = j.paid ? 14 : 5;
      neighbors = null;
    }
  }
  const base = (buyer, seller, key, price, commit) => ({
    buyer,
    seller,
    key,
    price,
    commit,
    started: false,
    t: 0,
    wait: 0,
    paid: false,
    view: 0,
  });
  ui.cancelExchange = () => {
    if (customer && !customer.paid) finish(customer);
  };
  ui.orderTrade = (brain, key, price, buy, commit) => {
    const npc = people.find((a) => a.brain === brain);
    if (!npc || !hero || ui.chore || trading(npc)) return false;
    const goal = pos(hero).clone().sub(pos(npc));
    goal.y = 0;
    const yaw = Math.atan2(-goal.x, -goal.z);
    goal.normalize().multiplyScalar(1.04).add(pos(npc));
    customer = ui.chore = {
      ...base(buy ? hero : npc, buy ? npc : hero, key, price, commit),
      npc,
      yaw,
      goal,
      exchange: true,
      player: true,
    };
    return true;
  };
  function free(a, story) {
    return (
      a.root.visible &&
      !a.brain.profile.child &&
      !a.bedRoute &&
      !a.indoor &&
      !a.route &&
      !a.farmDuty &&
      !a.chat &&
      a.job !== "special" &&
      a.job !== "shrine" &&
      a.name !== story &&
      a.brain.profile.role !== "Forest figure" &&
      !["flee", "sleep", "shelter", "quest", "care", "worship"].includes(
        a.brain.goal,
      )
    );
  }
  function match(hour, p, story) {
    const locals = people.filter(
      (a) =>
        free(a, story) &&
        !trading(a) &&
        pos(a).distanceTo(p) < 32 &&
        pos(a).distanceTo(p) > 2.7,
    );
    if (locals.length < 2) return;
    const accounts = new Map(),
      account = (a) => {
        if (!accounts.has(a)) accounts.set(a, ui.market(a.brain));
        return accounts.get(a);
      };
    let best = Infinity,
      plan;
    for (const buyer of locals) {
      if (buyer.family || buyer.cooldown > 0) continue;
      const keys = demand(buyer.brain, hour);
      for (const seller of locals) {
        const d = pos(buyer).distanceTo(pos(seller));
        if (
          buyer === seller ||
          d > 10 ||
          Math.abs(pos(buyer).y - pos(seller).y) > 0.68
        )
          continue;
        const a = account(buyer),
          b = account(seller);
        keys.forEach((key, i) => {
          const [, price, n] = goods[key];
          if (
            b.m.stock[key] < 2 ||
            a.m.funds < price ||
            (a.m.stock[key] > n &&
              !(key === "cooked" && buyer.brain.hunger > 0.56))
          )
            return;
          const score =
            d +
            2 * i +
            pos(buyer).distanceTo(p) * 0.17 -
            buyer.brain.hunger * 4 -
            (b.m.stock[key] > n ? 3 : 0);
          if (score < best) {
            best = score;
            plan = base(buyer, seller, key, price, () =>
              settle(a, b, key, price),
            );
          }
        });
      }
    }
    neighbors = plan;
  }
  function approach(j, dt) {
    const a = j.buyer,
      v = pos(a),
      q = pos(j.seller),
      angle = Math.atan2(q.x - v.x, q.z - v.z);
    const step = Math.min(
      1.15 * dt,
      Math.max(0, Math.hypot(q.x - v.x, q.z - v.z) - 1.04),
    );
    for (const turn of [0, 0.68, -0.68, 1.21, -1.21]) {
      const x = v.x + step * Math.sin(angle + turn),
        z = v.z + step * Math.cos(angle + turn),
        y = world.heightAt(x, z);
      if (
        y > 0.25 &&
        Math.abs(y - v.y) < 0.29 &&
        !world.blocked?.(x, y + 0.24, z, 0.23, 1.35) &&
        !playerBlocks(a, v.x, v.z, x, y, z) &&
        !world.personBlocked(v.x, v.z, x, y + 0.08, z, 0.32, 1.65, a.root)
      ) {
        v.set(x, y, z);
        break;
      }
    }
  }
  function advance(j, dt, hour, weather, story) {
    const a = pos(j.buyer),
      b = pos(j.seller),
      d = Math.hypot(a.x - b.x, a.z - b.z);
    if (
      ui.cinematic ||
      ui.titleOpen ||
      ui.menuReplay ||
      ui.combat?.threat ||
      (j.player
        ? ui.chore !== j ||
          !j.npc.root.visible ||
          j.npc.brain.goal === "flee" ||
          j.npc.bedRoute ||
          d > 3
        : hour < 6.5 ||
          hour >= 19 ||
          weather > 0.8 ||
          !free(j.buyer, story) ||
          !free(j.seller, story))
    )
      return finish(j);
    if (!j.started) {
      j.wait += dt;
      if (j.wait > 10 || (j.player && j.wait > 3)) return finish(j);
      if (d > 1.12 || (j.player && d < 0.94)) {
        if (!j.player) approach(j, dt);
        return;
      }
      if (
        Math.abs(a.y - b.y) > 0.31 ||
        world.blocked?.(
          (a.x + b.x) / 2,
          (a.y + b.y) / 2 + 0.83,
          (a.z + b.z) / 2,
          0.08,
          0.52,
        )
      )
        return finish(j);
      if (j.player && ui.equip > 0.05) return;
      j.started = true;
    }
    j.t += dt;
    const end = j.price ? 3.55 : 2.36;
    j.view = Math.min(1, j.t / 0.45, (end - j.t) / 0.4);
    if (!j.paid && j.t >= (j.price ? 2.24 : 1.02)) {
      if (!j.commit()) return finish(j);
      j.paid = true;
      if (j.player)
        ui.tradeNotice?.(
          goods[j.key][0] +
            " · " +
            (j.price ? "Rs " + j.price : "Gift") +
            " · " +
            j.npc.name,
        );
      else {
        j.buyer.cooldown = 125;
        for (const actor of [j.buyer, j.seller])
          actor.brain.social = Math.max(0, actor.brain.social - 0.12);
        ui.saveNpcBrains?.();
      }
    }
    if (j.t >= end) finish(j);
  }
  function tick(dt, p, hour, weather, story) {
    if (!hero || !ui.market || dt <= 0) return;
    for (const a of people) if (a.cooldown > 0) a.cooldown -= dt;
    if (customer) advance(customer, dt, hour, weather, story);
    if (neighbors) advance(neighbors, dt, hour, weather, story);
    else if (
      !ui.titleOpen &&
      !ui.menuReplay && !ui.pujaActive &&
      !ui.cinematic &&
      !ui.combat?.threat &&
      hour >= 6.5 &&
      hour < 19 &&
      weather <= 0.8 &&
      (delay -= dt) <= 0
    ) {
      delay = 4;
      match(hour, p, story);
    }
  }
  function act(a, dt) {
    const j = trading(a),
      q = pos(a === j.seller ? j.buyer : j.seller);
    face(a, q.x, q.z, dt);
    return "idle";
  }
  function draw() {
    for (const j of [customer, neighbors]) if (j?.started) motion.pose(j);
  }
  return { tick, draw, act, trading, undo: motion.undo };
}
