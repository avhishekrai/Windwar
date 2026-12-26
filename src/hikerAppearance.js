
import * as T from "three";

export const hikerMaps = {
  "/BODY-baseColor.jpeg": "/HIKER-body.jpeg",
  "/JACKET-baseColor.jpeg": "/HIKER-jacket.jpeg",
  "/JEANS-baseColor.jpeg": "/HIKER-trousers.jpeg",
  "/BACKPACK-baseColor.jpeg": "/HIKER-backpack.jpeg",
  "/SHOES-baseColor.jpeg": "/HIKER-shoes.jpeg",
};

const headParts = new Set(["Body3","Hair","Eye","Eyebrows","Eyeleash","Mouth1"]);
export function refineHikerGeometry(name,positions) {
  if (!headParts.has(name) && !["Backpack","Jacket","Jeans"].includes(name)) return;
  for(let i=0;i<positions.length;i+=3){
    const y=positions[i+1], z=positions[i+2];
    // Slightly fuller cheeks and jaw, consistently across the eye, hair,
    // mouth and skin surfaces; retain the original skeleton and UVs.
    if(headParts.has(name) && y>1.57){
      const amount=T.MathUtils.smoothstep(y,1.57,1.65)*(1-T.MathUtils.smoothstep(y,1.76,1.865));
      positions[i]*=1+.065*amount;
    }
    if(name==="Hair" && y>1.76){
      const sweep=T.MathUtils.smoothstep(y,1.76,1.83)*T.MathUtils.smoothstep(z,.085,.18);
      positions[i+2]-=.019*sweep;
    }
    if(name==="Jacket"){
      const torso=(1-T.MathUtils.smoothstep(Math.abs(positions[i]),.16,.28))*T.MathUtils.smoothstep(y,.94,1.12)*(1-T.MathUtils.smoothstep(y,1.48,1.62));
      positions[i]*=1+.095*torso; positions[i+2]+=(z-.05)*.07*torso;
    }
    if(name==="Jeans" && y>.16 && y<1.03){
      const center=Math.sign(positions[i])*.102,amount=T.MathUtils.smoothstep(y,.16,.34)*(1-T.MathUtils.smoothstep(y,.82,1.03));
      positions[i]+=(positions[i]-center)*.12*amount; positions[i+2]+=(z-.05)*.07*amount;
    }
    if(name==="Backpack"){
      const back=T.MathUtils.smoothstep(-z,.035,.18);
      positions[i]*=1+.06*back;
      positions[i+2]=z-.025*back;
      positions[i+1]=y+.023*back*T.MathUtils.smoothstep(y,1.28,1.60);
    }
  }
}
export function attachReferenceGear(model,bones) {
  // Accessories follow the original articulated rig instead of the camera.
  const hair=new T.MeshStandardMaterial({color:0xffffff,roughness:.77,metalness:0,vertexColors:true});
  const geo=new T.SphereGeometry(1,28,20), verts=geo.attributes.position;
  const colors=new Float32Array(verts.count*3);
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);
    const angle=Math.atan2(z,x);
    const ridge=1+.045*Math.cos(angle*16+y*10);
    verts.setXYZ(i,x*ridge,y*(1+.015*Math.sin(angle*11)),z*ridge);
    const shade=.012+.012*(.5+.5*Math.cos(angle*16+y*10));
    colors.set([shade*1.12,shade,shade*.87],i*3);
  }
  geo.setAttribute("color",new T.BufferAttribute(colors,3));geo.computeVertexNormals();
  const bun=new T.Mesh(geo,hair);bun.name="Tied hair bun";
  bun.position.set(0,1.803,-.096);bun.scale.set(.044,.047,.045);
  bun.castShadow=true;bun.receiveShadow=true; model.add(bun);
  const tie=new T.Mesh(new T.TorusGeometry(.032,.004,8,24),new T.MeshStandardMaterial({color:0x191815,roughness:.9}));
  tie.name="Hair tie";tie.position.set(0,1.803,-.070);tie.castShadow=true;model.add(tie);
  model.updateMatrixWorld(true);bones.head.attach(bun);bones.head.attach(tie);
  const bottle=new T.Group();bottle.name="Blue hiking bottle";bottle.position.set(-.209,1.24,-.164);
  const blue=new T.MeshStandardMaterial({color:0x1559a0,roughness:.37,metalness:.48});
  const silver=new T.MeshStandardMaterial({color:0xb4bcc0,roughness:.32,metalness:.55});
  const dark=new T.MeshStandardMaterial({color:0x263036,roughness:.75});
  function piece(g,m,y){const o=new T.Mesh(g,m);o.position.y=y;o.castShadow=true;o.receiveShadow=true;bottle.add(o);return o}
  piece(new T.CylinderGeometry(.024,.025,.142,20),blue,0);
  piece(new T.CylinderGeometry(.019,.024,.024,20),blue,.080);
  piece(new T.CylinderGeometry(.019,.019,.027,20),silver,.102);
  piece(new T.CylinderGeometry(.026,.026,.006,20),dark,-.065);
  piece(new T.CylinderGeometry(.026,.026,.017,20),dark,-.019);
  model.add(bottle);model.updateMatrixWorld(true);
  bones.spine_04.attach(bottle);
  return {bun,tie,bottle};
}
