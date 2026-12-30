// Continuous, smooth audibility from a nearby source to complete silence.
export function distanceGain(distance,near,far){
 const d=Math.max(0,Number(distance)||0);
 const t=Math.max(0,Math.min(1,(d-near)/Math.max(.001,far-near)));
 return (1-t)*(1-t)*(1+2*t);
}
export function voiceSpatial(source,listener,az=0,near=1.5,far=18){
 const dx=source.x-listener.x,dy=(source.y??0)-(listener.y??0),dz=source.z-listener.z;
 const distance=Math.hypot(dx,dy,dz);
 return {distance,level:distanceGain(distance,near,far),pan:Math.max(-.8,Math.min(.8,(dx*Math.cos(az)-dz*Math.sin(az))/Math.max(2,distance)*.72))};
}