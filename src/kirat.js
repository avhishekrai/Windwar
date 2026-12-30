import {height,waterLevel} from "./land.js";
import {withinChulo} from "./standingFloor.js";
import { huntingGround, wolfHollow } from "./valleyMap.js";
import {missionDestination} from "./navigation.js";
import {alpineSteps,trailSteps,villageDeparture,clueText} from "./everestStory.js";
export const key = "windward.kirat.1";
export const strand = [-2,-118];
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
        strand,
        "Follow the muddy runoff and driftwood downhill to Alder Lake. Recover Baje's blue-threaded satchel from the receding waterline (Y).",
        null,
        "Inside the bag, a wet map and a spool of blue thread. Baje marked a spring above Whiteveil.",
      ],
      ["aama", home, "Carry the soaked satchel back uphill to Aama. Press Y to tell her what you found."],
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
        [8,-24.2],
        "Aama has offered you shelter. Walk through the front door of her house.",
        null,"Aama made room for me at home. We can stay here while the village recovers."
      ],
      [
        "fire",
        [8.48,-25.18],
        "Step up to the kitchen chulo and press Y to tend the embers with Aama’s firewood."
      ],
      [
        "dry",
        [8.48,-25.18],
        "Warm yourself by Aama’s chulo and listen to what happened the night of the flood."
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
        "Sanu and Rupa shared our porridge with their children. The seed grain is safe. Rupa saw Baje heading toward the bridge.",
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
        "Follow the trail lights to the tracks. You can investigate at any time; crouch with Ctrl near the den and leave the wolf family space.",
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
        "E to board. W/S row forward/back; A/D steer. Follow the lake waypoints to the far inlet.",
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
        [8.48,-25.18],
        "Take shelter at Aama’s chulo for 8 seconds. You can also keep your own campfire burning.",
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
  chapter("expedition","Baje's Hidden Map",[
    "Harka Baje • Kiran, an old expedition sketch was left on the high mountain. The blue thread on my satchel is its mark.",
    "Kiran • I'll follow the trail to Khumbu. If the survey is still there, I'll bring you its message."
  ],[
    ["expeditionLetter",home,"Read Baje's old expedition journal beside the communal hearth.",null,"Baje's journal points to a fictional survey case on Everest, tied with blue thread. An expedition guide will meet you only after Base Camp."],
    ["expeditionDepart",villageDeparture,"Follow the village trail to the departure point. Press Y to travel to Gokyo."]
  ]),
  chapter("khumbu","The Trail to Base Camp",[
    "Kiran • From Gokyo, the road leads across Cho La and through the Khumbu.",
    "At Base Camp a guide waits; the mountain will not forgive impatience."
  ],[
    ...trailSteps.map(name=>[name,null,"Follow the marked trek through each stop."]),
    ["meetNims",null,"Meet Nims Dai at Base Camp and speak to him.",null,"Nims Dai joined the fictional expedition as guide at Base Camp."]
  ]),
  chapter("everestClue","The Summit's Secret",[
    "Kiran • The survey sketch shows a stone chamber under Whiteveil. Baje, what did they find?",
    "Harka Baje • When the snow melts, we'll follow the spring together. The forest still has a story to tell."
  ],[
    ["summitApproach",null,"Walk with Nims Dai to the fixed rope."],
    ["summitClue",null,"Reach Everest's summit and examine the blue-threaded survey case.",null,clueText],
    ["summitDescent",null,"Descend safely to the climbing station."],
    ["returnClue",home,"Return to Kirat and show Baje the sketch at the communal hearth.",null,"Baje confirmed the sketch. A sealed chamber beneath Whiteveil is the next mystery."]
  ]),
];
const xy = (o) => o && [o.x, o.z];
export const valid = (s) =>
  s &&
  (s.foodPhase===undefined||[1,2].includes(s.foodPhase)) &&
  (s.rowed===undefined||(Number.isFinite(s.rowed)&&s.rowed>=0&&s.rowed<=60)) &&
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
    rowed = s.rowed??0, rowedSaved=rowed;
  const current = () => steps[s.i],
    stage = () => (current() ? missions.indexOf(current().m) : missions.length);
  // Keep the original three stage IDs so older saves resume at the same point.
  function kitchen(p){
    const d=ui.aamaHouse;
    if(!d)return {};
    const u=p.x-d.x,v=p.z-d.z;
    const inside=u> -5.4&&u<2&&Math.abs(v)<1.45&&Math.abs(p.y-d.y)<1;
    return {inside,near:inside&&Math.hypot(u-.48,v+.18)<1.02};
  }
  const surface=(x,z)=>ui.missionSurface?.(x,z)??Math.max(height(x,z),waterLevel(x,z));
  function verticalReach(p,target,name){
    if(!target||!Number.isFinite(p.y))return false;
    const y=surface(target[0],target[1]);
    if(name==="cave"||name==="listen")return Math.abs(p.y-surface(p.x,p.z))<3.3&&Math.abs(p.y-y)<10;
    return Math.abs(p.y-y)<3.2;
  }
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
    // A required resident may be asleep. Guide the player to the accessible
    // front entrance and wait for the resident's normal get-up/exit animation.
    // Never ask the player to collide with a bed or advance a sleeping dialogue.
    const host=ui.questHostStatus?.(name);
    if(host?.waiting&&!(name==="meal"&&s.foodPhase)){
      const target=[host.x,host.z],distance=Math.hypot(p.x-host.x,p.z-host.z);
      return {title:m.title,target,distance,progress:(s.i-m.start)/m.size,
        destination:host.name+"'s front entrance",
        desc:host.waking?host.name+" is getting up to help. Wait beside the entrance and leave the doorway clear. The mission will continue when they arrive.":host.name+" is resting. Approach the front entrance to call them out.",
        detail:host.waking?"Wait for "+host.name+" to come outside":"Approach the house - no need to wait until morning",
        interaction:"",waitingForHost:true};
    }
    if(name==="meal"&&ui.startFood){
      const phase=s.foodPhase||0, family=phase===1?"Sanu":"Rupa",d=ui.aamaHouse;
      const target=phase?[phase===1?16.8:21.4,-13.7]:[8.48,-25.18];
      const distance=Math.hypot(p.x-target[0],p.z-target[1]);
      const ready=!b.aboard&&(phase?distance<2.45&&Math.abs(p.y-(ui.cinematicActor?.(family)?.position.y??p.y))<1.6:
        withinChulo(p,d));
      return {title:m.title,target,distance,progress:phase/3,
        destination:phase?family+" · family shelter":"Aama’s chulo",
        desc:phase?"Take the warm millet porridge to "+family+" and the children at the pavilion.":"Press K at Aama’s chulo to cook porridge for two households. Aama has set aside millet and water.",
        detail:phase?(phase-1)+" / 2 families fed · "+(3-phase)+" portions left · Y Share":"K Cook the village meal · J Journal",
        interaction:ready?(phase?"Y Serve "+family+"’s family":"K Cook with Aama"):""};
    }
    let destination=missionDestination[name]||m.title;
    if(alpineSteps.includes(name)){target=villageDeparture;destination="Departure for Gokyo";desc="Return to the departure marker and press Y to resume the Himalayan expedition.";}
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
      destination=c.bridge?"East bridge landing":"West bridge landing · rope and repair";
      desc=c.bridge?"Walk from the west landing across the repaired bridge. Look for Harka’s blue thread.":"Bir and Tara will help. Fell trees for 10 wood with G, take the rope at the west landing with G and press R to repair.";
      detail=c.bridge?"Cross on foot":Math.min(10,c.wood)+"/10 wood · "+(c.rope||0)+"/2 rope";
    }
    const rawFood=!!(c.meat||c.eggs||c.milk||c.millet&&c.water);
    const needWater=!rawFood&&c.millet>0;
    if (cost?.cooked && (c.cooked??0)<cost.cooked) {
      target = rawFood ? (xy(c.fire)||home) : needWater?[6,-14.5]: (!c.bow||!c.arrows?[ -2.93,-17.52 ]:huntingGround);
      destination=rawFood?(c.fire?"Your campfire · cook food":"Aama\u0027s kitchen · cook food"):needWater?"Communal water stand - fetch water":(!c.bow||!c.arrows?"Village chicken coop · collect eggs":"Deep Alder Forest · gather food");
      desc = rawFood
          ? c.fire?"K cooks eggs, milk, meat or millet porridge at the lit hearth. Save the meal for delivery.":"Visit Aama\u0027s home for a lit chulo or build your campfire (T). K cooks food."
        : needWater?"Fetch water with 5 at the communal stand, then cook millet porridge (K).": c.bow===0
          ? "Collect eggs or milk at the farm, or harvest millet and fetch water. To hunt, craft an Ash bow (U) and arrows (C) before heading west."
          : c.arrows===0 ? "Collect eggs, milk or millet at the farm, or craft arrows (C) and hunt west of the village."
          : "Collect eggs, milk or millet, or follow the marker west to hunt. G harvests meat.";
      detail = (c.cooked??0)+"/"+cost.cooked+" cooked meals";
    }
    if(name==="build")detail="Walk inside · the door opens automatically";
    if(name==="fire")detail="Y Tend chulo · family firewood";
    if(name==="camp"&&c.fire&&!kitchen(p).inside){
      target=xy(c.fire);destination="Your campfire";
      desc="Keep your campfire burning for 8 seconds with T, or warm up at Aama’s chulo.";
    }
    if (name === "repair" && !b.aboard && c.cooked < 2) {
      desc =
        "Pack 2 cooked meals for the far villages. Patch the boat with Y before boarding.";
      detail = c.cooked + "/2 meals · " + Math.min(c.wood, 4) + "/4 wood";
      target = rawFood ? (xy(c.fire)||home) : needWater?[6,-14.5]: (!c.bow||!c.arrows?[-2.93,-17.52]:huntingGround);
      destination=rawFood?(c.fire?"Your campfire · cook food":"Aama\u0027s kitchen · cook food"):needWater?"Communal water stand - fetch water":(!c.bow||!c.arrows?"Village chicken coop · collect eggs":"Deep Alder Forest · gather food");
    }
    if (name === "repair" && b.aboard)
      desc = "Press E to leave the boat, then Y to repair it from alongside.";
    if (name === "choice") detail = "Y Rescue · X Leave";
    if (name === "row") {
      if (!b.aboard){target=xy(b.root.position);destination="Rowboat · board here"}
      else if (b.root.position.z > -185){target=[0,-195];destination="Alder Lake · open water"}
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
    const nonInteract=["build","row","escort","dry","listen","camp"];
    const canAfford=!cost||Object.entries(cost).every(([k,v])=>(c[k]??0)>=v);
    const atSpeaker=!speaker||distance<=2.65&&Math.abs(p.y-speaker.y)<1.75;
    const canInteract=(name!=="fire"||kitchen(p).near)&&!!target&&!b.aboard&&!nonInteract.includes(name)&&!(name==="thread"&&!c.crossed)&&!(name==="repair"&&(c.cooked??0)<2)&&canAfford&&atSpeaker&&(speaker||verticalReach(p,target,name))&&distance<=(name==="cave"?8:4);
    const hints={fire:"Y Tend Aama’s chulo",expeditionLetter:"Y Read Baje’s expedition journal",expeditionDepart:"Y Travel to Gokyo",returnClue:"Y Show Baje the summit sketch",bag:"Y Inspect Baje\u0027s satchel",aama:"Y Give the bag to Aama",meal:"Y Share a cooked meal",thread:"Y Inspect the blue thread",hut:"Y Search Baje\u0027s hut",tracks:"Y Examine the tracks",prints:"Y Inspect the footprints",maya:"Y Talk to Maya",repair:"Y Patch the rowboat",landing:"Y Deliver the meal",cave:"Y Investigate the opening",ledger:"Y Collect the ledger",water:"Y Clear the spring",plant:"Y Plant the seedlings",rescue:"Y Help the stranded family",grain:"Y Recover the seed baskets",choice:"Y Rescue Dhanraj / X Leave",harka:"Y Help Harka Baje",rebuild:"Y Repair the communal hearth",harvest:"Y Share food at the gathering",dance:"Y Join the gathering"};
    return {
      title: m.title,
      desc,
      detail: detail + "   ·   J Journal",
      target,
      destination,
      distance,
      interaction:canInteract?(hints[name]||"Y Continue mission"):"",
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
    if(o.waitingForHost)return;
    let ok=false;
    if(name==="meal"&&ui.startFood){
      const phase=s.foodPhase||0;
      if(!o.interaction||action!==(phase?"KeyY":"KeyK")||!ui.startFood(phase))return;
      if(phase<2){s.foodPhase=phase+1;save();return {mission:m,complete:false};}
      delete s.foodPhase;
      ok=true;
    }
    else if(alpineSteps.includes(name)||(name==="thread"&&!c.crossed))return;
    else if (name === "build") ok = !b.aboard&&kitchen(p).inside;
    else if (name === "fire") {
      ok=action==="KeyY"&&!!o.interaction;
      if(ok)ui.aamaHouse.heat=Math.max(ui.aamaHouse.heat,120);
    }
    else if (name === "row") {
      const v = b.root.position;
      if (b.aboard && last) {
        const d = Math.hypot(v.x - last[0], v.z - last[1]);
        if (d < dt * 5 + 0.03) {rowed=Math.min(60,rowed+d);s.rowed=rowed;if(rowed-rowedSaved>=3||rowed===60&&rowedSaved!==60){rowedSaved=rowed;save();}}
      }
      last = b.aboard ? xy(v) : null;
      ok =
        b.aboard &&
        rowed >= 60 &&
        Math.hypot(v.x - a.point[0], v.z - a.point[1]) < 28;
    } else if (name === "escort") ok = o.distance < 5 && ui.gap < 6&&verticalReach(p,o.target,name);
    else if (["dry", "camp", "listen"].includes(name)) {
      const listening = name === "listen";
      const family=!listening&&!b.aboard&&kitchen(p).near;
      if(family&&name==="dry"&&ui.startHearth&&!ui.hearthSeen){ui.startHearth();return null;}
      if(family&&ui.hearthSeen&&name==="dry")timer=6;
      if(family)ui.aamaHouse.heat=Math.max(12,ui.aamaHouse.heat);
      const camp=name==="camp"&&c.fire&&c.fuel>0&&Math.abs(p.y-c.fire.y)<2&&Math.hypot(p.x-c.fire.x,p.z-c.fire.z)<3;
      timer=(listening?o.distance<8&&!ui.moving&&verticalReach(p,o.target,name):family||camp)?timer+dt:0;
      ok = timer >= (listening ? 5 : name === "dry" ? 6 : 8);
    } else {
      if (
        o.distance > (name === "cave" ? 8 : 4) ||
        (ui.speaker?.(name) &&
          (Math.hypot(p.x - ui.speaker(name).x, p.z - ui.speaker(name).z) >
            2.65 ||
            Math.abs(p.y - ui.speaker(name).y) > 1.75)) ||
        !o.target ||
        (!ui.speaker?.(name)&&!verticalReach(p,o.target,name)) ||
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
    if(name==="row")delete s.rowed;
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
    advanceAlpine(name){const a=current();if(!a||a.name!==name||!alpineSteps.includes(name))return false;s.i++;save();return {mission:a.m,complete:current()?.m!==a.m,note:a.note||""};},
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
