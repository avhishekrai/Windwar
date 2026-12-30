// Fictional story dialogue. Use the supplied track when one is available.
import {sampleSpeech} from './speechFeatures.js';
import {station,peak} from "./guideRoute.js";
import {baseZ,routeDistanceAtZ} from "./summitRoute.js";
const recordedCues = [
  [
    10,
    "Kiran, see those orange markers? Stay close. I’ll wait at the bends.",
  ],
  [
    95,
    "Shorten your steps on the uphill. Find a pace you can keep.",
  ],
  [
    191,
    "In 2019, I called my expedition Project Possible. We started on Annapurna.",
  ],
  [
    293,
    "By October, I’d climbed all fourteen peaks above eight thousand metres. It took less than seven months.",
  ],
  [
    412,
    "Look back for a moment. Remember how the trail looks from this side. We still have to come down.",
  ],
  [
    531,
    "On Everest, I like to think just one bend ahead. Let’s get to that next marker together.",
  ],
  [
    680,
    "In January 2021, ten of us from Nepal made the first winter ascent of K2.",
  ],
  [
    780,
    "The fixed rope is just ahead. Come alongside me and press eight to clip in.",
  ],
  [
    846,
    "Kiran, walk towards the markers now.",
  ],
  [
    867,
    "Steep ice ahead. Take your axe when you clip in.",
  ],
  [
    1040,
    "In 2019, I went from Everest to Lhotse, then Makalu, in under forty-nine hours.",
  ],
  [
    1145,
    "When the wind picks up, watch for my signal. I’ll show you which way to move.",
  ],
  [
    1260,
    "We’re high on the ridge now. Take your time. I’ll stay within reach.",
  ],
  [
    1355,
    "We made it, Kiran. Take in the view. Then we’ll turn around and head home.",
  ],
];
// Keep the supplied dialogue and recording indexes unchanged. The old ridge
// progress used Z metres; the new switchbacks use actual horizontal distance.
export const cues=recordedCues.map(([old,text],index)=>[
 index===recordedCues.length-1?peak:
 index===9?station+routeDistanceAtZ(-882)-8:
 index===8?station+routeDistanceAtZ(-814):
 old>station?station+routeDistanceAtZ(baseZ-(old-station)):old,text
]);
export function trailVoice(volume) {
  const speech = new Audio();
  const overrides=new Map();
  let next = 0,
    currentIndex = -1,
    active = null,
    after = 0,
    expires = 0,
    began = 0;
  function stop() {
    speech.pause();
    if (active) after = performance.now() + 4200;
    active = null;
    currentIndex=-1;
  }
  function reset(s = 0) {
    stop();
    next = 0;
    after = 0;
    while (next < cues.length && cues[next][0] <= s) next++;
  }
  const adjust = () => (speech.volume = Number(volume.value));
  volume.addEventListener("input", adjust);
  function update(step, d, enabled, urgent) {
    const now = performance.now();
    if (!step || !enabled || urgent || d > 12) {
      stop();
      return "";
    }
    if (active && (now >= expires || (overrides.has(currentIndex) && speech.ended))) stop();
    if (
      !active &&
      next < cues.length &&
      now >= after &&
      d < 9 &&
      step.s >= cues[next][0] &&
      (step.done ? d < 4 : step.delta > 0.001)
    ) {
      // Never queue a backlog if the player skips ahead.
      while (next + 1 < cues.length && step.s >= cues[next + 1][0]) next++;
      currentIndex=next;
      active = cues[next++];
      const recording = overrides.get(currentIndex);
      began = now;
      expires = now + Math.max(8500, active[1].length * 86);
      if (recording) {
        expires = Math.max(expires, now + (recording.duration || 0) * 1000 + 500);
        speech.src = recording.url;
        speech.currentTime = 0;
        adjust();
        speech.play().catch(() => {}); // Captions still work with playback blocked.
      }
    }
    return active?.[1] || "";
  }
  return {
    update,
    stop,
    reset,
    replace(index,url,frames,duration){
      if(index<0||index>=cues.length)return false;
      if(currentIndex===index)stop();
      const old=overrides.get(index);if(old)URL.revokeObjectURL(old.url);
      overrides.set(index,{url,frames,duration});return true;
    },
    get performance(){
      const recording=overrides.get(currentIndex), talking=!!active&&!!recording&&!speech.paused&&!speech.ended;
      const time=talking?speech.currentTime||0:active?Math.max(0,(performance.now()-began)/1000):0;
      return {talking,gesturing:!!active,time,lineIndex:currentIndex,features:talking?sampleSpeech(recording.frames,speech.currentTime):[0,0,0,active ? .35 : 0],recorded:!!recording};
    },
    get active() {
      return !!active;
    },
  };
}
