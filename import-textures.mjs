import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import fs from "node:fs";
const dest = "public/polyhaven/";
fs.mkdirSync(dest, { recursive: true });
async function get(url) {
  if (!/^https:\/\/(api\.polyhaven\.com|dl\.polyhaven\.org)\//.test(url))
    throw Error(url);
  return (
    await promisify(execFile)(
      "curl.exe",
      [
        "-fsSL",
        "--retry",
        "2",
        "--max-time",
        "55",
        "-A",
        "Windward local game texture import",
        url,
      ],
      { encoding: "buffer", maxBuffer: 8000000 },
    )
  ).stdout;
}
const files = fs.existsSync("polyhaven.json")
  ? JSON.parse(fs.readFileSync("polyhaven.json", "utf8"))
  : {};
for (const id of [
  "pine_bark",
  "stony_dirt_path",
  "grass_ground",
  "rock_01",
  "oak_wood_planks",
  "clay_plaster",
  "rustic_stone_wall",
  "roof_slates_02",
]) {
  if (
    ["Diffuse", "nor_gl", "arm"].every((map) => {
      const name = id + "_" + map + ".jpg";
      return (
        files[name] &&
        fs.existsSync(dest + name) &&
        createHash("md5")
          .update(fs.readFileSync(dest + name))
          .digest("hex") === files[name].md5
      );
    })
  )
    continue;
  const info = JSON.parse(await get("https://api.polyhaven.com/files/" + id));
  await Promise.all(
    ["Diffuse", "nor_gl", "arm"].map(async (map) => {
      const item = info[map]?.["1k"]?.jpg;
      if (!item) {
        console.log(id, map, Object.keys(info));
        return;
      }
      const name = id + "_" + map + ".jpg",
        path = dest + name;
      const data = fs.existsSync(path)
        ? fs.readFileSync(path)
        : await get(item.url);
      if (
        data.length !== item.size ||
        data[0] !== 255 ||
        data[1] !== 216 ||
        createHash("md5").update(data).digest("hex") !== item.md5
      )
        throw Error(name);
      files[name] = item;
      fs.writeFileSync(path, data);
      console.log(name, data.length);
    }),
  );
}
fs.writeFileSync("polyhaven.json", JSON.stringify(files, null, 2));
