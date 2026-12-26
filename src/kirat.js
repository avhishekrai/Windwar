import { huntingGround, wolfHollow } from "./valleyMap.js";
export const key = "windward.kirat.1";
export const home = [9, -21],
  den = wolfHollow,
  ridge = [-13, -43];
const steps = [];
function chapter(id, title, lines, tasks) {
  const m = { id, title, lines, start: steps.length, size: tasks.length };
  for (const [name, point, desc, cost, note] of tasks)
    steps.push({ name, point, desc, cost, note, m });
  return m;
}
export const missions = [
  chapter(
    "return",
    "Homecoming",
    [
      "Aama • Kiran, you came all this way from the city. Did you pass Baje on the trail?",
      "Kiran • Only his bag. The bridge is gone. Why was he going to the falls?",
    ],
    [
      [
        "bag",
        [2, -9],
        "WASD to move. Find Harka Baje’s bag on the washed-out trail.",
        null,
        "Inside the bag, a wet map and a spool of blue thread. Baje marked a spring above Whiteveil.",
      ],
      ["aama", home, "Bring the bag to Aama at the hillside kitchen."],
    ],
  ),
  chapter(
    "hearth",
    "The First Hearth",
    [
      "Aama • Before the new road we walked a path behind the hearth.",
      "When the river rose, your grandfather tied blue thread on the branches.",
    ],
    [
      [
        "build",
        null,
        "G gathers fallen wood. Find level ground and press B twice to build a shelter.",
      ],
      [
        "fire",
        "site",
        "Gather stone and branches with G. Press T by your shelter to build a fire.",
      ],
      [
        "dry",
        "fire",
        "Stand 2 m from the lit fire for 6 seconds to dry your clothes. T adds fuel.",
      ],
    ],
  ),
  chapter(
    "food",
    "Food for the Village",
    [
      "Aama • The lower houses have been eating seed grain. This will see them through tonight.",
      "Kiran • In the city I used to cook for one. I’d forgotten how far a pot can go.",
    ],
    [
      [
        "meal",
        home,
        "Share a cooked meal with the stranded families.",
        { cooked: 1 },
        "Aama keeps the best millet for seed. Eating it now means an empty terrace next season.",
      ],
    ],
  ),
  chapter(
    "elder",
    "The Missing Elder",
    [
      "Harka’s note • “When you hear the drum, don’t follow it blindly.”",
      "In a dream, an old man taps the earth. The sound comes back hollow.",
    ],
    [
      ["thread", [-9, -31], "Follow the blue thread back to the fork above the village.",null,"Bir and Tara hauled the cables tight. On the far side we found Harka’s blue thread pointing back towards the old hillside hut."],
      ["hut", [-51, -49], "Search the abandoned hillside hut for Baje’s note."],
    ],
  ),
  chapter(
    "drums",
    "Drums in the Dark",
    [
      "Maya • The pack has cubs. Walk wide and leave them a way out.",
      "Kiran • I heard the drum again. The tracks lead down to the water.",
    ],
    [
      [
        "tracks",
        [-49, -63],
        "At dusk, follow the lights. Crouch with Ctrl and keep clear of the den.",
      ],
      [
        "prints",
        [-27, -86],
        "Inspect the second set of footprints beyond the trees.",
      ],
      [
        "maya",
        [-9, -104],
        "Meet Maya on the bank. Bring 4 wood for the boat and 2 meals for the crossing.",
      ],
    ],
  ),
  chapter(
    "lake",
    "Across the Silent Lake",
    [
      "Maya • Someone stood on that bank the whole way across. Where did he go?",
      "An elder • Some say बन झाँक्री calls people into the forest. I think he asks us to listen.",
    ],
    [
      [
        "repair",
        "boat",
        "Patch the rowboat with 4 wood before boarding with E.",
        { wood: 4 },
      ],
      [
        "row",
        [-176, -233],
        "E to board. Row west with W and steer with A / D. Reach the far inlet.",
      ],
      [
        "landing",
        [-215, -232],
        "E to leave. Bring a meal to the isolated lakeside kitchen.",
        { cooked: 1 },
      ],
    ],
  ),
  chapter(
    "falls",
    "The Waterfall’s Secret",
    [
      "Ban Jhākri • You came looking for a man. What else has gone missing?",
      "Kiran • The water. The stones are dry above the falls. Someone cut the channel.",
    ],
    [
      [
        "cave",
        [-155, -298],
        "Climb the bank or swim to the rock opening under Whiteveil Falls.",
      ],
      [
        "listen",
        [-155, -298],
        "Stay still at the opening and listen to the water for 5 seconds.",
      ],
    ],
  ),
  chapter(
    "voices",
    "Four Voices of Kirat",
    [
      "Maya • Four messages, one trail. Harka followed the timber carts uphill.",
      "Kiran • I’ll take the messages home. Nobody should have to guess who survived.",
    ],
    [
      [
        "rai",
        [-223, -265],
        "Meet Sumi Rai and clear the path to her kitchen.",
        null,
        "Sumi Rai • My father taught me our footpath by naming every bend. The carts took the bend above the alder.",
      ],
      [
        "limbu",
        [-246, -232],
        "Take Sumi’s message to Nima at the Yakthung / Limbu farm.",
        null,
        "Nima • We sent word twice. The runners couldn’t cross the slide. Tell Sumi the children are safe.",
      ],
      [
        "yakkha",
        [-218, -187],
        "Share provisions with Mira at the Yakkha settlement.",
        { cooked: 1 },
        "Mira • We’d just finished drying the maize when the spring turned brown. Harka took a jar upstream.",
      ],
      [
        "sunuwar",
        [-182, -150],
        "Help Arun at the Sunuwar crossing replace two planks.",
        { wood: 2 },
        "Arun • I held the lamp while Harka copied the numbers off those trucks. Look for blue paint on the stumps.",
      ],
    ],
  ),
  chapter(
    "spring",
    "The Wounded Mountain",
    [
      "Dhanraj • I paid those crews. I knew where the permit ended. I kept them cutting.",
      "Kiran • Baje found your ledger. Now help me get the water running again.",
    ],
    [
      [
        "ledger",
        [-147, -119],
        "Collect the contractor’s ledger at the illegal clearing.",
        null,
        "Truck numbers match the ledger. Freshly cut trunks were pushed across the spring.",
      ],
      ["water", [-116, -99], "Remove the timber blocking the spring."],
      [
        "plant",
        [-110, -95],
        "Plant Aama’s alder seedlings on the eroded bank.",
      ],
    ],
  ),
  chapter(
    "storm",
    "Night of the Great Storm",
    [
      "Maya • Everyone in the lower houses is accounted for. Someone saw smoke at the high shelter.",
      "Aama • That’s his fire. Go at first light, Kiran.",
    ],
    [
      [
        "rescue",
        [-82, -78],
        "Follow the lantern to rescue the family trapped in the storm.",
      ],
      [
        "grain",
        [-63, -64],
        "Recover the village seed baskets before they wash away.",
      ],
      [
        "choice",
        [-52, -54],
        "Dhanraj is trapped. At the marker, Y to rescue him or X to leave him.",
      ],
      [
        "camp",
        "fire",
        "Protect camp. Return to the hearth and keep it burning for 8 seconds. T adds wood.",
      ],
    ],
  ),
  chapter(
    "last",
    "The Last Fire",
    [
      "Harka • You found the spring, बाबु. I thought I’d have to walk back alone.",
      "Kiran • Lean on me. We’ve got a hearth to rebuild before Udhauli.",
    ],
    [
      [
        "harka",
        [-72, -48],
        "Find Harka Baje at the high shelter. He’s injured.",
      ],
      [
        "escort",
        home,
        "Guide Baje home before dusk. Walk slowly and wait if he falls behind.",
      ],
      [
        "rebuild",
        home,
        "Repair the communal hearth with 4 wood and 3 stone.",
        { wood: 4, stone: 3 },
      ],
    ],
  ),
  chapter(
    "dance",
    "The Dance of the Ancestors",
    [
      "वनले कहिल्यै बिर्सिँदैन, बाबु। बिर्सिने त हामी हौँ।",
      "The forest never forgets, child. It is we who forget.",
    ],
    [
      [
        "harvest",
        home,
        "Bring a cooked meal to the Udhauli gathering.",
        { cooked: 1 },
      ],
      [
        "dance",
        home,
        "Join the gathering as the Rai families begin Sakela Sili.",
      ],
    ],
  ),
];
const xy = (o) => o && [o.x, o.z];
export const valid = (s) =>
  s &&
  Number.isInteger(s.i) &&
  s.i >= 0 &&
  s.i <= steps.length &&
  Number.isInteger(s.respect) &&
  s.respect >= 0 &&
  s.respect <= 100 &&
  [null, true, false].includes(s.rescue);
export function expedition(storage, ui) {
  let s = { i: 0, respect: 0, rescue: null, introSeen: false };
  try {
    const v = JSON.parse(storage.getItem(key));
    if (valid(v)) s = v;
  } catch {}
  const save = () => {
    try {
      storage.setItem(key, JSON.stringify(s));
    } catch {}
  };
  let timer = 0,
    input = "",
    last = null,
    rowed = 0;
  const current = () => steps[s.i],
    stage = () => (current() ? missions.indexOf(current().m) : missions.length);
  function objective(p, b, c) {
    const a = current();
    if (!a)
      return {
        title: "The Path of the Ancestors",
        desc: "Explore freely, care for the forest and upgrade your home.",
        detail: "Respect " + s.respect + " · J Journal",
        progress: 1,
      };
    let { desc, point: target, cost, name, m } = a;
    if (typeof target === "string")
      target = xy(target === "boat" ? b.root.position : c[target]);
    const speaker = ui.speaker?.(name);
    if (speaker) target = xy(speaker);
    let detail = "Y · Interact",
      f = 0;
    if (cost)
      detail =
        Object.entries(cost)
          .map(([k, v]) => Math.min(c[k], v) + "/" + v + " " + k)
          .join(" · ") + " · Y";
    if(name==="thread"&&!c.crossed){
      target=c.bridge?[61,-82]:[36,-82];
      desc=c.bridge?"Walk from the west landing across the repaired bridge. Look for Harka’s blue thread.":"Bir and Tara will help. Gather 10 wood with G, take the rope at the west landing with G and press R to repair.";
      detail=c.bridge?"Cross on foot":Math.min(10,c.wood)+"/10 wood · "+(c.rope||0)+"/2 rope";
    }
    if (cost?.cooked && !c.cooked) {
      target = (c.meat||c.eggs||c.milk) ? xy(c.fire) : huntingGround;
      desc = c.meat||c.eggs||c.milk
        ? "K cooks eggs, milk or meat at the lit hearth. Save the meal for delivery."
        : "Collect eggs or milk at the farm, or follow the marker west to hunt. G harvests meat.";
      detail = "Need 1 cooked meal";
    }
    if (name === "build") detail = c.wood + " / 10 wood";
    if (name === "fire") detail = "3 wood + 3 stone";
    if (name === "repair" && !b.aboard && c.cooked < 2) {
      desc =
        "Pack 2 cooked meals for the far villages. Patch the boat with Y before boarding.";
      detail = c.cooked + "/2 meals · " + Math.min(c.wood, 4) + "/4 wood";
      if (c.fire) target = (c.meat||c.eggs||c.milk) ? xy(c.fire) : huntingGround;
    }
    if (name === "repair" && b.aboard)
      desc = "Press E to leave the boat, then Y to repair it from alongside.";
    if (name === "choice") detail = "Y Rescue · X Leave";
    if (name === "row") {
      if (!b.aboard) target = xy(b.root.position);
      else if (b.root.position.z > -185) target = [0, -195];
      detail = Math.floor(rowed) + " / 60 m · reach inlet";
      f = Math.min(0.95, rowed / 60);
    }
    const seconds = { dry: 6, listen: 5, camp: 8 }[name];
    if (seconds) {
      f = timer / seconds;
      detail = Math.floor(timer) + " / " + seconds + " seconds";
    }
    if (name === "escort")
      detail = "Baje · " + Math.round(ui.gap || 0) + " m behind";
    const distance = target ? Math.hypot(p.x - target[0], p.z - target[1]) : 0;
    return {
      title: m.title,
      desc,
      detail: detail + "   ·   J Journal",
      target,
      distance,
      progress: (s.i - m.start + f) / m.size,
    };
  }
  function update(dt, p, b, c) {
    const action = input;
    input = "";
    const a = current();
    if (!a || dt <= 0) return;
    const { name, m, cost } = a,
      o = objective(p, b, c);
    if(name==="thread"&&!c.crossed)return;
    let ok = false;
    if (name === "build") ok = c.level > 0;
    else if (name === "fire") ok = !!c.fire;
    else if (name === "row") {
      const v = b.root.position;
      if (b.aboard && last) {
        const d = Math.hypot(v.x - last[0], v.z - last[1]);
        if (d < dt * 5 + 0.03) rowed += d;
      }
      last = b.aboard ? xy(v) : null;
      ok =
        b.aboard &&
        rowed >= 60 &&
        Math.hypot(v.x - a.point[0], v.z - a.point[1]) < 28;
    } else if (name === "escort") ok = o.distance < 5 && ui.gap < 6;
    else if (["dry", "camp", "listen"].includes(name)) {
      const listening = name === "listen";
      timer =
        o.distance < (listening ? 8 : 3) &&
        (listening ? !ui.moving : c.fuel > 0 && Math.abs(p.y - c.fire.y) < 2)
          ? timer + dt
          : 0;
      ok = timer >= (listening ? 5 : name === "dry" ? 6 : 8);
    } else {
      if (
        o.distance > (name === "cave" ? 8 : 4) ||
        (ui.speaker?.(name) &&
          (Math.hypot(p.x - ui.speaker(name).x, p.z - ui.speaker(name).z) >
            2.65 ||
            Math.abs(p.y - ui.speaker(name).y) > 1.75)) ||
        !o.target ||
        b.aboard ||
        !(action === "KeyY" || (name === "choice" && action === "KeyX"))
      )
        return;
      if (name === "repair" && c.cooked < 2) return;
      if (cost && !ui.spend(cost)) return;
      if (name === "choice") s.rescue = action === "KeyY";
      ok = true;
    }
    if (!ok) return;
    if (
      [
        "meal",
        "landing",
        "rai",
        "limbu",
        "yakkha",
        "sunuwar",
        "plant",
        "rescue",
        "rebuild",
        "harvest",
      ].includes(name) ||
      (name === "choice" && s.rescue) ||
      (name === "maya" && !s.disturbed)
    )
      s.respect = Math.min(100, s.respect + 5);
    timer = 0;
    s.i++;
    save();
    return {
      mission: m,
      complete: current()?.m !== m,
      note:
        a.note ||
        {
          rescue: "Pema • I have the children. Please find our seed baskets.",
          harka: "Harka Baje • Take my arm, Kiran. I’ll follow you down.",
          harvest: "Aama • Put your bowl by the fire. The others are ready.",
        }[name] ||
        (name === "choice"
          ? s.rescue
            ? "Dhanraj • Give me the rope. I can still help carry the grain."
            : "You left Dhanraj behind. Maya marks his location for the rescue party."
          : ""),
    };
  }
  return {
    update,
    objective,
    save,
    markIntro() {
      s.introSeen = true;
      save();
    },
    act(code) {
      input = code;
    },
    disturb() {
      s.disturbed = true;
      s.respect = Math.max(0, s.respect - 5);
      save();
    },
    get state() {
      return {
        ...s,
        stage: stage(),
        step: current()?.name,
        notes: steps
          .slice(0, s.i)
          .filter((a) => a.note)
          .map((a) => a.note),
      };
    },
  };
}
