import fs from "node:fs";
import { spawnSync } from "node:child_process";
// Repack the supplied GLBs without their unused UV sets and empty skin.
// Vertices remain in authoring space. The animal rigs are built at runtime.
for (const [name, file, edge] of [
  ["cow", "cow", 640],
  ["goat", "boer_goat__3d_model_free", 640],
  ["chickens", "chickens", 384],
]) {
  const src = fs.readFileSync(file + ".glb"),
    end = 20 + src.readUInt32LE(12),
    j = JSON.parse(src.subarray(20, end)),
    bin = src.subarray(end + 8);
  const views = [],
    accessors = [],
    chunks = [];
  let offset = 0;
  function add(bytes, stride) {
    const pad = Buffer.alloc(-bytes.length & 3);
    const index =
      views.push({
        buffer: 0,
        byteOffset: offset,
        byteLength: bytes.length,
        byteStride: stride,
      }) - 1;
    chunks.push(bytes, pad);
    offset += bytes.length + pad.length;
    return index;
  }
  function bytes(i) {
    const v = j.bufferViews[i];
    return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  }
  function keep(i) {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView],
      src = bytes(a.bufferView),
      n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type],
      size = a.componentType === 5123 ? 2 : 4;
    const out = Buffer.alloc(a.count * n * (n === 3 ? 4 : 2));
    for (let r = 0; r < a.count; r++)
      for (let c = 0; c < n; c++) {
        const from =
            (a.byteOffset || 0) + r * (v.byteStride || n * size) + c * size,
          k = r * n + c;
        if (n === 1)
          out.writeUInt16LE(
            size === 2 ? src.readUInt16LE(from) : src.readUInt32LE(from),
            2 * k,
          );
        if (n === 2)
          out.writeUInt16LE(Math.round(65535 * src.readFloatLE(from)), 2 * k);
        if (n === 3)
          out.writeFloatLE(
            Math.round(src.readFloatLE(from) * 32768) / 32768,
            4 * k,
          );
      }
    return (
      accessors.push({
        count: a.count,
        type: a.type,
        componentType: n === 3 ? 5126 : 5123,
        normalized: n === 2,
        bufferView: add(out),
        ...(n === 3 ? { min: a.min, max: a.max } : {}),
      }) - 1
    );
  }
  const meshes = j.meshes.map(({ primitives }) => ({
    primitives: primitives.map(({ attributes: a, indices, material }) => ({
      indices: keep(indices),
      material,
      attributes: {
        POSITION: keep(a.POSITION),
        TEXCOORD_0: keep(a.TEXCOORD_0),
      },
    })),
  }));
  const images = j.materials.map((m, i) => {
    const image =
      j.images[
        j.textures[m.pbrMetallicRoughness.baseColorTexture.index].source
      ];
    const result = spawnSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        "pipe:0",
        "-vf",
        "scale='min(" + edge + ",iw)':-2:flags=lanczos",
        "-frames:v",
        "1",
        "-c:v",
        "mjpeg",
        "-q:v",
        "4",
        "-f",
        "image2pipe",
        "pipe:1",
      ],
      { input: bytes(image.bufferView), windowsHide: true },
    );
    if (result.status !== 0) throw Error(result.stderr.toString());
    return { bufferView: add(result.stdout), mimeType: "image/jpeg" };
  });
  const nodes = meshes.map((_, mesh) => ({ mesh }));
  const out = {
    asset: j.asset,
    buffers: [{ byteLength: offset }],
    bufferViews: views,
    accessors,
    images,
    textures: images.map((_, source) => ({ source })),
    materials: images.map((_, index) => ({
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: { index },
        metallicFactor: 0,
        roughnessFactor: 0.91,
      },
    })),
    meshes,
    nodes,
    scenes: [{ nodes: nodes.map((n) => n.mesh) }],
    scene: 0,
  };
  const a = Buffer.from(JSON.stringify(out)),
    json = Buffer.concat([a, Buffer.alloc(-a.length & 3, 32)]),
    head = Buffer.from(src.subarray(0, 20)),
    body = Buffer.alloc(8);
  head.writeUInt32LE(28 + json.length + offset, 8);
  head.writeUInt32LE(json.length, 12);
  body.writeUInt32LE(offset);
  body.writeUInt32LE(0x004e4942, 4);
  const output = Buffer.concat([head, json, body, ...chunks]);
  fs.writeFileSync("public/farm-" + name + ".glb", output);
  console.log(name, output.length);
}
