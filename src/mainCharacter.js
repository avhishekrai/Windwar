
import * as T from "three";
import {modelBuffer} from "./modelBuffer.js";
import {patchWetClothing} from "./wetClothing.js";
import {makeFingerPose} from "./fingerPose.js";
import {applyImportedJumpFingers} from "./suppliedJump.js";
import {installFaceMorphs,installSpeechMorph,makeFaceAnimator} from "./facialExpressions.js";
import {installBreathingMorphs,makeBreathingAnimator} from "./breathing.js";
import {softenShoulderCap} from "./shoulderShape.js";
import {refineHumanHands} from "./humanHands.js";
import {reduceFingerSize} from "./fingerSize.js";
import {styleTiedHair,patchTiedHair,attachTiedBun} from "./tiedHair.js";
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4;
const skeletonMap={
  Hips:"pelvis",Spine:"spine_02",Spine1:"spine_04",Spine2:"spine_05",Neck:"neck_01",Head:"head",
  LeftShoulder:"clavicle_l",RightShoulder:"clavicle_r",
  LeftArm:"upperarm_l",RightArm:"upperarm_r",LeftForeArm:"lowerarm_l",RightForeArm:"lowerarm_r",
  LeftHand:"hand_l",RightHand:"hand_r",
  LeftUpLeg:"thigh_l",RightUpLeg:"thigh_r",LeftLeg:"calf_l",RightLeg:"calf_r",
  LeftFoot:"foot_l",RightFoot:"foot_r",LeftToeBase:"ball_l",RightToeBase:"ball_r",
};
const nextBone={
 Hips:"Spine",Spine:"Spine1",Spine1:"Spine2",Spine2:"Neck",Neck:"Head",
 LeftShoulder:"LeftArm",RightShoulder:"RightArm",
 LeftArm:"LeftForeArm",RightArm:"RightForeArm",LeftForeArm:"LeftHand",RightForeArm:"RightHand",
 LeftUpLeg:"LeftLeg",RightUpLeg:"RightLeg",LeftLeg:"LeftFoot",RightLeg:"RightFoot",
 LeftFoot:"LeftToeBase",RightFoot:"RightToeBase",
};
const short=name=>name.replace(/^mixamorig/,"");
const pos=b=>b.getWorldPosition(new V());
const quat=b=>b.getWorldQuaternion(new Q());
export function createMainVisual(buffer,driver,parent,{appearance="original"}={}){
  const refined=appearance==="refined";
  const view=new DataView(buffer),hlen=view.getUint32(0,true);
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,hlen)));
  if(data.version!==1)throw Error("Unsupported main character asset format");
  const n=data.vertexCount;let o=4+hlen+(4-hlen%4)%4;
  const read=(Type,count)=>{const a=new Type(buffer.slice(o,o+count*Type.BYTES_PER_ELEMENT));o+=a.byteLength;return a;};
  const rawPos=read(Uint16Array,n*3),rawNorm=read(Int16Array,n*3),uv=read(Float32Array,n*2);
  const boneIndex=read(Uint8Array,n*4),rawWeight=read(Uint8Array,n*4),indices=read(Uint32Array,data.indexCount);
  if(o!==buffer.byteLength)throw Error("Main character asset length mismatch");
  const positions=new Float32Array(n*3),normals=new Float32Array(n*3),weights=new Float32Array(n*4);
  for(let i=0;i<n*3;i++){positions[i]=data.min[i%3]+rawPos[i]/65535*data.span[i%3];normals[i]=rawNorm[i]/32767;}
  for(let i=0;i<n*4;i++)weights[i]=rawWeight[i]/255;
  const root=new T.Group();root.name="Supplied main T-pose character";
  parent.add(root);
  const bones=data.bones.map(b=>{const o=new T.Bone();o.name=b.n;o.position.fromArray(b.t);o.quaternion.fromArray(b.q);return o;});
  for(let i=0;i<bones.length;i++){const p=data.bones[i].p;(p<0?root:bones[p]).add(bones[i]);}
  root.updateWorldMatrix(true,true);
  const lookup=Object.fromEntries(bones.map(b=>[short(b.name),b]));
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(positions,3));geo.setAttribute("normal",new T.BufferAttribute(normals,3));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));geo.setAttribute("skinIndex",new T.Uint8BufferAttribute(boneIndex,4));
  geo.setAttribute("skinWeight",new T.BufferAttribute(weights,4));geo.setIndex(new T.BufferAttribute(indices,1));
  for(const g of data.groups)geo.addGroup(g.start,g.count,g.materialIndex);
  if(refined){refineHumanHands(geo,lookup);softenShoulderCap(geo);}
  else reduceFingerSize(geo,bones,lookup);
  installFaceMorphs(geo);installSpeechMorph(geo);installBreathingMorphs(geo,bones);
  if(refined)styleTiedHair(geo);geo.computeBoundingBox();geo.computeBoundingSphere();
  const loader=new T.TextureLoader();
  const bodySoak={value:0},lowerSoak={value:0},soakHeight={value:0},wetClock={value:0};
  const materials=["/main-character-body.jpg","/main-character-head.jpg"].map((url,i)=>{
    const map=loader.load(url);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const material=new T.MeshStandardMaterial({name:i?"Supplied head":"Supplied outfit",map,color:0xffffff,vertexColors:refined,roughness:i?.82:.95,metalness:0,side:T.FrontSide});
    // This photogrammetry-style atlas places unrelated skin and cloth islands
    // next to one another. Large mip footprints bleed skin into dark fabric.
    // Bound sampling to the padded base levels to keep the original colors.
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>", `#ifdef USE_MAP
        vec2 atlasDx=dFdx(vMapUv), atlasDy=dFdy(vMapUv);
        float footprint=max(length(atlasDx),length(atlasDy))*2048.;
        float atlasScale=min(1.,1.5/max(footprint,1e-5));
        vec4 sampledDiffuseColor=textureGrad(map,vMapUv,atlasDx*atlasScale,atlasDy*atlasScale);
        diffuseColor*=sampledDiffuseColor;
        #endif`);
      if(i===1&&refined)patchTiedHair(shader);
      patchWetClothing(shader,bodySoak,lowerSoak,soakHeight,wetClock,i);
    };
    material.customProgramCacheKey=()=>"main-character-atlas-wet-"+appearance+"-v6-"+i;
    return material;
  });
  const visible=new T.SkinnedMesh(geo,materials);visible.name="MainCharacterFBX";
  visible.castShadow=true;visible.receiveShadow=true;visible.frustumCulled=false;
  root.add(visible);root.updateWorldMatrix(true,true);
  visible.bind(new T.Skeleton(bones));
  const face=makeFaceAnimator(visible),breathing=makeBreathingAnimator(visible);
  const hairstyle=refined?attachTiedBun(root,lookup.Head,geo):null;
  // The game's original animated skeleton remains the gameplay driver.
  // Retarget absolute joint frames so its IK, foot plant, camera and rowing
  // contacts still work. The source is A-pose while this asset is T-pose.
  const maps=[];
  for(const target of bones){
    const name=short(target.name),src=driver[skeletonMap[name]];if(!src)continue;
    let offset;
    if(name==="LeftHand"||name==="RightHand"){
      // Mixamo +Y is finger extension and +Z is palm curl. The original
      // hands have mirrored X/Y axes; both palms stay on the current handle.
      const s=name==="LeftHand"?1:-1;
      offset=new Q().setFromRotationMatrix(new M().makeBasis(new V(0,0,1),new V(s,0,0),new V(0,s,0)));
    }else{
      let sourceRest=quat(src);
      const next=nextBone[name],srcNext=driver[skeletonMap[next]],targetNext=lookup[next];
      if(srcNext&&targetNext){
        const a=pos(srcNext).sub(pos(src)).normalize(),b=pos(targetNext).sub(pos(target)).normalize();
        if(a.lengthSq()>.1&&b.lengthSq()>.1)sourceRest=new Q().setFromUnitVectors(a,b).multiply(sourceRest);
      }
      offset=sourceRest.invert().multiply(quat(target));
    }
    maps.push({target,src,offset});
  }
  const required=Object.keys(skeletonMap);
  if(maps.length!==required.length)throw Error("Missing target skeleton mapping: "+required.filter(n=>!lookup[n]).join(","));
  const hands=refined?makeFingerPose(lookup):originalFingerPose(bones);
  let haft=false,row=false,jumpPhase="",jumpProgress=0;const grip={l:0,r:0};
  const scratchPos=new V(),scratchQ=new Q(),parentQ=new Q(),inverse=new M();
  function sync(){
    // All mapped bones are in parent-first order. No allocations in the
    // per-frame body retarget; retaining exact source joint placement keeps
    // the silhouette registered during seated, swimming and climbing poses.
    parent.updateWorldMatrix(true,true);
    root.updateWorldMatrix(true,false);
    for(const {target,src,offset} of maps){
      src.getWorldPosition(scratchPos);
      inverse.copy(target.parent.matrixWorld).invert();
      target.position.copy(scratchPos.applyMatrix4(inverse));
      src.getWorldQuaternion(scratchQ).multiply(offset);
      target.parent.getWorldQuaternion(parentQ).invert();
      target.quaternion.copy(parentQ.multiply(scratchQ));
      target.updateWorldMatrix(false,false);
    }
    hands.apply(grip,row);
    if(haft)for(const f of hands.fingers){
      const thumb=f.bone.name.includes("Thumb"),j=f.j??(f.digit-1),sign=f.side==="l"?1:-1;
      const amount=grip[f.side];
      const bend=thumb?[.58,.73,.4][j]:[.64,1.08,.78][j];
      f.bone.quaternion.copy(f.rest);
      if(thumb&&j===0)f.bone.rotateZ(-sign*.68*amount);
      f.bone.rotateX(amount*bend);
    }
    applyImportedJumpFingers(lookup,jumpPhase,jumpProgress,grip,row);
    root.updateMatrixWorld(true);
  }
  function setRowGrip(v){row=!!v;}
  function setJumpFinger(phase,progress){jumpPhase=phase;jumpProgress=progress;}
  function setGrip(side,amount){grip[side]=T.MathUtils.clamp(amount,0,1);}
  const palm=(side,out=new V())=>lookup[side==="l"?"LeftHand":"RightHand"].localToWorld(out.set(0,haft?.091:.106,haft?.031:.051));
  function setWetness(body,lower,height,time){bodySoak.value=body;lowerSoak.value=lower;soakHeight.value=height+data.min[1];wetClock.value=time;}
  return {appearance,root,mesh:visible,bones,lookup,maps,sync,setHaft:v=>{haft=v},setRowGrip,setGrip,setJumpFinger,palm,setWetness,face,breathing,hairstyle,source:data.source,sourceSha256:data.sourceSha256};
}
export async function loadMainVisual(driver,parent,options){
  const r=await fetch("/main-character.bin");
  if(!r.ok)throw Error("Main T-pose character failed to load");
  return createMainVisual(await modelBuffer(r),driver,parent,options);
}

// Original pre-edit T-pose resting and held-hand pose, preserved exactly.
function originalFingerPose(bones){
  const fingers=bones.filter(b=>/Hand(Thumb|Index|Middle|Ring|Pinky)[123]$/.test(b.name)).map(b=>({
    bone:b,rest:b.quaternion.clone(),side:b.name.includes("Left")?"l":"r",digit:Number(b.name.at(-1)),thumb:b.name.includes("Thumb")
  }));
  const turn=new Q(),x=new V(1,0,0);
  function apply(grip,row){
    for(const f of fingers){
      const amount=row?1:grip[f.side];
      const bend=f.thumb?[.26,.45,.27][f.digit-1]:[.79,1.15,.65][f.digit-1];
      f.bone.quaternion.copy(f.rest).multiply(turn.setFromAxisAngle(x,bend*amount));
    }
  }
  return {apply,fingers};
}
