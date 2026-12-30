import * as T from "three";
// Static visual props are not always physical obstacles (boundary stakes,
// hanging trim, baskets). Keep a narrow camera-only index of their true meshes.
export function registerCameraProp(world,object){
 if(!object?.geometry)return;
 object.geometry.computeBoundingBox();object.geometry.computeBoundingSphere();
 object.updateMatrixWorld(true);
 const bounds=object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld);
 if(bounds.max.y-bounds.min.y<.42)return;
 (world.cameraProps??=[]).push({object,bounds});
}
export function createCameraClearance(world){
 const ray=new T.Raycaster(),direction=new T.Vector3(),origin=new T.Vector3(),side=new T.Vector3(),hits=[],center=new T.Vector3(Infinity,Infinity,Infinity);let nearby=[],seenCount=-1,range=0;
 return (focus,end,maxDistance)=>{
  if(!world.cameraProps?.length||maxDistance<=.3)return maxDistance;
  if(seenCount!==world.cameraProps.length||center.distanceToSquared(focus)>1.5*1.5||Math.abs(range-maxDistance)>1){center.copy(focus);seenCount=world.cameraProps.length;range=maxDistance;nearby=world.cameraProps.filter(({bounds})=>bounds.distanceToPoint(center)<range+2.2);}if(!nearby.length)return maxDistance;
  direction.copy(end).sub(focus);const length=direction.length();if(length<=.01)return maxDistance;
  side.set(direction.z,0,-direction.x).normalize();
  let fraction=1;
  // A centre ray alone can miss a foreground stump below the chest or a
  // sign just off-centre. Test the visible torso and both shoulders as well.
  for(const [lateral,down] of [[0,0],[0,-.67],[.36,-.16],[-.36,-.16]]){
    origin.copy(focus).addScaledVector(side,lateral);origin.y+=down;
    direction.copy(end).sub(origin);const d=direction.length();if(d<=.01)continue;
    ray.set(origin,direction.multiplyScalar(1/d));ray.near=.15;ray.far=d*fraction;
    for(const {object,bounds} of nearby){
      if(!object.visible||!object.parent||bounds.distanceToPoint(origin)>ray.far+.2||!ray.ray.intersectsBox(bounds))continue;
      hits.length=0;ray.intersectObject(object,false,hits);
      if(hits.length&&hits[0].distance<d*fraction){fraction=hits[0].distance/d;ray.far=d*fraction;}
    }
  }
  return fraction<1?Math.max(.18,maxDistance*fraction-.2):maxDistance;
 };
}