const clamp=x=>Math.max(0,Math.min(1,x));
export const speechFps=40;
// Analyze the supplied audio rather than drive the face from a timer.
// Soft-gated RMS follows syllables and pauses; band energy distinguishes broad vowel shapes.
export function analyzeSpeech(pcm,rate){
 const step=rate/speechFps, n=Math.ceil(pcm.length/step), raw=[];
 let max=0,low=0,mid=0;
 for(let i=0;i<n;i++){
  let sum=0,l=0,m=0,h=0,count=0;
  const from=Math.floor(i*step),to=Math.min(pcm.length,Math.floor((i+1)*step));
  for(let j=from;j<to;j++){
   const v=pcm[j];low+=(v-low)*Math.min(1,2*Math.PI*450/rate);mid+=(v-mid)*Math.min(1,2*Math.PI*1850/rate);
   sum+=v*v;l+=low*low;m+=(mid-low)**2;h+=(v-mid)**2;count++;
  }
  const rms=Math.sqrt(sum/Math.max(1,count));max=Math.max(max,rms);raw.push([rms,l,m,h]);
 }
 const ref=Math.max(.012,...raw.map(x=>x[0]).sort((a,b)=>b-a).slice(Math.floor(n*.08),Math.floor(n*.08)+1),max*.46);
 const frames=[];
 for(const [r,l,m,h] of raw){
  const e=clamp((r/ref-.035)/.96),gate=Math.pow(e,.62);
  const total=l+m+h+1e-9;
  const round=gate*clamp((l/total-.25)*1.25),spread=gate*clamp((m+h)/total*.94);
  frames.push([gate,round,spread,e].map(x=>Math.round(clamp(x)*255)));
 }
 return frames;
}
export function sampleSpeech(frames,time){
 if(!frames?.length||!Number.isFinite(time)||time<0||time*speechFps>=frames.length)return [0,0,0,0];
 const k=time*speechFps,i=Math.floor(k),f=k-i,a=frames[i],b=frames[i+1]||[0,0,0,0];
 return a.map((x,j)=>(x+(b[j]-x)*f)/255);
}
