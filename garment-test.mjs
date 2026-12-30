import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {garment} from './src/garment.js';
import {wind,windDirection} from './src/weatherUniforms.js';

wind.value=2;
windDirection.value.set(1,0);
function simulate(fps,wet=0,style='outfit'){
  const root=new T.Group(),g=new T.BufferGeometry();
  const p=new T.Float32BufferAttribute([0,1.7,0, .8,1.49,0, 0,.04,0, 0,1.05,0],3);
  g.setAttribute('position',p);
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,0,0,0,0,1],2));
  const tick=garment(new T.Mesh(g),root,style);
  for(let i=0;i<fps;i++)tick(1/fps,{wet});
  assert.deepEqual([...p.array.slice(0,9)],[...new Float32Array([0,1.7,0,.8,1.49,0,0,.04,0])]);
  const x=p.getX(3);
  tick(0);assert.equal(p.getX(3),x);
  for(let i=0;i<fps*2;i++)tick(1/fps,{covered:true});
  assert.ok(Math.abs(p.getX(3))<1e-5);
  for(let i=0;i<fps;i++){root.position.x+=4/fps;tick(1/fps,{covered:true})}
  assert.ok(p.getX(3)<0);
  root.position.x+=200;tick(.05,{covered:true});assert.equal(p.getX(3),0);
  return x;
}
const dry=simulate(60);
assert.ok(dry>.009 && dry<.04);
assert.ok(simulate(60,1)<dry*.55);
assert.ok(simulate(60,0,'Gunyu')>dry*2);
assert.ok(Math.abs(simulate(30)-simulate(120))<.001);
const b=readFileSync('public/nims.glb');
const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const mesh=scene.getObjectByProperty('isSkinnedMesh',true);
const p=mesh.geometry.attributes.position,rest=p.array.slice();
const tick=garment(mesh,new T.Group(),'parka');
for(let i=0;i<60;i++)tick(1/60);
let changed=0;
for(let i=0;i<p.count;i++){
  const dx=Math.abs(rest[i*3]-p.getX(i));
  assert.ok(dx<4);
  if(rest[i*3+1]>155)assert.equal(dx,0);
  if(dx>.01)changed++;
}
assert.ok(changed>1000);
console.log('Garment tests passed', {dry,changed});