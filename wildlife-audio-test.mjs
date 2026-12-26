import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {soundChoice,spatialCall} from "./src/wildlifeAudio.js";
const manifest=JSON.parse(readFileSync("wildlife-audio.json","utf8"));
assert.equal(manifest.length,7);
for(const {file,sha256,source,license} of manifest){
 const data=readFileSync("public/wildlife-audio/"+file);
 assert.equal(createHash("sha256").update(data).digest("hex"),sha256);
 assert.ok(source.startsWith("https://commons.wikimedia.org/wiki/File:")&&license);
}
assert.equal(soundChoice(5,"call",false),"wolf");
assert.equal(soundChoice(5,"bite",false),"wolfThreat");
assert.equal(soundChoice(0,"court",false),"deer");
assert.equal(soundChoice(1,"graze",false),null);
assert.equal(soundChoice(4,"forage",false),"boar");
assert.equal(soundChoice(3,"flee",false),"thump");
assert.equal(spatialCall(40,40,0,0,0,34).level,0);
assert(spatialCall(12,0,0,0,0,34).pan>.8);
assert(spatialCall(-12,0,0,0,0,34).pan<-.8);
assert(spatialCall(4,0,0,0,0,34).level>spatialCall(28,0,0,0,0,34).level);
console.log("Verified seven licensed wildlife recordings, situational call choice and distance/directional attenuation.");
