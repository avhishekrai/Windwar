import {MathUtils,Vector2} from "three";
import {wind,windDirection} from "./weatherUniforms.js";

export const whiteveil=new Vector2(-155,-295);
const smooth=MathUtils.smoothstep;

// A broad curtain of falling water, a dense splash zone and a lower,
// downwind plume. Evaluate independently of rain and of lake immersion.
export function waterfallExposure(p,time){
  const x=p.x-whiteveil.x,z=p.z-whiteveil.y;
  if(Math.abs(x)>31||z>31||z< -9||p.y>55)return 0;
  const curtain=1-smooth(Math.abs(x),5,10);
  const direct=curtain*(1-smooth(Math.abs(z+18*Math.pow(Math.max(0,(p.y+6)/60),5)),1,3.5));
  const heightFade=1-smooth(p.y,2,8);
  const edge=Math.max(0,Math.abs(x)-6.4);
  const core=1-smooth(Math.hypot(edge,z*.92),1.8,8.5);
  const drift=Math.min(3,wind.value)*(2.1+.38*Math.sin(time*1.14));
  const r=Math.hypot((x-windDirection.value.x*drift)*.82,z-3.8-windDirection.value.y*drift);
  const plume=(1-smooth(r,2,15))*(.38+.06*Math.sin(time*1.8+x*.45+z*.7));
  return Math.max(direct,heightFade*Math.max(core,plume)*(smooth(z,-7,-2)));
}

// Interfering crests from different parts of the curtain distort reflections.
// Advect two sizes of foam with the outward wash and underlying lake current.
export const impactGLSL=`
float whitewater=0.;
vec2 pool=worldPosition.xz-fallsOrigin;
if(dot(pool,pool)<900.){
  vec2 outward=pool*vec2(.56,1.);
  float dist=length(outward);
  vec2 flow=outward/max(.1,dist);
  vec2 leftWave=pool-vec2(-5.,.6);
  vec2 rightWave=pool-vec2(4.,.2);
  float r1=length(leftWave),r2=length(rightWave);
  float breakup=texture2D(fallsGrain,pool*.049+vec2(.026,-.067)*time).r-.46;
  float a=r1*2.85-time*5.1+breakup*2.4;
  float b=r2*3.52-time*5.82+breakup*2.;
  float fade=(1.-smoothstep(4.,25.,length(pool)))*smoothstep(-4.,.6,pool.y);
  float crest=.56*sin(a)+.44*sin(b);
  surfaceNormal.xz+=fade*(.17*cos(a)*leftWave/max(.2,r1)+.13*cos(b)*rightWave/max(.2,r2));
  rippleTone+=fade*crest*.14;
  vec2 wash=pool-velocity*.38;
  vec2 radialUV=vec2(dist*.13-time*.21,pool.x*.089+breakup*.17);
  float eddy=texture2D(fallsGrain,radialUV).r;
  float froth=texture2D(fallsGrain,wash*.37+vec2(.057,-.41)*time).r;
  float edge=length(vec2(max(0.,abs(pool.x)-5.),pool.y-.5));
  float sheet=1.-smoothstep(.6,6.2,edge+breakup*4.5);
  float lace=1.-smoothstep(2.,13.5,dist+breakup*5.);
  float bubbles=smoothstep(.34,.62,eddy*.58+froth*.42+breakup*.32+.05*crest);
  whitewater=clamp(sheet*(.53+.56*froth)+lace*bubbles*.81+
    fade*(.13*smoothstep(.6,1.,sin(a))+.09*smoothstep(.7,1.,sin(b)))*(.28+.72*bubbles),0.,.98);
  surfaceNormal.xz+=sheet*(noise.xy*.32+flow*breakup*.38);
}
`;
