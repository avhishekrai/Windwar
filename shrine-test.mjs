import assert from "node:assert/strict";
import * as T from "three";
import { shrine, shrineSite, worshippers, prayerGesture } from "./src/shrine.js";
import { joinedHands } from "./src/prayerPose.js";
import { height } from "./src/land.js";
import { clearing, landmarks } from "./src/valleyMap.js";
import { palmInHand } from "./src/rowingGrip.js";
const world={
  scene:new T.Scene(),heightAt:height,landmarks:[],
  blocked(x,y,z,r,h){return this.landmarks.some(([a,b,c,rad,size])=>y+h>b&&y<b+size&&Math.hypot(x-a,z-c)<r+rad);}
};
const site=shrine(world);
assert.equal(site.root.parent,world.scene);
assert(site.root.getObjectByName("Open Than, Lung stone, water and offerings"));
assert(site.root.getObjectByName("Ban Jhakri memorial alcove"));
assert(site.idol.geometry.attributes.position.count>5000);
assert(site.idol.geometry.attributes.position.array.every(Number.isFinite));
assert(world.blocked(shrineSite.lung[0],30.7,shrineSite.lung[1],.2,1.3));
for(const p of worshippers){
  const root=new T.Group();root.position.set(p.home[0],height(...p.home),p.home[1]);
  const a={name:p.name,root};
  assert(clearing(...p.home)&&clearing(...p.spot));
  let phases=new Set(), prayer=0, visits=0, prev="idle";
  for(let i=0;i<4200;i++){
    const state=site.duty(a,1/60,8,.1);
    phases.add(a.prayer.phase);
    if(state==="prayer"){
      prayer++; assert(Math.hypot(root.position.x-p.spot[0],root.position.z-p.spot[1])<.06);
      if(prev!=="prayer")visits++;
    }
    prev=state;
  }
  assert(visits>=2&&prayer>900&&phases.has("approach")&&phases.has("depart"));
  for(let i=0;i<1200;i++)assert.equal(site.duty(a,1/60,22,1),"idle");
  assert(Math.hypot(root.position.x-p.home[0],root.position.z-p.home[1])<.06);
}
assert(landmarks.some(p=>p[0]==="Kirati Than and Ban Jhakri Memorial"));
assert.equal(prayerGesture(0).hands,0);
assert.equal(prayerGesture(3.5).hands,1);
assert.equal(prayerGesture(3.5).bow,1);
assert.equal(prayerGesture(10).hands,0);
assert.equal(prayerGesture(10).bow,0);
const m=new T.Group(), bones={};
for(const [side,s] of [["l",1],["r",-1]]){
  let parent=m;
  for(const [name,x,y] of [["upperarm",s*.20,1.32],["lowerarm",s*.285,0],["hand",s*.26,0]]){
    const b=new T.Bone();b.position.set(x,y,0);parent.add(b);parent=b;bones[name+"_"+side]=b;
  }
}
joinedHands(bones,m,3.5,1);
const palm=side=>bones["hand_"+side].localToWorld(palmInHand(side));
assert(palm("l").distanceTo(palm("r"))<.02,"prayer hands should contact");
site.update(.1,new T.Vector3(0,30,-34),8,0);
assert(site.root.visible);
site.update(.1,new T.Vector3(300,30,200),8,0);
assert(!site.root.visible);
console.log("Kirati open Than, separate carved Ban Jhakri memorial, colliders, worship routes, rain/night schedule, bows and joined palms passed.");
