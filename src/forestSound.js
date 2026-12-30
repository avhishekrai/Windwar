// Isolated CC0 hits, not a recorded performance. See forest-audio/CREDITS.txt.
const files=["/forest-audio/419771.ogg","/forest-audio/419772.ogg","/forest-audio/419773.ogg","/forest-audio/bells.ogg"];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

// Trace from the player toward the first trunk or uphill bank in each sector.
// Delay is the excess source-reflector-listener path, in metres at 343 m/s.
export function reflections(world,p,source,az){
  const result=[];
  const direct=Math.hypot(source.x-p.x,source.z-p.z);
  for(let j=0;j<12;j++){
    const a=j*2.39996,dx=Math.cos(a),dz=Math.sin(a);
    for(let r=7+j%4;r<86;r+=3){
      const x=p.x+r*dx,z=p.z+r*dz;
      const bank=world.heightAt(x,z)>p.y+2.8;
      const trees=world.obstacles?.get(Math.floor(x/8)*4096+Math.floor(z/8));
      if(!bank&&!trees?.some(([tx,,tz,,height])=>height>4&&Math.hypot(x-tx,z-tz)<3))continue;
      const extra=r+Math.hypot(x-source.x,z-source.z)-direct;
      if(extra<5)continue;
      result.push({delay:extra/343,pan:Math.cos(a+az),gain:(bank?.145:.082)/(1+extra*.016)});
      break;
    }
  }
  return result;
}

function impulse(ctx,taps){
  const rate=ctx.sampleRate,ir=ctx.createBuffer(2,Math.ceil(rate*1.45),rate);
  let seed=2753;
  for(let side=0;side<2;side++){
    const data=ir.getChannelData(side);
    for(const {delay,pan,gain} of taps){
      const i=Math.round(rate*delay);
      data[i]+=gain*Math.sqrt(.5+(side?.45:-.45)*pan);
    }
    // Scattered reflections from foliage decay faster at high frequencies.
    let low=0;
    for(let i=Math.floor(rate*.046);i<data.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const t=i/rate;
      low+=(seed/2147483648-1-low)*(.42/(1+5*t));
      data[i]+=low*.029*Math.min(1,(t-.046)*18)*Math.exp(-4.4*t);
    }
  }
  return ir;
}

export async function loadForestSounds(ctx){
  return Promise.all(files.map(async path=>{
    const response=await fetch(path);
    if(!response.ok)throw Error("Missing "+path);
    const raw=await ctx.decodeAudioData(await response.arrayBuffer());
    const clip=ctx.createBuffer(1,raw.length,raw.sampleRate),samples=clip.getChannelData(0);
    let peak=0;
    for(let c=0;c<raw.numberOfChannels;c++){
      const channel=raw.getChannelData(c);
      for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/raw.numberOfChannels;
    }
    for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
    if(peak<.0001)throw Error("Empty "+path);
    for(let i=0;i<samples.length;i++)samples[i]/=peak;
    return clip;
  }));
}

export function forestMixer(ctx,master,buffers){
  let index=0,room,expires=-1;
  function echo(at,taps){
    if(room&&at<expires)return room;
    const node=ctx.createConvolver(),filter=ctx.createBiquadFilter();
    node.normalize=false;node.buffer=impulse(ctx,taps);
    filter.type="lowpass";filter.frequency.value=3150;filter.Q.value=.2;
    node.connect(filter).connect(master);
    room=node;expires=at+5;
    return node;
  }
  return function play(pan=0,level=1,pitch=1,space={},at=ctx.currentTime){
    const distance=space.distance??14;
    const tonal=ctx.createBiquadFilter(),stereo=ctx.createStereoPanner(),gain=ctx.createGain();
    tonal.type="lowpass";tonal.Q.value=.3;
    tonal.frequency.value=clamp(14500/(1+distance*.054),2600,14500);
    stereo.pan.value=pan;gain.gain.value=level*.84;
    tonal.connect(gain);gain.connect(stereo).connect(master);
    gain.connect(echo(at,space.taps??[]));
    const n=index++%3;
    const drum=ctx.createBufferSource();
    drum.buffer=buffers[n];drum.playbackRate.value=clamp(pitch,.85,1.09);
    drum.connect(tonal);drum.start(at);
    // Each movement of the frame shakes the small bells slightly after impact.
    const bell=ctx.createBufferSource(),env=ctx.createGain();
    const onset=at+[.023,.039,.016][n],length=[.64,.48,.76][n];
    bell.buffer=buffers[3];bell.playbackRate.value=[.97,1.025,.94][n];
    env.gain.setValueAtTime(0,onset);
    env.gain.linearRampToValueAtTime([.34,.24,.39][n],onset+.016);
    env.gain.setValueAtTime([.26,.19,.31][n],onset+.105);
    env.gain.exponentialRampToValueAtTime(.0001,onset+length);
    bell.connect(env).connect(tonal);
    bell.start(onset,[.327,2.05,3.84][n]);bell.stop(onset+length+.01);
  };
}
