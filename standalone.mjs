import {offlinePackage} from "./offline-pack.mjs";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const file = "peak_survival_3d_mountain_climbing_survival_game.html";
// Hash manifest derived from the verified original baseline; a fresh clone
// can build the game without the developer's private recovery directory.
const legacy = JSON.parse(readFileSync("legacy-assets.json","utf8"));
assert.equal(Object.keys(legacy).length,31);
const binaries = Object.fromEntries(Object.entries(legacy).map(([name, record]) => {
 const data = readFileSync("public/"+name);
 assert.equal(data.length,record.bytes,name);
 assert.equal(createHash("sha256").update(data).digest("hex"),record.sha256,name);
 return [name,data];
}));
const text = (f) => readFileSync("dist/" + f, "utf8");
let html = text("index.html");
const maps = JSON.parse(readFileSync("polyhaven.json", "utf8"));
const embedded = {};
assert.equal(Object.keys(maps).length, 24);
for (const [name, record] of Object.entries(maps)) {
  const image = readFileSync("dist/polyhaven/" + name);
  assert.equal(createHash("md5").update(image).digest("hex"), record.md5, name);
  embedded[name] = "data:image/jpeg;base64," + image.toString("base64");
}
html = html.replace(
  "<head>",
  () =>
    '<head><script id="polyhaven-data" type="application/json">' +
    JSON.stringify(embedded) +
    "</script>",
);
assert.ok(html.includes('id="polyhaven-data"'));
console.log("Verified and embedded 24 Poly Haven texture maps");
const js = html.match(/<script[^>]+src="\/(.*?)"><\/script>/);
const css = html.match(/<link[^>]+href="\/(.*?)">/);
let source = text(js[1]);
function modelURI(raw) {
  const compressed = gzipSync(raw, {level:9});
  if (compressed.length < raw.length * (raw.length>1e6?.985:.95)) {
    assert.ok(gunzipSync(compressed).equals(raw));
    return "data:application/octet-stream;base64," + compressed.toString("base64");
  }
  return "data:model/gltf-binary;base64," + raw.toString("base64");
}
for(const name of ["farm-cow.glb","farm-goat.glb","farm-chickens.glb"]){
 const bytes=readFileSync("dist/"+name);
 assert.ok(bytes.equals(readFileSync("public/"+name)));
 assert.ok(source.includes("/"+name));
 source=source.replaceAll("/"+name,()=>modelURI(bytes));
}
// The Old Quarter now uses original procedural architecture; no external city GLB.
for(const [path,type] of [["/nims.glb",null],["/nims.jpg","image/jpeg"],["/nims-quote.mp3","audio/mpeg"]]){
  assert.ok(source.includes(path));
  const bytes=readFileSync("dist"+path);
  source=source.replaceAll(path,()=>type?"data:"+type+";base64,"+bytes.toString("base64"):modelURI(bytes));
}
const bear = readFileSync("dist/bear.glb");
assert.ok(bear.equals(readFileSync("public/bear.glb")));
assert.ok(source.includes("/bear.glb"));
source = source.replaceAll(
  "/bear.glb",
  () => modelURI(bear),
);
const wolf = readFileSync("dist/wolf-game-animated.glb");
assert.ok(wolf.equals(readFileSync("public/wolf-game-animated.glb")));
assert.ok(source.includes("/wolf-game-animated.glb"));
source = source.replaceAll("/wolf-game-animated.glb", () => modelURI(wolf));
const deer = readFileSync("dist/deer.glb");
assert.ok(deer.equals(readFileSync("public/deer.glb")));
assert.ok(source.includes("/deer.glb"));
source = source.replaceAll("/deer.glb", () => modelURI(deer));
const boar = readFileSync("dist/boar.glb");
assert.ok(boar.equals(readFileSync("public/boar.glb")));
assert.ok(source.includes("/boar.glb"));
source = source.replaceAll("/boar.glb", () => modelURI(boar));
const trees = readFileSync("dist/realistic-trees.glb");
assert.ok(trees.equals(readFileSync("public/realistic-trees.glb")));
assert.ok(source.includes("/realistic-trees.glb"));
source = source.replaceAll("/realistic-trees.glb",()=>modelURI(trees));
const stag = readFileSync("dist/spotted-stag.png");
assert.ok(stag.equals(readFileSync("public/spotted-stag.png")));
assert.ok(source.includes("/spotted-stag.png"));
source = source.replaceAll(
  "/spotted-stag.png",
  () => "data:image/png;base64," + stag.toString("base64"),
);
for (const [name, data] of Object.entries(binaries)) {
  assert.ok(
    readFileSync("public/" + name).equals(data),
    name + " differs from the original",
  );
  if (!name.endsWith("bin") && !source.includes("/" + name)) continue;
  assert.ok(source.includes("/" + name), name + " missing from bundle");
  const type = name.endsWith("bin") ? "application/octet-stream" : "image/jpeg";
  source = source.replaceAll(
    "/" + name,
    () => name.endsWith("bin") ? modelURI(data) : "data:" + type + ";base64," + data.toString("base64"),
  );
}
for(const name of ["HIKER-body.jpeg","HIKER-jacket.jpeg","HIKER-trousers.jpeg","HIKER-backpack.jpeg","HIKER-shoes.jpeg"]){
  const asset=readFileSync("dist/"+name);
  assert.ok(asset.equals(readFileSync("public/"+name)));
  if(!source.includes("/"+name))continue; // unused legacy textures stay in public/
  source=source.replaceAll("/"+name,()=>"data:image/jpeg;base64,"+asset.toString("base64"));
}
const mainCharacter=readFileSync("dist/main-character.bin");
assert.ok(mainCharacter.equals(readFileSync("public/main-character.bin")));
assert.ok(source.includes("/main-character.bin"));
source=source.replaceAll("/main-character.bin",()=>modelURI(mainCharacter));
for(const name of ["main-character-body.jpg","main-character-head.jpg","kirat-faces.jpg","himalaya.jpg"]){const asset=readFileSync("dist/"+name);assert.ok(asset.equals(readFileSync("public/"+name)));assert.ok(source.includes("/"+name));source=source.replaceAll("/"+name,()=>"data:image/jpeg;base64,"+asset.toString("base64"));}
for(const file of ["419771.ogg","419772.ogg","419773.ogg","bells.ogg"]){
  const path="/forest-audio/"+file,clip=readFileSync("dist"+path);
  assert.ok(source.includes(path)&&clip.equals(readFileSync("public"+path))&&clip.toString("ascii",0,4)==="OggS");
  source=source.replaceAll(path,()=>"data:audio/ogg;base64,"+clip.toString("base64"));
}
console.log("Verified and embedded four forest percussion recordings");
const feetMedia=JSON.parse(readFileSync("footsteps-media.json","utf8")),feet=readFileSync("dist/"+feetMedia.file);
assert.equal(createHash("sha256").update(feet).digest("hex"),feetMedia.sha256);assert.ok(source.includes("/footsteps.ogg"));
source=source.replaceAll("/footsteps.ogg",()=>"data:audio/ogg;base64,"+feet.toString("base64"));
console.log("Verified and embedded 69 real footstep recordings");
const natureMedia=JSON.parse(readFileSync("natural-ambience-media.json","utf8")),naturalAudio=readFileSync("dist/"+natureMedia.file);
assert.equal(createHash("sha256").update(naturalAudio).digest("hex"),natureMedia.sha256);assert.ok(source.includes("/natural-ambience.ogg"));
source=source.replaceAll("/natural-ambience.ogg",()=>"data:audio/ogg;base64,"+naturalAudio.toString("base64"));
console.log("Verified and embedded recorded natural ambience and repair tools");
const wildlifeAudio=JSON.parse(readFileSync("wildlife-audio.json","utf8"));
for(const {file,sha256} of wildlifeAudio){
 const asset=readFileSync("dist/wildlife-audio/"+file);
 assert.equal(createHash("sha256").update(asset).digest("hex"),sha256,file);
 const src="/wildlife-audio/"+file;
 assert.ok(source.includes(src),src+" missing from game bundle");
 source=source.replaceAll(src,()=>"data:audio/"+(file.endsWith(".flac")?"flac":"ogg")+";base64,"+asset.toString("base64"));
}
console.log("Verified and embedded "+wildlifeAudio.length+" original wildlife recordings");
// Self-contained opening music and Nepali dialogue, when present; hashes protect the exact exports.
if(existsSync("intro-media.json")){
 const intro=JSON.parse(readFileSync("intro-media.json","utf8"));
 const urls={};
 for(const {file,sha256} of intro){
  const asset=readFileSync("dist/"+file);
  assert.equal(createHash("sha256").update(asset).digest("hex"),sha256,file);
  const path="/"+file; assert.ok(source.includes(path),file+" missing from game bundle");
  urls[file]="data:audio/mpeg;base64,"+asset.toString("base64");
  const expression="__windwardOpeningAudioData["+JSON.stringify(file)+"]";
  source=source.replaceAll(JSON.stringify(path),()=>expression).replaceAll("'"+path+"'",()=>expression).replaceAll("`"+path+"`",()=>expression);
  assert.ok(!source.includes(path),file+" was not embedded as a literal URL");
 }
 source="const __windwardOpeningAudioData="+JSON.stringify(urls)+";\n"+source;
 console.log("Verified and embedded "+intro.length+" campaign audio files without duplicate payloads");
}

// The NPC dialogue sprite and caption/timing manifest also work offline.
if(existsSync("public/npc-voices.ogg")&&existsSync("public/npc-voices.json")){
 const npcURLs={};
 for(const [file,type] of [["npc-voices.ogg","audio/ogg"],["npc-voices.json","application/json"],["village-chatter.ogg","audio/ogg"],["village-chatter.json","application/json"]]){
  const asset=readFileSync("dist/"+file),original=readFileSync("public/"+file);
  assert.ok(asset.equals(original),file+" changed during build");
  const path="/"+file;assert.ok(source.includes(path),file+" missing from game bundle");
  npcURLs[file]="data:"+type+";base64,"+asset.toString("base64");
  const expression="__windwardNPCData["+JSON.stringify(file)+"]";
  source=source.replaceAll(JSON.stringify(path),()=>expression).replaceAll("'"+path+"'",()=>expression).replaceAll(String.fromCharCode(96)+path+String.fromCharCode(96),()=>expression);
  assert.ok(!source.includes(path),file+" was not embedded as a literal URL");
 }
 source="const __windwardNPCData="+JSON.stringify(npcURLs)+";\n"+source;
 console.log("Verified and embedded NPC Nepali dialogue sprite and captions");
}
html = html.replace(css[0], () => "<style>" + text(css[1]) + "</style>").replace(js[0], "");
assert.ok(!html.includes('src="/assets/'));
const result = offlinePackage(html, source);
const size = (result.length / 1048576).toFixed(2);
if(result.length >= 100 * 1048576) throw Error("Export reached "+size+" MiB. The previous playable file was kept. Use a multi-file distribution before committing.");
if(result.length > 95 * 1048576) console.warn("Standalone file above 95 MiB. Check remaining GitHub headroom.");
writeFileSync(file, result);
console.log("Built "+file+" ("+size+" MiB)");
