import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Fictional local shrine. Kirat traditions are diverse. Rai traditions describe
// formless deities; an open Than, natural rock/tree or spring and upright Lung
// are a more appropriate basis than an idol-centric sanctuary. The adjacent
// Ban Jhakri sculpture is a village memorial to shared Himalayan folklore.
// https://nfdin.gov.np/pages/rai/
// https://nepjol.info/index.php/litstud/article/download/39537/30244
// https://www.nepjol.info/index.php/nc/article/view/78281
export const shrineSite = { x: -1.3, z: -38, lung: [0.65, -38.3] };
export const worshippers = [
  { name: "Dipa", home: [-0.75, -32.35], spot: [-0.05, -36.45], delay: 0, portrait: 17 },
  { name: "Kaji", home: [2.5, -32.35], spot: [1.45, -36.45], delay: 11, portrait: 19 },
];
const clamp = T.MathUtils.clamp;
const ramp = (a, b, t) => T.MathUtils.smoothstep(t, a, b);

// One deliberate, gentle sequence, not an asserted sacred Kirat ritual.
// Hands rise together, bow, hold in silence, return to the chest, then relax.
export function prayerGesture(t) {
  return {
    hands: ramp(0.1, 1.4, t) * (1 - ramp(7.2, 9.1, t)),
    bow: ramp(1.5, 3.25, t) * (1 - ramp(4.5, 6.4, t)),
  };
}

export function shrine(world) {
  const root = new T.Group();
  root.name = "Kirati Than | Ban Jhakri Memorial";
  const { x, z, lung } = shrineSite;
  root.position.set(x, world.heightAt(x, z), z);
  world.scene.add(root);
  const stone = [0x79766d, 0x938474, 0x625f56, 0x8f8a78, 0x777969];
  const slate = [0x41474b, 0x5c6264, 0x343c41, 0x4d5354];
  const dark = 0x513c2e, timber = 0x835e40, cream = 0xa89e83;
  const box = new T.BoxGeometry(), sphere = new T.SphereGeometry(0.5, 12, 9),
    rock = new T.DodecahedronGeometry(0.5, 1),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 20),
    bowl = new T.CylinderGeometry(0.5, 0.34, 1, 20),
    cone = new T.CylinderGeometry(0.05, 0.5, 1, 10);
  let parts = [];
  const material = new T.MeshStandardMaterial({vertexColors:true, roughness:0.92});
  function p(c, xx, yy, zz, w, h, d, rx=0, ry=0, rz=0, shape=box) {
    let g=shape.clone();
    if(g.index) g=g.toNonIndexed();
    g.scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(xx,yy,zz);
    const color=new T.Color(c), rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
    g.setAttribute("color",new T.BufferAttribute(rgb,3)); parts.push(g);
  }
  function merge(name) {
    const g=mergeGeometries(parts); parts.forEach(a=>a.dispose()); parts=[];
    const obj=new T.Mesh(g,material); obj.name=name; obj.castShadow=obj.receiveShadow=true;
    root.add(obj); return obj;
  }
  const materialFlame=new T.MeshStandardMaterial({ color:0xffc267, emissive:0xff8d29, emissiveIntensity:2.85, roughness:0.9 });
  const flames=[];
  function lamp(xx, zz, y) {
    p(0x4b3729,xx,y+0.025,zz,0.17,0.05,0.17,0,0,0,bowl);
    p(0xae783e,xx,y+0.054,zz,0.13,0.02,0.13,0,0,0,cylinder);
    p(0x34322a,xx,y+0.064,zz,0.029,0.015,0.07);
    const flame=new T.Mesh(new T.SphereGeometry(0.5,8,5),materialFlame);
    flame.position.set(xx,y+0.095,zz); flame.scale.set(0.042,0.115,0.035);
    root.add(flame); flames.push(flame);
  }
  // Flat stone-bordered clearing, approach left open; no stairs obstruct the path.
  for(let i=0;i<12;i++) for(let j=0;j<8;j++) {
    const xx=-4.38+i*0.72, zz=-3.05+j*0.72;
    p(stone[(i*7+j*3)%5],xx,0.018,zz,0.695,0.07,0.69,0,0.045*Math.sin(i*9+j*4),0);
  }
  for(let i=0;i<11;i++) {
    const xx=-4.4+i*0.8;
    p(stone[(i*3)%5],xx,0.24,-3.48,0.78,0.49,0.32,0,0.03*Math.sin(i),0);
    p(stone[(i+2)%5],xx,0.49,-3.48,0.82,0.13,0.38);
  }
  for(const side of [-1,1]) for(let i=0;i<6;i++){
    p(stone[(i+1)%5],side*4.65,0.24,-3.05+i*.77,.37,.49,.75);
    p(stone[(i+3)%5],side*4.65,0.49,-3.05+i*.77,.42,.12,.78);
  }
  // Sacred upright stone on a small low cluster (open sky, not an idol pedestal).
  const sx=lung[0]-x, sz=lung[1]-z;
  for(let i=0;i<10;i++){
    const theta=i*2*Math.PI/10;
    p(stone[i%5],sx+0.78*Math.sin(theta),.145,sz+0.61*Math.cos(theta),.46,.32,.42,0,theta,0.045*Math.sin(i),rock);
  }
  p(0x655e55,sx,.1,sz,1.65,.18,1.37,0,0.04,0,rock);
  p(0x6f7470,sx,.73,sz,.51,1.32,.39,0.06,-0.08,0.035,rock);
  p(0x607248,sx-.16,.25,sz+.16,.27,.13,.24,0,0.1,0,rock);
  for(const d of [-.47,.48]) {
    p(0xa87746,sx+d,.19,sz+.77,.27,.09,.26,0,0,0,bowl);
    p(0xe5cfa1,sx+d,.246,sz+.77,.20,.035,.2,0,0,0,cylinder);
    for(let i=0;i<5;i++){
      const a=i*2.4;
      p(i%2?0xf6c44f:0xc96c39,sx+d+Math.sin(a)*.066,.275,sz+.77+Math.cos(a)*.063,.08,.055,.079,0,0,0,sphere);
    }
  }
  // Small stone spring-water bowl, offerings and flowers placed respectfully.
  // Leave a full walking lane between the basin and the eastern wall.
  const wx=3.08, wz=-1.48;
  p(stone[2],wx,.19,wz,0.99,.38,0.84,0,0.08,0,rock);
  p(0x758c91,wx,.405,wz,.66,.035,.53,0,0,0,cylinder);
  p(0x647571,wx,.38,wz,0.8,.075,.68,0,0,0,bowl);
  lamp(sx-.76,sz+.66,.16); lamp(sx+.78,sz+.66,.16);
  merge("Open Than, Lung stone, water and offerings");

  // Separate woodland spirit commemorative alcove: regional carved timber,
  // low slate gable, local masonry, open front. Not universal religious iconography.
  const hx=-2.02, hz=-0.83;
  p(stone[1],hx,.17,hz,3.65,.37,3.06);
  p(stone[0],hx,.39,hz,1.68,.22,1.23);
  for(const side of [-1,1]){
    for(const j of [-1,1]){
      const xx=hx+1.47*side, zz=hz+1.24*j;
      p(stone[2],xx,.51,zz,.44,.29,.46);
      p(dark,xx,1.61,zz,.24,2.15,.24);
      p(timber,xx,2.54,zz,.32,.16,.33);
      if(j===1) {
        p(timber,xx-.26*side,2.37,zz,.145,.73,.17,0,0,side*.79);
        for(let k=0;k<4;k++) p(0x966749,xx,1.04+k*.27,zz+.126,.12,.12,.025,0,0,Math.PI/4);
      }
      world.landmarks.push([x+xx,root.position.y,z+zz,.13,2.7]);
    }
    p(dark,hx+side*1.51,2.73,hz,.20,.20,2.8);
    for(let i=0;i<7;i++){
      const dx=(i+.5)*.255;
      p(slate[i%4],hx+side*dx,3.46-i*.118,hz,.36,.11,3.58,0,0,-side*.39);
    }
  }
  for(let row=0;row<7;row++) for(let i=0;i<7;i++){
    p(stone[(i*3+row)%5],hx+(i-3)*.425+((row%2)*.08-.04),.49+row*.31,hz-1.13,.415,.3,.25,0,.012*Math.sin(i*row),0);
  }
  p(timber,hx,2.69,hz+1.31,3.15,.23,.25);
  p(dark,hx,3.57,hz,.17,.18,3.65);
  p(0xb18a52,hx,2.67,hz+1.45,1.5,.17,.04);
  for(let i=-4;i<=4;i++)p(cream,hx+i*.15,2.67,hz+1.48,.082,.082,.018,0,0,.785);
  world.landmarks.push([x+hx,root.position.y,z+hz-.85,1.0,2.5]);
  merge("Ban Jhakri memorial alcove");

  // Dark aged hand-carved figure: human-like forest teacher, short stature,
  // long beard, peaked shaggy hair, a dhyangro drum and curved beater.
  const cx=hx, cz=hz+0.18, base=.51,
    bronze=0x895b42, reddish=0x9b634d, hair=[0x6c5839,0x98774a,0xb09259,0x5d4b35],
    beard=[0xc1b6a0,0xa69e8b,0xd1c6ac,0x928b7e];
  function fig(c,xx,yy,zz,w,h,d,rx=0,ry=0,rz=0,shape=sphere) {
    p(c,cx+xx,base+yy,cz+zz,w,h,d,rx,ry,rz,shape);
  }
  // Feet, curved legs and carved woven garment.
  for(const side of [-1,1]){
    fig(bronze,side*.124,.088,.047,.19,.15,.30,.02,side*.13,0);
    for(let i=0;i<4;i++)fig(0x745240,side*(.07+i*.036),.075,.174,.04,.056,.09,0,0,0);
    fig(hair[0],side*.115,.31,-.04,.19,.48,.21,side*.1,0,side*.11);
    for(let j=0;j<6;j++)fig(hair[(j+side+5)%4],side*(.112+.057*Math.sin(j*2)),.17+j*.06,-.007,.057,.17,.074,.11,0,.14*Math.sin(j),rock);
  }
  fig(0x83725b,0,.53,-.02,.48,.4,.39,0,0,0,bowl);
  for(let j=0;j<10;j++)fig(j%2?0x95826a:0x786a55,(j-4.5)*.045,.51,.183,.025,.35,.025,.08,0,.04*Math.sin(j));
  fig(0x75543e,0,.72,-.035,.47,.095,.38,0,0,0,cylinder);
  fig(hair[0],0,.94,-.03,.53,.60,.37,.1,0,0);
  for(let j=0;j<11;j++){
    const a=j*2*Math.PI/11;
    fig(hair[j%4],Math.sin(a)*.205,.98+Math.sin(j*4)*.04,Math.cos(a)*.13-.025,.105,.49,.12,-.04,0,Math.sin(a)*.18,rock);
  }
  // Peaked gold-brown hair and distinct ears, eyes, prominent nose and beard.
  fig(reddish,0,1.27,.055,.36,.40,.32,-.1,0,0);
  fig(hair[0],0,1.39,-.027,.46,.43,.39,0,0,0);
  fig(reddish,0,1.275,.134,.31,.30,.22,0,0,0);
  for(const side of [-1,1]){
    fig(bronze,side*.195,1.285,.062,.12,.165,.09,.14,0,-side*.35);
    fig(0x8b5140,side*.192,1.284,.109,.058,.102,.034,0,0,-side*.31);
    fig(0x553c32,side*.072,1.315,.231,.085,.039,.032,0,0,0);
    fig(0xc3ba9e,side*.072,1.316,.246,.032,.021,.012,0,0,0);
    fig(0x342e27,side*.072,1.316,.254,.012,.017,.007,0,0,0);
    fig(hair[0],side*.071,1.354,.231,.106,.038,.038,0,0,-side*.16);
    fig(beard[2],side*.056,1.203,.247,.11,.035,.042,0,0,-side*.25);
    for(let j=0;j<5;j++)fig(hair[j%4],side*(.135+.026*Math.sin(j)),1.4-j*.055,.03,.09,.23,.10,.04,0,side*.15,rock);
  }
  fig(bronze,0,1.266,.254,.084,.115,.12,.22,0,0);
  fig(0x62443a,0,1.189,.243,.087,.026,.023,0,0,0);
  for(let j=0;j<12;j++){
    const xx=(j-5.5)*.019;
    fig(beard[j%4],xx,1.042+0.065*Math.abs(xx)*7,.206+.03*Math.cos(j),.07,.37-.07*Math.abs(xx)*7,.105,-.12,0,-xx*.6,rock);
  }
  for(let j=0;j<8;j++)fig(hair[j%4],(j-3.5)*.04,1.485+Math.sin(j*.8)*.082,.018,.08,.32,.12,0,0,-.27+j*.035,cone);
  // Arms held at chest, drum handle and curved beater.
  fig(hair[1],-.28,.98,.075,.18,.40,.20,0,0,-.35);
  fig(hair[0],-.195,.85,.215,.39,.15,.16,0,0,.22);
  fig(reddish,-.04,.898,.25,.135,.12,.13);
  fig(hair[0],.275,1.01,.09,.18,.38,.20,0,0,.24);
  fig(hair[1],.29,.884,.235,.18,.25,.17,-.4,0,.15);
  fig(reddish,.37,.925,.26,.13,.13,.135);
  fig(0x8a6742,.386,.96,.27,.058,.64,.058,0,0,-.13,cylinder);
  fig(0x513d31,.44,1.37,.27,.53,.16,.53,Math.PI/2,.06,0,cylinder);
  fig(0xa58a65,.44,1.37,.363,.48,.027,.48,Math.PI/2,.06,0,cylinder);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    fig(0xb19a75,.44+.25*Math.sin(a),1.37+.25*Math.cos(a),.29,.021,.12,.025,Math.PI/2,0,a);
  }
  for(let i=0;i<7;i++)fig(0x967345,-.05+i*.032,.916+i*.042,.28,.045,.085,.041,0,0,-.58,cylinder);
  fig(0x9b7547,.161,1.198,.28,.072,.08,.067);
  const idol=merge("Ban Jhakri carved memorial with dhyangro");
  world.landmarks.push([x+hx,root.position.y+.48,z+hz+.18,.45,1.9]);
  world.landmarks.push([lung[0],root.position.y,lung[1],.87,1.5]);
  world.landmarks.push([x+wx,root.position.y,z+wz,.46,.5]);
  // The stone caps support a landing from above. Keep the side approach
  // solid and extend support to the capsule edge so a foot cannot sink
  // between the decorative stones. The front of the court stays open.
  world.shrineFloor=(px,pz,h,feet)=>{
    const u=px-x,v=pz-z,base=root.position.y;
    if(Math.abs(u)>5.32||v< -4.15||v>2.45)return h;
    const side=Math.abs(Math.abs(u)-4.65)<=.63&&v>=-3.68&&v<=1.43;
    const back=Math.abs(v+3.48)<=.65&&u>=-5.05&&u<=4.25;
    if((side||back)&&feet>=base+.31)return base+.555;
    if(u> -4.73&&u<3.92&&v> -3.4&&v<2.34){
      if(Math.abs(u-hx)<1.83&&Math.abs(v-hz)<1.53)return base+.355;
      return base+.053;
    }
    return h;
  };
  // Thin walls are collidable; the court is open at its north/approach side.
  for(let i=0;i<6;i++)for(const side of [-1,1])
    world.landmarks.push([x+side*4.65,root.position.y,z-3.05+i*.77,.33,.58]);
  for(let i=0;i<11;i++)world.landmarks.push([x-4.4+i*.8,root.position.y,z-3.48,.35,.58]);
  let time=0;
  function update(dt, player, hour, weather) {
    time+=dt;
    root.visible=Math.hypot(player.x-x,player.z-z)<125;
    root.position.y=world.heightAt(x,z);
    materialFlame.emissiveIntensity=2.85+.32*Math.sin(11*time);
    for(const [i,f] of flames.entries()){
      f.visible=root.visible&&weather<.76;
      const pulse=1+.12*Math.sin(12*time+i*3.1)+.09*Math.sin(19*time+i*5);
      f.scale.set(.042/pulse,.115*pulse,.036);
      f.rotation.z=.1*Math.sin(time*4+i);
    }
  }
  function duty(a, dt, hour, weather) {
    const spec=worshippers.find(p=>p.name===a.name);
    if(!spec)return;
    const v=a.root.position;
    const state=a.prayer??={phase:"approach", elapsed:0, wait:spec.delay};
    const awake=hour>=6&&hour<17.65&&weather<.82;
    function walk(target){
      const dx=target[0]-v.x,dz=target[1]-v.z,dist=Math.hypot(dx,dz);
      if(dist<.055)return true;
      const step=Math.min(dist,.85*dt), nx=v.x+dx/dist*step,nz=v.z+dz/dist*step;
      const angle=Math.atan2(dx,dz)-a.root.rotation.y;
      a.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-7*dt));
      const h=world.heightAt(nx,nz);
      if(!world.blocked?.(nx,h+.12,nz,.21,1.35))v.set(nx,h,nz);
      return false;
    }
    if(!awake){state.phase="depart";state.elapsed=0;walk(spec.home);return "idle";}
    if(state.wait>0){state.wait=Math.max(0,state.wait-dt);return "idle";}
    if(state.phase==="approach"){
      if(walk(spec.spot)){state.phase="worship";state.elapsed=0;}
      return "idle";
    }
    if(state.phase==="worship"){
      const angle=Math.atan2(lung[0]-v.x,lung[1]-v.z)-a.root.rotation.y;
      a.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-7*dt));
      state.elapsed+=dt;
      if(state.elapsed>10.5){state.phase="depart";return "idle";}
      return "prayer";
    }
    if(walk(spec.home)){
      state.phase="approach";state.elapsed=0;state.wait=spec.delay*.38+4;
    }
    return "idle";
  }
  return {root,idol,duty,update};
}
