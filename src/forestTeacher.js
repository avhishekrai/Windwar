import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {solve} from "./guideClimb.js";
import {palmInHand} from "./rowingGrip.js";
const V=T.Vector3,Q=T.Quaternion, smooth=T.MathUtils.smoothstep;

// Batch the carved wood, coils, beads and hide in each rigid assembly.
function carving(parent,name){
  const shapes=[];
  function add(g,color,x,y,z,rx=0,ry=0,rz=0){
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    const c=new T.Color(color),p=g.attributes.position,col=[];
    for(let i=0;i<p.count;i++){
      const f=.91+.09*Math.sin(p.getX(i)*175+p.getY(i)*49+i*.83);
      col.push(c.r*f,c.g*f,c.b*f);
    }
    g.setAttribute("color",new T.Float32BufferAttribute(col,3));shapes.push(g);
  }
  function oval(c,x,y,z,a,b,d,tilt=0){add(new T.SphereGeometry(1,12,9).scale(a,b,d),c,x,y,z,0,0,tilt)}
  function cord(c,r,...points){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new V(...v))),12,r,6,false),c,0,0,0);
  }
  function finish(){
    const g=mergeGeometries(shapes,false);
    shapes.forEach(s=>s.dispose());
    const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}));
    m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  return {add,oval,cord,finish};
}

function mane(head){
  const a=carving(head,"Coiled crown and copper beard");
  a.oval(0x421c10,0,.146,.018,.116,.104,.132);
  for(let i=0;i<22;i++){
    const u=i*2.4,x=Math.sin(u),z=Math.cos(u),c=[0x572811,0x753313,0x401c11,0x90491d][i%4];
    a.cord(c,.012,[.104*x,.128,.025+.119*z],[.096*x,.194,.017+.103*z],[.043*x,.245,.01+.06*z]);
    if(z<.45)a.cord(c,.021,[.093*x,.162,.015+.104*z],[.117*x,.053,.116*z],[.135*x,-.056,.11*z-.03],[.156*x,-.13+.048*Math.cos(4*u),.102*z-.063]);
  }
  for(let i=0;i<8;i++)a.add(new T.TorusGeometry(.054-.002*i,.013,7,24),i===1?0xc5964f:i%2?0x703117:0x492011,.008*Math.sin(i),.231+i*.011,.008,1.54,.08,.14*Math.cos(i));
  a.oval(0x532311,0,.305,.008,.046,.031,.048);
  a.oval(0x542819,0,-.037,.092,.085,.09,.048);
  for(let j=-7;j<=7;j++){
    const x=j*.0104,k=Math.abs(j)/7;
    a.cord([0x522416,0x713718,0x754020][(j+9)%3],.012,
      [x,.012+k*.06,.126-.045*k*k],[x+.007*Math.cos(j),-.025,.136-.045*k*k],[x*.86+.012*Math.sin(j),-.104+.048*k,.134],[x*.63,-.169+.049*k+.011*Math.sin(j*4),.155]);
  }
  for(const s of [-1,1]){
    a.cord(0x54220e,.012,[0,.035,.142],[s*.027,.032,.144],[s*.059,.006,.127]);
    a.add(new T.TorusGeometry(.022,.004,6,18),0xce9342,.106*s,.025,.052,0,s*.55);
  }
  return a.finish();
}

// Grow tapered locks from the actual skinned garment triangles. Use the
// source bone weights on all three corners so the roots move with the limb.
function pelt(o){
  const g=o.geometry,{position:p,normal:n,skinIndex:si,skinWeight:sw}=g.attributes;
  let seed=43;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pos=[],col=[],indices=[],weights=[],a=new V(),dir=new V(),edge=new V(),tip=new V(),c=new T.Color();
  for(let k=0;k<p.count;k++){
    a.fromBufferAttribute(p,k);dir.fromBufferAttribute(n,k).normalize();
    if(a.y<.13||a.y>1.56)continue;
    const arm=Math.abs(a.x)>.26;
    edge.set(arm?0:1,arm?1:0,0).cross(dir);
    if(edge.lengthSq()<.05)edge.set(0,0,1).cross(dir);
    edge.normalize().multiplyScalar(.004+rand()*.009);
    tip.copy(a).addScaledVector(dir,.016+.027*rand());
    if(arm)tip.x-=Math.sign(a.x)*.042;
    tip.y+=.018+rand()*.047;
    tip.z+=.02*(rand()-.5);
    c.setHex([0x49200e,0x733617,0x984819,0xa45925,0x602b12][k%5]);
    for(const j of [-1,1,0]){
      if(j===0)pos.push(...tip.toArray());else pos.push(a.x+j*edge.x,a.y+j*edge.y,a.z+j*edge.z);
      const tint=j===0?1.5:.52;col.push(c.r*tint,c.g*tint,c.b*tint);
      for(let l=0;l<4;l++){indices.push(si.getComponent(k,l));weights.push(sw.getComponent(k,l))}
    }
  }
  const fur=new T.BufferGeometry();
  fur.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  fur.setAttribute("color",new T.Float32BufferAttribute(col,3));
  fur.setAttribute("skinIndex",new T.Uint16BufferAttribute(indices,4));
  fur.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  fur.computeVertexNormals();
  const coat=new T.SkinnedMesh(fur,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));
  coat.name="Russet guard hairs";coat.bind(o.skeleton,o.bindMatrix);coat.frustumCulled=false;o.parent.add(coat);
  o.material=new T.MeshStandardMaterial({color:0x622810,roughness:1});
}

function instruments(model){
  const d=carving(model,"Dhyangro"),stick=carving(model,"Curved cane");
  const rim=0x572514,gold=0xc6954c;
  d.add(new T.CylinderGeometry(.242,.242,.122,48),rim,0,0,0,Math.PI/2);
  for(const sign of [-1,1]){
    d.add(new T.CylinderGeometry(.224,.224,.012,48),0xd0aa74,0,0,sign*.063,Math.PI/2);
    d.add(new T.TorusGeometry(.232,.009,7,48),gold,0,0,sign*.062);
  }
  for(let i=0;i<26;i++){
    const a=i*Math.PI/13,b=a+.115;
    d.cord(0xd9b377,.0038,[.235*Math.cos(a),.235*Math.sin(a),-.066],[.247*Math.cos(b),.247*Math.sin(b),0],[.235*Math.cos(b+.115),.235*Math.sin(b+.115),.066]);
  }
  d.add(new T.CylinderGeometry(.023,.016,.36,12),rim,0,-.402,0);
  for(const y of [-.24,-.27,-.31,-.49,-.51])d.add(new T.CylinderGeometry(.032,.032,.014,12),gold,0,y,0);
  d.add(new T.ConeGeometry(.041,.14,3),0x744420,0,-.61,0,Math.PI);
  stick.cord(0x975628,.012,[-.093,-.066,0],[0,0,0],[.19,.14,.045],[.285,.224,.064],[.335,.255,0]);
  stick.oval(0x502610,.335,.255,0,.018,.018,.021);
  const drum=d.finish();
  // Mottled hide, worn centre and darker edges in the drum's local frame.
  drum.material.onBeforeCompile=s=>{
    s.vertexShader="varying vec3 drumP;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ndrumP=position;");
    s.fragmentShader="varying vec3 drumP;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float radial=length(drumP.xy);
      if(radial<.224&&abs(drumP.z)>.056){
        vec2 p=drumP.xy;
        float fibres=fract(sin(dot(floor(p*800.),vec2(12.87,44.2)))*43758.);
        float wear=exp(-120.*dot(p-vec2(-.053,.018),p-vec2(-.053,.018)));
        float mottling=sin(72.*p.x+3.*sin(35.*p.y))*cos(64.*p.y+sin(p.x*98.));
        diffuseColor.rgb*=.96+.16*fibres+.065*mottling-.32*wear-.34*smoothstep(.179,.225,radial);
      }`);
  };
  return [drum,stick.finish()];
}

function grip(b,side,model,prop,hold,shaft){
  const target=prop.localToWorld(hold),sign=side==="l"?1:-1;
  const upper=b["upperarm_"+side],elbow=b["lowerarm_"+side],hand=b["hand_"+side];
  const z=shaft.normalize().applyQuaternion(prop.getWorldQuaternion(new Q()));
  const x=target.clone().sub(upper.getWorldPosition(new V())).projectOnPlane(z).normalize().multiplyScalar(sign);
  const orientation=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z));
  const offset=palmInHand(side).multiplyScalar(model.scale.y).applyQuaternion(orientation);
  solve(upper,elbow,hand,target.sub(offset),new V(sign*.75,-1,-.32).applyQuaternion(model.getWorldQuaternion(new Q())));
  hand.quaternion.copy(elbow.getWorldQuaternion(new Q()).invert().multiply(orientation));
}

export function forestTeacher(root,model,b,frame,head,mixer,idle,walk){
  model.scale.setScalar(.765);
  b.head.scale.setScalar(1.075);
  mane(head);
  for(const name of ["Jacket","Jeans"])pelt(model.getObjectByName(name));
  for(const s of ["l","r"]){
    const f=carving(frame(b["foot_"+s]),"Reversed foot"),sign=s==="l"?1:-1;
    f.oval(0x7d452d,0,-.041,-.057,.061,.047,.117);
    f.oval(0x79412b,0,-.021,0,.053,.069,.061);
    for(let i=0;i<5;i++)f.oval(0x915239,sign*(.041-.021*i),-.06,-.169+.005*i,.014,.021,.034-.002*i);
    f.finish();
  }
  return drumPerformance(root,model,b,mixer,idle,walk);
}

// Both performers use the same hand grips and drum timing.
export function drumPerformance(root,model,b,mixer,idle,walk,human=false){
  const [drum,beater]=instruments(model);
  const mats=[];
  model.traverse(o=>{if(o.isMesh){
    // A visitor's fade must never change the village's shared textiles.
    if(human){
      const src=o.material;
      o.material=src.clone();
      o.material.onBeforeCompile=src.onBeforeCompile;
      o.material.customProgramCacheKey=src.customProgramCacheKey;
    }
    o.material.alphaHash=true;mats.push(o.material);
  }});
  const bones=[b.spine_02,b.head,b.neck_01,b.upperarm_l,b.lowerarm_l,b.hand_l,b.upperarm_r,b.lowerarm_r,b.hand_r];
  const saved=bones.map(o=>o.quaternion.clone());
  let gait=0;
  return (dt,t,speed)=>{
    const state=root.userData.drumPose;
    const leave=state?.leave??0;
    const since=state?.since??10,until=state?.until??10;
    const hit=Math.max(1-smooth(since,0,.185),1-smooth(until,0,.17));
    const raise=1-smooth(until,.17,.46)*(1-smooth(leave,0,.5));
    const breath=Math.sin(t*2.24),recoil=since<.4?Math.sin(since*16)*Math.exp(-since*8):0;
    for(const m of mats)m.opacity=root.userData.forestFade??1;
    bones.forEach((o,i)=>o.quaternion.copy(saved[i]));
    gait=T.MathUtils.damp(gait,leave>0?Math.min(1,speed*1.16):0,10,dt);
    idle.setEffectiveWeight(1-gait);walk.setEffectiveWeight(gait);
    walk.timeScale=T.MathUtils.clamp(speed/1.05,.75,2.4);
    mixer.update(dt);
    bones.forEach((o,i)=>saved[i].copy(o.quaternion));
    const orient=model.getWorldQuaternion(new Q());
    function tilt(bone,x,y,z){
      const local=bone.parent.getWorldQuaternion(new Q()).invert().multiply(orient);
      bone.quaternion.premultiply(local.clone().multiply(new Q().setFromEuler(new T.Euler(x,y,z))).multiply(local.invert()));
    }
    tilt(b.spine_02,.045+.067*hit+.11*leave,.085*(raise-hit),-.03*breath);
    tilt(b.head,.04+.125*hit-.055*recoil,.09*breath+(state?.look??0),.04*Math.sin(t*1.6));
    const bob=.013*breath+gait*.034*Math.sin(walk.time*10);
    drum.position.set(.245+.012*leave,1.507+bob-.215*leave,.322-.114*leave-.028*recoil);
    drum.rotation.set(-.14+.28*leave+.072*recoil,-.64+.36*leave,-.14+.16*leave+.033*breath);
    drum.updateWorldMatrix(true,false);
    const contact=new V(-.053,.018,.089).applyQuaternion(drum.quaternion).add(drum.position);
    const lift=1-hit;
    beater.rotation.set(.22*lift,-.55*lift-.18*raise,raise*.47*lift-.62*leave);
    const tip=new V(.335,.255,0).applyQuaternion(beater.quaternion);
    beater.position.copy(contact).sub(tip);
    beater.position.x-=lift*(.159+.109*raise);
    beater.position.y+=lift*(.134*raise-.092)-.035*leave;
    beater.position.z+=lift*(.07+.045*raise);
    grip(b,"l",model,drum,new V(0,-.379,0),new V(0,1,0));
    grip(b,"r",model,beater,new V(),new V(.19,.14,.045));
    model.updateMatrixWorld(true);
  };
}
