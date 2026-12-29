// Original game dialogue. Only the separate Base Camp greeting uses the supplied recording.
import {sampleSpeech} from './speechFeatures.js';
import {nimsSpeechData} from './nimsSpeechData.js';
export const cues = [
  [
    10,
    "Kiran, see those orange markers? Stay close. I’ll wait at the bends.",
    "/nims-story-0.m4a",
  ],
  [
    95,
    "Shorten your steps on the uphill. Find a pace you can keep.",
    "/nims-story-1.m4a",
  ],
  [
    191,
    "In 2019, I called my expedition Project Possible. We started on Annapurna.",
    "/nims-story-2.m4a",
  ],
  [
    293,
    "By October, I’d climbed all fourteen peaks above eight thousand metres. It took less than seven months.",
    "/nims-story-3.m4a",
  ],
  [
    412,
    "Look back for a moment. Remember how the trail looks from this side. We still have to come down.",
    "/nims-story-4.m4a",
  ],
  [
    531,
    "On Everest, I like to think just one bend ahead. Let’s get to that next marker together.",
    "/nims-story-5.m4a",
  ],
  [
    680,
    "In January 2021, ten of us from Nepal made the first winter ascent of K2.",
    "/nims-story-6.m4a",
  ],
  [
    780,
    "The fixed rope is just ahead. Come alongside me and press eight to clip in.",
    "/nims-story-7.m4a",
  ],
  [
    855,
    "Watch my rhythm, Kiran. Plant the axe, then bring your feet up.",
    "/nims-story-8.m4a",
  ],
  [
    947,
    "Keep an eye on your oxygen gauge. If your grip starts to slip, stop and rest.",
    "/nims-story-9.m4a",
  ],
  [
    1040,
    "In 2019, I went from Everest to Lhotse, then Makalu, in under forty-nine hours.",
    "/nims-story-10.m4a",
  ],
  [
    1145,
    "When the wind picks up, watch for my signal. I’ll show you which way to move.",
    "/nims-story-11.m4a",
  ],
  [
    1260,
    "We’re high on the ridge now. Take your time. I’ll stay within reach.",
    "/nims-story-12.m4a",
  ],
  [
    1355,
    "We made it, Kiran. Take in the view. Then we’ll turn around and head home.",
    "/nims-story-13.m4a",
  ],
];
export function trailVoice(volume) {
  const speech = new Audio();
  const overrides=new Map();
  let next = 0,
    currentIndex = -1,
    active = null,
    after = 0,
    expires = 0;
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
    if (active && (speech.ended || now > expires && speech.paused)) stop();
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
      speech.src = overrides.get(currentIndex)?.url || active[2];
      adjust();
      expires = now + Math.max(8500, active[1].length * 86);
      speech.play().catch(() => {}); // Captions still work with playback blocked.
    }
    return active?.[1] || "";
  }
  return {
    update,
    stop,
    reset,
    replace(index,url,frames){
      if(index<0||index>=cues.length)return false;
      if(currentIndex===index)stop();
      const old=overrides.get(index);if(old)URL.revokeObjectURL(old.url);
      overrides.set(index,{url,frames});return true;
    },
    get performance(){
      const talking=!!active&&!speech.paused&&!speech.ended;
      return {talking,time:speech.currentTime||0,lineIndex:currentIndex,features:talking?sampleSpeech(overrides.get(currentIndex)?.frames||nimsSpeechData[currentIndex+1],speech.currentTime):[0,0,0,0],recorded:overrides.has(currentIndex)};
    },
    get active() {
      return !!active;
    },
  };
}
