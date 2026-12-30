import {forestMixer,loadForestSounds} from "./forestSound.js";
import {createWildlifeAudio} from "./wildlifeAudio.js";
﻿import { trail, river, climate, smooth } from "./land.js";
export function soundscape(slider) {
  let ctx,
    master,
    wind,
    leaves,
    surf,
    water,
    falls,
    rain,
    bugs,
    noise,
    wildlife,forest,
    step = 0,
    call = 1,storyDuck=1,blocked=false;
  function layer(freq, pan = 0, dur = 0, volume = 0) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    src.buffer = noise;
    src.loop = true;
    src.connect(filter).connect(stereo).connect(gain).connect(master);
    filter.type = "bandpass";
    filter.frequency.value = freq;
    stereo.pan.value = pan;
    gain.gain.value = volume;
    src.start(0, Math.random() * 2);
    if (dur) {
      gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + dur);
      src.stop(ctx.currentTime + dur);
    }
    return (value, p) => {
      gain.gain.setTargetAtTime(value, ctx.currentTime, 0.22);
      if (p !== undefined) stereo.pan.setTargetAtTime(p, ctx.currentTime, 0.1);
    };
  }
  function start() {
    if(blocked||document.hidden)return;
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(()=>{});
      return;
    }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    master.gain.value = +slider.value*storyDuck;
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    wind = layer(195);
    leaves = layer(3100);
    surf = layer(410);
    water = layer(1720);
    falls = layer(780);
    rain = layer(5600);
    bugs = layer(7100);
    wildlife=createWildlifeAudio(ctx,master,noise);
    loadForestSounds(ctx).then(samples=>{forest=forestMixer(ctx,master,samples)}).catch(e=>console.warn("Forest samples unavailable, using fallback drum",e));
  }
  addEventListener("pointerdown", start);
  addEventListener("keydown", start);
  slider.oninput = () => {
    if (master) master.gain.value = +slider.value*storyDuck;
  };
  function bird() {
    let pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.8 - 0.9;
    pan.connect(master);
    for (let i = 0; i < 3; i++) {
      let at = ctx.currentTime + i * 0.17,
        o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.setValueAtTime(1700 + i * 220, at);
      o.frequency.exponentialRampToValueAtTime(3300 - i * 280, at + 0.115);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.022, at + 0.03);
      g.gain.linearRampToValueAtTime(0, at + 0.13);
      o.connect(g).connect(pan);
      o.start(at);
      o.stop(at + 0.14);
    }
  }
  return {
    duck(value){const next=value?.28:1;if(next===storyDuck)return;storyDuck=next;if(master)master.gain.setTargetAtTime(+slider.value*storyDuck,ctx.currentTime,.18);},
    drum(pan=0,level=1,pitch=1,space){
      if(!ctx||blocked||+slider.value===0)return false;
      if(forest){forest(pan,level,pitch,space);return true;}
      const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=pan;
      stereo.connect(master);
      // One quiet reflection from the opposite hillside, routed through the same master.
      const delay=ctx.createDelay(),echo=ctx.createGain(),reflection=ctx.createStereoPanner();
      delay.delayTime.value=.29+.18*(1-level);
      echo.gain.value=.21;
      reflection.pan.value=-pan*.55;
      g.connect(delay).connect(echo).connect(reflection).connect(master);
      o.frequency.setValueAtTime(148*pitch,t);o.frequency.exponentialRampToValueAtTime(65*pitch,t+.13);
      g.gain.setValueAtTime(.55*level,t);g.gain.exponentialRampToValueAtTime(.0001,t+1.6);
      o.connect(g).connect(stereo);o.start();o.stop(t+1.65);
    },
    impact(kind){
      if(!ctx||blocked||!noise||!+slider.value)return;
      const stone=kind==="stone",t=ctx.currentTime;
      layer(stone?3600:1360,.05,.18,.55);
      layer(stone?670:245,0,.33,.69);
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.setValueAtTime((stone?1720:176)*(.97+Math.random()*.06),t);
      o.frequency.exponentialRampToValueAtTime(stone?1660:81,t+.09);
      g.gain.setValueAtTime(stone?.065:.23,t);
      g.gain.exponentialRampToValueAtTime(.0001,t+(stone?.54:.21));
      o.connect(g).connect(master);o.start();o.stop(t+.56);
    },
    animal(...args){wildlife?.animal(...args);},
    pause(value) {
      blocked=!!value;
      if (ctx) (blocked?ctx.suspend():ctx.resume()).catch(()=>{});
    },
    thunder() {
      if (ctx) layer(84, -0.36, 4, 1.35);
    },
    update(p, state, day, storm, dt, alpine=false) {
      if (!ctx) return;
      wildlife?.listener(p,state.az);
      let t = ctx.currentTime,
        x = p.x,
        z = p.z,
        d = Math.hypot(x + 155, z + 295),
        bank = river(z) - x,
        wet = climate(x, z, p.y)[0];
      wind(
        0.095 +
          storm * 0.28 +
          0.026 * Math.sin(t * 0.41) +
          Math.max(0, p.y) * 0.00043,
      );
      leaves(
        (alpine?0:Math.max(0, wet)) * 0.046 * (1 + Math.sin(t * 0.73) * 0.4),
        Math.sin(t * 0.1),
      );
      surf((0.16 + 0.075 * Math.sin(t * 0.74)) * smooth(22, 0, Math.abs(p.y)));
      falls(
        0.55 / (1 + d * 0.036),
        Math.sin(Math.atan2(-155 - x, 295 + z) - state.az),
      );
      water(
        (0.14 / (1 + Math.abs(bank) * 0.11)) * smooth(30, 0, p.y),
        Math.tanh(bank * 0.05),
      );
      rain(alpine?0:0.23 * smooth(0.54, 1, storm));
      bugs(alpine?0:(1 - day) * 0.034 * (1 + Math.sin(t * 16)));
      call -= dt;
      step -= dt;
      if (!alpine && call < 0 && day > 0.55 && storm < 0.6) {
        if(!wildlife?.bird())bird();
        call = 3 + Math.random() * 9;
      }
      if (state.moving && (state.grounded || state.swim) && step <= 0) {
        let dirt = alpine||Math.abs(x - trail(z)) < 1.5;
        layer(
          state.swim ? 840 : p.y < 2 ? 525 : dirt ? 370 : 1510,
          0,
          state.swim ? 0.56 : 0.21,
          state.swim ? 0.39 : 0.19,
        );
        layer(116, 0, 0.24, 0.32);
        step = state.swim ? 0.7 : state.fast ? 0.33 : 0.51;
      }
    },
  };
}
