// Base prices in rupees. The spread keeps resale below even the best buying price.
export const goods = {
  cooked: ["Cooked meal", 12, 4],
  eggs: ["Egg", 5, 4],
  milk: ["Milk", 6, 3],
  meat: ["Raw meat", 7, 3],
  millet: ["Millet", 4, 5],
  hides: ["Animal hide", 18, 2],
  wood: ["Wood", 3, 9],
  stone: ["Stone", 4, 6],
  rope: ["Rope", 9, 3],
  seeds: ["Seeds", 3, 5],
  hatchet: ["Hatchet", 36, 1, "+2 wood when splitting deadwood"],
  knife: ["Skinning knife", 30, 1, "+1 meat when dressing game"],
};
const requests = [
  [
    ["Fuel for the chulo", "wood", 4],
    ["Breakfast for the elders", "eggs", 3],
    ["A feast for returning families", "millet", 5],
  ],
  [
    ["Fence repairs", "stone", 3],
    ["Seed for the terraces", "seeds", 5],
    ["Rope for the grain store", "rope", 3],
  ],
  [
    ["Winter bedding", "hides", 1],
    ["Mend the pens", "wood", 7],
    ["Feed for the flock", "millet", 5],
  ],
  [
    ["Shore up the path", "wood", 5],
    ["Bindings for the beams", "rope", 2],
    ["Stone for a new hearth", "stone", 9],
  ],
  [
    ["A meal for a porter", "cooked", 1],
    ["Trail provisions", "meat", 4],
    ["Hide for the mountain crossing", "hides", 2],
  ],
];
function specialty(role) {
  return /cook|kitchen|caretaker/i.test(role)
    ? 0
    : /farmer/i.test(role)
      ? 1
      : /goat|cattle/i.test(role)
        ? 2
        : /repair|builder|contractor/i.test(role)
          ? 3
          : 4;
}
const valid = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000;
export function validEconomy(s) {
  if (![s.rupees, s.hatchet, s.knife].every((n) => n == null || valid(n)))
    return false;
  if (s.traders == null) return true;
  return (
    typeof s.traders === "object" &&
    !Array.isArray(s.traders) &&
    Object.values(s.traders).every(
      (m) =>
        m &&
        valid(m.stage) &&
        m.stage <= 3 &&
        valid(m.funds) &&
        typeof m.accepted === "boolean" &&
        Number.isFinite(m.refresh) &&
        Array.isArray(m.history) &&
        m.history.length <= 5 &&
        m.history.every((v) => typeof v === "string" && v.length < 160) &&
        m.stock &&
        Object.keys(goods).every((k) => valid(m.stock[k])),
    )
  );
}
export function market(store, save, ui, brain, now = Date.now()) {
  const { id, name, profile } = brain,
    type = specialty(profile.role);
  store.rupees ??= 0;
  store.traders ??= {};
  const m = (store.traders[id] ??= {
    stage: 0,
    accepted: false,
    history: [],
    refresh: 0,
    stock: {},
    funds: 0,
  });
  if (now >= m.refresh) {
    m.refresh = now + 600000;
    m.funds = 120;
    for (const [k, [, , count]] of Object.entries(goods)) {
      const local = [
        ["cooked", "eggs"],
        ["seeds", "millet"],
        ["milk", "hides"],
        ["wood", "stone"],
        ["rope", "meat"],
      ][type].includes(k);
      m.stock[k] = Math.max(m.stock[k] || 0, count * (local ? 2 : 1));
    }
    save();
  }
  const count = (k) => store[k] || 0;
  function remember(message, change) {
    m.history.unshift(message);
    m.history.length = Math.min(5, m.history.length);
    brain.trust = Math.max(0, Math.min(1, brain.trust + change));
    save();
    ui.saveNpcBrains?.();
  }
  function offer(k, buy) {
    const [, base, , tool] = goods[k];
    const price = buy
      ? Math.ceil(
          base * (brain.trust >= 0.75 ? 0.9 : brain.trust < 0.35 ? 1.25 : 1),
        )
      : Math.floor(base * 0.65);
    const allowed = buy
      ? m.stock[k] > 0 && store.rupees >= price && (!tool || !count(k))
      : count(k) > 0 && m.funds >= price;
    return { price, allowed };
  }
  function trade(k, buy) {
    if (!Object.hasOwn(goods, k)) return false;
    const { price, allowed } = offer(k, buy);
    if (!allowed) return false;
    const n = buy ? 1 : -1;
    store[k] = count(k) + n;
    m.stock[k] -= n;
    store.rupees -= price * n;
    m.funds += price * n;
    save();
    return true;
  }
  function request() {
    if (m.stage >= 3) return null;
    const [title, key, n] = requests[type][m.stage],
      threshold = [0, 0.6, 0.8][m.stage];
    return {
      title,
      key,
      n,
      threshold,
      available: m.accepted || brain.trust >= threshold,
      reward: Math.ceil(goods[key][1] * n * 1.35),
      ready: count(key) >= n,
    };
  }
  function decide(action) {
    const r = request();
    if (!r) return false;
    if (action === "accept" && !m.accepted && r.available) {
      m.accepted = true;
      remember("You promised to help with “" + r.title + "”.", 0);
    } else if (action === "withdraw" && m.accepted) {
      m.accepted = false;
      remember("You backed out of “" + r.title + "”.", -0.12);
    } else if (
      action === "help" &&
      !m.accepted &&
      !r.available &&
      count("wood") >= 3
    ) {
      store.wood -= 3;
      remember("You brought firewood when I needed it.", 0.1);
    } else if (m.accepted && r.ready && ["deliver", "gift"].includes(action)) {
      const gift = action === "gift";
      store[r.key] -= r.n;
      if (!gift) store.rupees += r.reward;
      m.stage++;
      m.accepted = false;
      remember(
        "You finished “" +
          r.title +
          "”" +
          (gift ? " and waived your pay." : "."),
        gift ? 0.28 : 0.2,
      );
    } else return false;
    return true;
  }
  return {
    m,
    store,
    brain,
    count,
    offer,
    trade,
    request,
    decide,
    persist: save,
    order: ui.orderTrade,
  };
}
