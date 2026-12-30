import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
// Expedition-only gear, mounted to the same back-oriented spine frame as the
// bow sling. The user's original body, face, clothes and skin are untouched.
export function expeditionPack(hero){
 const root=new T.Group();root.name="Himalayan expedition backpack";root.visible=false;
 const spine=hero.boneByName.spine_05;if(!spine)return root;
 spine.add(root);root.position.set(-.17,.15,0);
 const pixels=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const v=208+8*((x+y)%2)+Math.round(5*Math.sin(x*1.53)*Math.cos(y*1.17));
  pixels.set([v,v,v,255],(y*64+x)*4);
 }const texture=new T.DataTexture(pixels,64,64);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(7,7);texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
 const shell=new T.MeshStandardMaterial({color:0x42584b,map:texture,roughness:.96,metalness:0}),
 panel=new T.MeshStandardMaterial({color:0x293b34,map:texture,roughness:.93,metalness:0}),
 trim=new T.MeshStandardMaterial({color:0x1d2320,roughness:.98}),
 buckle=new T.MeshStandardMaterial({color:0x778178,roughness:.65,metalness:.2}),
 orange=new T.MeshStandardMaterial({color:0xc58b45,roughness:.9});
 const box=(w,h,d,r,mat,x,y,z)=>{const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;root.add(m);return m;};
 box(.51,.22,.32,.05,shell,-.04,.105,0);
 box(.16,.24,.35,.045,panel,.21,.11,0);
 box(.25,.077,.25,.025,panel,-.05,.235,0);
 // Reinforced base, webbing straps, compression buckles and reflective strip.
 box(.075,.235,.33,.02,trim,-.285,.105,0);
 for(const side of [-1,1]){
  box(.36,.021,.039,.008,trim,-.04,.259,side*.105);
  box(.043,.03,.047,.007,buckle,.045,.269,side*.105);
  box(.135,.105,.095,.02,panel,-.17,.13,side*.175);
  box(.11,.017,.035,.006,orange,.14,.25,side*.07);
 }
 // Two curved shoulder straps run over the actual shoulders, not through the
 // back. Their front ends lie low on the chest and join the waist belt.
 for(const side of [-1,1]){
  const curve=new T.CatmullRomCurve3([
    new T.Vector3(.15,.015,side*.12),new T.Vector3(.29,-.015,side*.13),
    new T.Vector3(.17,-.28,side*.135),new T.Vector3(-.13,-.31,side*.12),new T.Vector3(-.26,-.23,side*.16)
  ]);
  const strap=new T.Mesh(new T.TubeGeometry(curve,16,.018,6,false),trim);
  strap.castShadow=true;root.add(strap);
 }
 box(.036,.04,.21,.006,buckle,-.045,-.31,0);
 return root;
}