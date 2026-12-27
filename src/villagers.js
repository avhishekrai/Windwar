import * as T from "three";
import { villagerRig } from "./villagerRig.js";
const speakers = {
  aama: "Aama",
  meal: "Aama",
  maya: "Maya",
  landing: "Lakeside elder",
  rai: "Sumi",
  limbu: "Nima",
  yakkha: "Mira",
  sunuwar: "Arun",
  rescue: "Pema",
  choice: "Dhanraj",
  harka: "Harka Baje",
  harvest: "Aama",
};
const reply = {
  Aama: (s) =>
    s.stage === 0
      ? "I can’t find Baje’s bag. Try the gate above the houses."
      : s.stage < 3
        ? "Leave a bowl for the lower houses. Their kitchen flooded."
        : s.stage < 10
          ? "Your grandfather tied blue thread along the path to his old hut."
          : s.stage === 10
            ? "Bring him home slowly, Kiran. I’ll keep the pot warm."
            : "Sit beside me. Tell me what you saw at the waterfall.",
  Maya: (s) =>
    s.stage < 5
      ? "Keep clear of the den above the inlet. Listen for the cubs."
      : "First row toward open water, then turn west. Look for the kitchen above the far bank.",
  Sumi: () =>
    "The cart wheels left ruts deep enough to fill with rain. Follow them uphill.",
  Nima: () =>
    "I used to count the harvest in baskets. This year I count how many families we can feed.",
  Mira: () =>
    "The spring turned brown before the storm. Ask Arun about the trucks.",
  Arun: (s) =>
    s.stage < 9
      ? "The blue marks on the stumps match the paint on the carts."
      : "The spring is clear again. We can mend the rest of the crossing.",
  "Lakeside elder": () =>
    "Stand still by the falls. There’s a quieter sound behind the water.",
  "Harka Baje": (s) =>
    s.stage === 10
      ? "Let me catch my breath. I can manage if we go slowly."
      : "You know the way now. Next time, take someone with you.",
  Dhanraj: (s) =>
    s.rescue
      ? "I owe these families more than an apology. I’ll help with the repairs."
      : "The bank is giving way. Throw me a rope!",
  Pema: (s) =>
    s.stage < 10
      ? "My family is up here! The path washed out below us."
      : "The seed grain stayed dry. We have enough for the next planting.",
  Tara: (s) =>
    s.stage < 3
      ? "The deer keep to the deep alders west of here. Leave the young ones be."
      : s.stage < 10
        ? "I put the good grain in baskets above the flood line."
        : "Aama saved you a place by the hearth.",
  Bir: () =>
    "I clear the steps before the baskets come down. Wet millet husks are slippery.",
  Dipa: () => "This open Than is where our village gives thanks for the land, water and ancestors. Each Kirat community honours its own ways.",
  Kaji: () => "The carving beside the sacred stone remembers Ban Jhakri, the forest teacher of old stories. The stone and the spirit memorial have their own places.",
};
export const npcReplyNames=Object.freeze(Object.keys(reply));
export function npcLine(a,s,task=false,bridge=false){
  return !task&&a.route
      ? (a.work==="haul"?"Hold the line tight. I'll keep the tension on this side.":bridge?"We can carry our baskets across again. Watch your footing.":"Bring the timber. The rope is waiting at the west landing.")
      : !task&&(a.work==="feed" || (a.work==="carry"&&a.name==="Bir"))
        ? (a.name==="Bir"?"The cows need fresh fodder. I'll check the water while they eat.":"I keep the chicks close to their mother. The goats get their hay next.")
        : reply[a.name]?.(s);
}
export function villagers(world, ui, hero) {
  const people = [],
    byName = new Map(),
    pot = new T.Vector3(9, 0, -18);
  let nearest = null,
    clock = 0;
  function person(pt, color, name, job = "idle", visualIndex = people.length) {
    const root = new T.Group();
    root.name = name;
    root.position.set(pt[0], world.heightAt(...pt), pt[1]);
    root.visible = false;
    world.scene.add(root);
    const a = {
      name,
      root,
      pt,
      index: people.length,
      visualIndex,
      job,
      chat: 0,
      prev: root.position.clone(),
    };
    people.push(a);
    byName.set(name, a);
    return root;
  }
  if (hero) {ui.speaker = (step) => byName.get(speakers[step])?.root.position;ui.cinematicActor=name=>byName.get(name)?.root;}
  function face(a, x, z, dt) {
    const r = a.root,
      v = r.position,
      angle = Math.atan2(x - v.x, z - v.z) - r.rotation.y;
    r.rotation.y +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-7 * dt));
  }
  function routine(a, dt, hour, weather, s) {
    if (a.job === "shrine") return world.shrine?.duty(a,dt,hour,weather) || "idle";
    const v = a.root.position,
      [x, z] = a.pt;
    const rest = hour < 5.5 || hour >= 19.5 || weather > 0.8;
    const morning = hour < 11,
      meal = hour < 8 || hour > 15;
    const cook = a.name === "Aama" && meal && s.stage < 11 && !rest;
    const cycle = (clock + a.index * 5.37) % 32;
    const end = cycle < 14;
    let gx = x + (end ? 1.65 : -1.24),
      gz = z + (end ? 0.65 : -0.48);
    if (rest || s.stage >= 11) {
      gx = x;
      gz = z;
    }
    if (cook) {
      gx = 8.26;
      gz = -18.05;
    }
    if (a.name === "Maya" && rest) {
      gx = x - 1.35;
      gz = z + 1;
    }
    const duty = world.farm?.care(a, hour, weather);
    if (duty) {
      gx = duty.gx;
      gz = duty.gz;
      if (duty.at) {
        face(a, ...duty.look, dt);
        duty.serve(dt);
        return "feed";
      }
    }
    const dist = Math.hypot(gx - v.x, gz - v.z);
    if (dist > 0.07) {
      face(a, gx, gz, dt);
      const step = Math.min(dist, dt * (a.name === "Aama" ? 0.82 : 1.13));
      const dx = (gx - v.x) / dist,
        dz = (gz - v.z) / dist;
      for (const offset of [0, 0.76, -0.76, 1.27, -1.27]) {
        const nx = v.x + step * (dx * Math.cos(offset) - dz * Math.sin(offset)),
          nz = v.z + step * (dz * Math.cos(offset) + dx * Math.sin(offset)),
          h = world.heightAt(nx, nz);
        if (
          h > 0.25 &&
          Math.abs(h - v.y) < 0.32 &&
          !world.blocked?.(nx, h + 0.24, nz, 0.22, 1.35)
        ) {
          v.set(nx, h, nz);
          break;
        }
      }
      return duty || (!rest && a.job === "carry") ? "carry" : "idle";
    }
    if (cook) {
      face(a, 9, -18, dt);
      return "cook";
    }
    face(a, x, z + 2, dt);
    if (rest || s.stage >= 11 || cycle % 8 > 6.4) return "idle";
    return morning && a.job === "carry" && !end ? "sweep" : a.job;
  }
  function tick(dt, p, s, hour, weather, o) {
    clock += dt;
    nearest = null;
    let best = 2.65;
    const story = speakers[s.step];
    for (const a of people) {
      const r = a.root,
        v = r.position,
        crossing=world.crossing?.duty(a,dt,hour,weather,s),
        d = p.distanceTo(v);
      if (a.job !== "special") {
        r.visible = d < 42;
        if (r.visible && !crossing) v.y = world.heightAt(v.x, v.z);
      }
      if (!r.visible || d > 49) {
        r.visible = false;
        continue;
      }
      const ambient = reply[a.name] && d < 2.65 && Math.abs(v.y - p.y) < 1.75;
      if (
        ambient &&
        (a.name === story || (d < best && (!nearest || nearest.name !== story)))
      ) {
        nearest = a;
        best = d;
      }
      a.chat = Math.max(0, a.chat - dt);
      const sceneActor=ui.cinematic&&a.name===ui.cinematicActorName&&d<6;
      const sceneSpeaking=sceneActor&&ui.cinematicSpeech?.speaker===a.name;
      const npcSpeaking=!ui.cinematic&&ui.npcSpeech?.speaker===a.name;
      const conversing =
        sceneActor || npcSpeaking || a.chat > 0 ||
        (ambient && d < 1.75 && a.job !== "shrine") ||
        (ui.cinematic && a.name === ui.lastSpeaker && d < 4);
      let work = "idle";
      if(crossing)work=crossing;
      else if (conversing) {
        face(a, p.x, p.z, dt);
        work = sceneActor?(sceneSpeaking?"talk":"idle"):(npcSpeaking||a.chat > 0 || ui.cinematic ? "talk" : "idle");
      } else if (a.job !== "special") work = routine(a, dt, hour, weather, s);
      else if (a.name === "Dancer") work = "dance";
      else if (
        (a.name === "Harka Baje" && s.step === "harka") ||
        (a.name === "Dhanraj" && s.step === "choice") ||
        (a.name === "Pema" && s.step === "rescue")
      )
        work = "injured";
      else if (a.name === "Dhanraj" && s.rescue) work = "sweep";
      a.work = work;
      const speed = dt
        ? Math.min(3.4, Math.hypot(v.x - a.prev.x, v.z - a.prev.z) / dt)
        : 0;
      a.prev.copy(v);
      if (hero) {
        a.animate ??= villagerRig(hero, r, a.visualIndex, a.name);
        if (work === "cook") pot.y = world.heightAt(9, -18) + 0.54;
        a.animate(dt, clock + a.index * 1.31, speed, work, d, pot, crossing ? a.bridgeReaction : null,sceneSpeaking?ui.cinematicSpeech.amount:npcSpeaking?(ui.npcSpeech.amount||0):0);
      }
    }
    const quest = story && byName.get(story);
    const atGoal =
      o.target &&
      o.distance <= (quest ? 2.65 : 4) &&
      !["dry", "camp", "listen", "row", "fire", "escort"].includes(s.step);
    const talkable =
      nearest && !ui.boat?.aboard && !ui.cinematic && !ui.photo && !ui.aim;
    ui.talkPrompt =
      talkable && (!atGoal || nearest === quest) && s.step !== "choice"
        ? "Y   Talk to " + nearest.name
        : "";
  }
  ui.endNpcChat = name => { const a=byName.get(name);if(a)a.chat=0; };
  ui.converse = (s, o) => {
    ui.lastConversation=null;
    const active = byName.get(speakers[s.step]);
    const task =
      o.target &&
      o.distance <= (active ? 2.65 : 4) &&
      !["dry", "camp", "listen", "row", "fire", "escort"].includes(s.step);
    const a = task ? active : nearest;
    if (
      !a ||
      ui.boat?.aboard ||
      ui.aim ||
      !a.root.visible ||
      (task && a !== nearest)
    )
      return;
    a.chat = 4.7;
    ui.lastSpeaker = a.name;
    ui.meet?.(a.name);
    const en=npcLine(a,s,!!task,!!ui.campInfo?.().bridge);
    if(en)ui.lastConversation={speaker:a.name,en,position:a.root.position,task:!!task};
    // Keep the earlier API: an ambient conversation returns text, while a
    // quest interaction returns undefined so the mission still receives KeyY.
    if(!task&&en)return a.name+" • "+en;
  };
  return { person, tick };
}
