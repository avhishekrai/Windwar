import * as T from "three";

const biasMatrix=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
const up=new T.Vector3(0,1,0);
export function reflectedPoint(point,planeY,out=new T.Vector3()){
 return out.set(point.x,2*planeY-point.y,point.z);
}
// Project world coordinates into the mirrored viewpoint before applying the
// oblique near plane, so reflection sampling stays aligned with the lake.
export function configurePlanarCamera(source,planeY,mirror,textureMatrix){
 const position=new T.Vector3(),direction=new T.Vector3(),orientation=new T.Quaternion();
 source.updateMatrixWorld();
 source.getWorldPosition(position);source.getWorldDirection(direction);
 source.getWorldQuaternion(orientation);
 reflectedPoint(position,planeY,mirror.position);
 mirror.up.copy(up).applyQuaternion(orientation).reflect(up);
 direction.reflect(up);
 mirror.lookAt(mirror.position.clone().add(direction));
 mirror.near=source.near;mirror.far=source.far;
 mirror.layers.mask=source.layers.mask&~2; // keep expensive ground clutter out of the mirror
 mirror.updateMatrixWorld();
 mirror.projectionMatrix.copy(source.projectionMatrix);
 textureMatrix.copy(biasMatrix).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(up,new T.Vector3(0,planeY,0));
 plane.applyMatrix4(mirror.matrixWorldInverse);
 const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
 const p=mirror.projectionMatrix.elements;
 const corner=new T.Vector4((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
 const denominator=clip.dot(corner);
 if(Math.abs(denominator)<1e-7)return false;
 clip.multiplyScalar(2/denominator);
 p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1-.0004;p[14]=clip.w;
 mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
 return true;
}
export function planarResolution(width,height,q,load=0){
 const aspect=Math.max(.5,Math.min(2.65,width/Math.max(1,height)));
 const ratio=load>=2?.72:load>=1?.86:1;
 const h=Math.min(height,[128,256,384,512][q]*ratio);
 const w=Math.min(width,h*aspect);
 return [Math.max(16,Math.round(w/16)*16),Math.max(16,Math.round(h/16)*16)];
}
export function planarRefreshInterval(q,load,moving,active,altitude){
 let interval=moving?[5,3,2,2][q]:[9,6,4,3][q];
 if(active&&moving&&q===3)interval=1;
 if(active)interval=Math.min(interval,[5,3,2,2][q]);
 if(altitude>110&&!active)interval=Math.max(interval,8);
 return interval+Math.max(0,load);
}
export function createPlanarReflection(q,water,renderer,scene){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
 target.texture.name="Windward planar mirror HDR";
 const mirror=new T.PerspectiveCamera(),textureMatrix=new T.Matrix4(),eye=new T.Vector3(),direction=new T.Vector3();
 const lastEye=new T.Vector3(Infinity,0,0),lastDirection=new T.Vector3(0,0,-1),outputSize=new T.Vector2(),texel=new T.Vector2(1,1);
 const state={target,mirror,textureMatrix,eye,texel,updates:0,frames:0,valid:false,load:0,active:false};
 let age=Infinity,previousY=NaN,rendering=false;
 state.render=(source)=>{
   if(rendering||source===mirror)return;
   state.frames++;age++;
   source.getWorldPosition(eye);source.getWorldDirection(direction);
   const planeY=water.matrixWorld.elements[13];
   if(eye.y<=planeY+.035){state.valid=false;return;}
   renderer.getDrawingBufferSize(outputSize);
   const [w,h]=planarResolution(outputSize.x,outputSize.y,q,state.load);
   const moved=eye.distanceTo(lastEye)>.145||direction.dot(lastDirection)<.99972;
   const resize=target.width!==w||target.height!==h;
   const interval=planarRefreshInterval(q,state.load,moved,state.active,eye.y-planeY);
   if(!resize&&state.valid&&previousY===planeY&&age<interval)return;
   if(resize){target.setSize(w,h);texel.set(1/w,1/h);}
   if(!configurePlanarCamera(source,planeY,mirror,textureMatrix)){state.valid=false;return;}
   const original=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,level=renderer.getActiveMipmapLevel?.()??0;
   const xr=renderer.xr.enabled,auto=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate,visible=water.visible;
   rendering=true;
   try{
     water.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
     renderer.setRenderTarget(target);
     renderer.state.buffers.depth.setMask(true);
     if(!renderer.autoClear)renderer.clear();
     renderer.render(scene,mirror);
     state.valid=true;state.updates++;age=0;lastEye.copy(eye);lastDirection.copy(direction);previousY=planeY;
   }finally{
     water.visible=visible;renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=needs;
     renderer.setRenderTarget(original,face,level);
     if(source.viewport)renderer.state.viewport(source.viewport);
     rendering=false;
   }
 };
 return state;
}
export const reflectionGLSL=`
uniform vec2 planarTexel;
uniform float planarValid;
vec3 samplePlanarReflection(sampler2D reflectionMap,vec4 projective,vec2 tilt,float invDistance,float roughness,float light){
 vec2 uv=projective.xy/max(.0001,projective.w);
 vec2 distortion=-tilt*min(.062,.001+invDistance)*2.15;
 distortion.x*=planarTexel.x/max(planarTexel.y,.00001);
 distortion=clamp(distortion,vec2(-.055),vec2(.055));
 uv+=distortion;
 float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
 float visible=smoothstep(.006,.045,edge)*step(.0001,projective.w)*planarValid;
 vec2 margin=planarTexel*2.;
 vec2 sampleUV=clamp(uv,margin,vec2(1.)-margin);
 vec3 reflected=texture2D(reflectionMap,sampleUV).rgb;
#if PLANAR_SOFT_FILTER == 1
 vec2 spread=planarTexel*(.42+roughness*2.1);
 reflected=reflected*.64+.18*texture2D(reflectionMap,clamp(sampleUV+spread,margin,vec2(1.)-margin)).rgb+.18*texture2D(reflectionMap,clamp(sampleUV-spread,margin,vec2(1.)-margin)).rgb;
#endif
 vec3 sky=mix(vec3(.012,.025,.058),vec3(.35,.48,.60),clamp(light,0.,1.));
 return mix(sky,reflected,visible);
}
`;
