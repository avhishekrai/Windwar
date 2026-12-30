import * as T from "three";
import {wind,windDirection,rainStrength} from "./weatherUniforms.js";
import {hairWeightsBase64} from "./hairMask.js";

// Simulate three coupled sections per lock. Interpolate on the GPU so villagers
// can share the original skinned geometry without sharing their motion.
export function hairMotion(actor,head,mesh,{player=false,cap,ties=[],seed=0}={}){
  const links=Array.from({length:4},()=>new T.Vector3());
  const speeds=links.map(()=>new T.Vector3());
  const wet={value:0}, phase={value:seed*2.41};
  const old=new T.Vector3(), velocity=new T.Vector3(), v=new T.Vector3(), force=new T.Vector3();
  const base=cap?.color.clone(), mount=ties.map(o=>o.position.clone());
  let ready=false, yaw=0;
  if(mesh){
    const mat=player?mesh.material[1]:mesh.material;
    if(player&&!mesh.geometry.attributes.hairMask){
      const bytes=Uint8Array.from(atob(hairWeightsBase64),s=>s.charCodeAt(0));
      mesh.geometry.setAttribute("hairMask",new T.Uint8BufferAttribute(bytes,1,true));
    }
    function patch(material,depth=false){
      const prev=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>key+"-locks-"+player;
      material.onBeforeCompile=function(shader,...args){
        prev.call(this,shader,...args);
        Object.assign(shader.uniforms,{locks:{value:links},hairWet:wet,hairPhase:phase});
        const attr=player&&!shader.vertexShader.includes("attribute float hairMask;")?"attribute float hairMask;":"";
        shader.vertexShader=attr+"uniform vec3 locks[4]; uniform float hairPhase,hairWet; varying float lockMask;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
          lockMask=${player?"smoothstep(.24,.88,hairMask)":"1."};
          float strand=1.-smoothstep(1.60,1.815,position.y);
          float section=min(2.999,strand*3.);
          int joint=int(section);
          vec3 sway=mix(locks[joint],locks[joint+1],fract(section));
          float groupWave=sin(position.x*108.+position.z*63.+hairPhase);
          float freeEnd=lockMask*strand;
          transformed+=sway*freeEnd*(1.+.21*groupWave*(1.-hairWet));
          transformed.x-=position.x*freeEnd*hairWet*.063;
          transformed.y-=.008*freeEnd*hairWet;
          transformed.z+=min(0.,position.z)*freeEnd*.05*hairWet;
        `);
        if(!depth)shader.fragmentShader="uniform float hairWet; varying float lockMask;\n"+shader.fragmentShader
          .replace("#include <color_fragment>","#include <color_fragment>\n diffuseColor.rgb*=1.-.34*hairWet*lockMask;")
          .replace("#include <lights_physical_fragment>","roughnessFactor=mix(roughnessFactor,.37,hairWet*lockMask);\n#include <lights_physical_fragment>");
      };
      material.needsUpdate=true;
    }
    patch(mat);
    mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,alphaMap:mat.alphaMap,alphaTest:mat.alphaTest});
    patch(mesh.customDepthMaterial,true);
  }
  return function update(dt,{covered=false,soak,flick=0,gust=0,resting=false}={}){
    if(!(dt>0))return;
    const target=soak??(covered?0:Math.min(1,rainStrength.value*1.6));
    wet.value=T.MathUtils.damp(wet.value,target,target>wet.value?1.7:.083,dt);
    const w=wet.value;
    head.getWorldPosition(v);
    const angle=actor.rotation.y;
    if(!ready||dt>.25||old.distanceToSquared(v)>1){
      old.copy(v);velocity.setScalar(0);yaw=angle;ready=true;
      for(const a of [...links,...speeds])a.setScalar(0);
    }
    force.copy(v);v.sub(old).multiplyScalar(1/dt).clampLength(0,8);old.copy(force);
    const turn=T.MathUtils.clamp(Math.sin(angle-yaw)/dt,-6,6);yaw=angle;
    const air=covered?0:Math.min(3,wind.value+gust*1.6);
    const x=air*windDirection.value.x-.31*v.x+.54*(velocity.x-v.x);
    const z=air*windDirection.value.y-.31*v.z+.54*(velocity.z-v.z);
    const c=Math.cos(angle),s=Math.sin(angle);
    force.set(x*c-z*s+turn*.24,(velocity.y-v.y)*.85+.09*Math.hypot(x,z),z*c+x*s);
    velocity.lerp(v,1-Math.exp(-11*dt));
    force.clampLength(0,3).multiplyScalar(resting?0:(player?.017:.010)*(1-.64*w));
    force.x+=flick*.047;
    const steps=Math.ceil(Math.min(dt,.12)*120),h=Math.min(dt,.12)/steps;
    for(let k=0;k<steps;k++){
      phase.value+=h*(5+air*2);
      for(let j=1;j<=3;j++){
        const strength=j/3*(1+.19*Math.sin(phase.value-j*.85));
        speeds[j].addScaledVector(force,220*h*strength).addScaledVector(links[j],-340*h)
          .addScaledVector(links[j-1],120*h).multiplyScalar(Math.exp(-(14+w*14)*h));
        links[j].addScaledVector(speeds[j],h).clampLength(0,player?.048:.032);
      }
    }
    if(cap){cap.color.copy(base).multiplyScalar(1-.35*w);cap.roughness=.83-.44*w;}
    ties.forEach((o,i)=>{
      o.position.copy(mount[i]).addScaledVector(links[3],o.scale.y>.10?.19:.48);
      o.rotation.z=links[3].x*4;o.rotation.x=-links[3].z*4;
    });
    return links[3];
  };
}
