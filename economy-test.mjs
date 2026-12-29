import assert from "node:assert/strict";
import { market, validEconomy, goods } from "./src/economy.js";
import { metPlayer, createBrain, snapshotBrains } from "./src/npcBrain.js";
let camp = { wood: 12, hides: 4, eggs: 3, millet: 5 },
  a = createBrain("Aama", 0),
  b = createBrain("Arun", 1),
  save,
  people;
function open(brain, time = 1000) {
  return market(
    camp,
    () => (save = structuredClone(camp)),
    { saveNpcBrains: () => (people = snapshotBrains([a, b]).people) },
    brain,
    time,
  );
}
let s = open(a),
  other = open(b);
metPlayer(b);
const trust = b.trust;
metPlayer(b);
assert.equal(b.trust, trust);
assert(!s.trade("knife", true));
assert(s.trade("hides", false));
assert.equal(camp.rupees, 11);
assert(s.trade("rope", true));
assert.equal(camp.rope, 1);
assert.notEqual(s.request().title, other.request().title);
assert(!s.decide("deliver"));
assert(s.decide("accept"));
assert(s.decide("withdraw"));
assert(s.decide("accept"));
assert(s.decide("gift"));
assert.equal(camp.wood, 8);
assert(!s.decide("deliver"));
camp = save;
a = createBrain("Aama", 0, people);
s = open(a);
assert.equal(s.m.stage, 1);
assert(s.m.history[0].includes("waived"));
assert(s.request().available);
assert(s.decide("accept"));
assert(s.decide("deliver"));
assert.equal(camp.eggs, 0);
assert(s.offer("cooked", true).price < 12);
assert.equal(b.trust, trust);
assert(s.decide("accept"));
assert(s.decide("deliver"));
assert.equal(s.request(), null);
assert(s.trade("hatchet", true));
assert(!s.trade("hatchet", true));
assert(s.trade("hatchet", false));
for (const key in goods)
  assert(s.offer(key, true).price > s.offer(key, false).price);
assert(validEconomy(camp));
s.m.funds = -1;
assert(!validEconomy(camp));
assert.equal(open(a, 602000).m.funds, 120);
console.log(
  "Trade, stock, choices, individual trust, quest progression and save restoration passed.",
);
