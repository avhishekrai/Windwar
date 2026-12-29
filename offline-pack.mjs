import assert from "node:assert/strict";
import { gzipSync, gunzipSync } from "node:zlib";

// Seven bits per UTF-8 byte. A script raw-text element cannot safely carry
// NUL, CR or '<'. Pair those symbols with the next seven bits in a two-byte
// codepoint. No HTML entities, string escapes or character-set overrides.
export function pack(bytes) {
  const out = Buffer.allocUnsafe(Math.ceil(bytes.length * 8 / 7) + 1);
  let n = 0, bits = 0, acc = 0, pending = 0;
  function put(symbol) {
    if (pending) {
      out[n++] = 192 | (pending >> 6) | (symbol >> 6);
      out[n++] = 128 | (symbol & 63);
      pending = 0;
    } else if (symbol === 0 || symbol === 13 || symbol === 60) {
      pending = symbol === 0 ? 256 : symbol === 13 ? 384 : 512;
    } else out[n++] = symbol;
  }
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 7) {
      bits -= 7;
      put((acc >>> bits) & 127);
    }
  }
  if (bits) put((acc << (7 - bits)) & 127);
  if (pending) put(0);
  return out.subarray(0, n);
}

// This exact decoder runs in both the build verifier and the offline browser.
export function unpack(text, size) {
  const bytes = new Uint8Array(size);
  let acc = 0, bits = 0, n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c > 127) {
      if (c < 256 || c >= 640) throw Error("Invalid packed character");
      acc = (acc << 7) | (c < 384 ? 0 : c < 512 ? 13 : 60);
      bits += 7;
    }
    acc = (acc << 7) | (c & 127);
    bits += 7;
    while (bits >= 8) {
      bits -= 8;
      if (n < size) bytes[n++] = acc >>> bits;
    }
  }
  if (n !== size) throw Error("Incomplete game download");
  return bytes;
}

async function launch() {
  const urls = [];
  for (const block of document.querySelectorAll("script[data-payload]")) {
    const bytes = unpack(block.textContent, Number(block.dataset.size));
    block.remove();
    const type = block.dataset.payload;
    if (type !== "module") {
      urls.push(URL.createObjectURL(new Blob([bytes], {type})));
      continue;
    }
    const resolve = text => text.replace(/__WW_ASSET_(\d+)__/g, (_, id) => urls[id]);
    const textures = document.getElementById("polyhaven-data");
    textures.textContent = resolve(textures.textContent);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const module = document.createElement("script");
    module.type = "module";
    module.textContent = resolve(await new Response(stream).text());
    document.head.append(module);
  }
}

export function offlinePackage(html, source) {
  const blocks = [], ids = new Map();
  function add(type, bytes) {
    const encoded = pack(bytes);
    assert.ok(bytes.equals(unpack(encoded.toString("utf8"), bytes.length)), type);
    blocks.push(Buffer.from('<script type="application/octet-stream" data-payload="' + type + '" data-size="' + bytes.length + '">'), encoded, Buffer.from("</script>\n"));
  }
  function resources(text) {
    assert.ok(!text.includes("__WW_ASSET_"));
    return text.replace(/data:([\w+./-]+);base64,([A-Za-z0-9+/=]+)/g, (uri,type,data) => {
      if (!ids.has(uri)) {
        ids.set(uri,ids.size);
        add(type, Buffer.from(data, "base64"));
      }
      return "__WW_ASSET_" + ids.get(uri) + "__";
    });
  }
  html = resources(html);
  const program = Buffer.from(resources(source));
  const zipped = gzipSync(program, {level:9});
  assert.ok(program.equals(gunzipSync(zipped)));
  add("module", zipped);
  const pos = html.lastIndexOf("</body>");
  assert.ok(pos > 0);
  const boot = '<script type="module">\n' + unpack.toString() + '\n(' + launch.toString() + ')().catch(error=>{document.getElementById("load").textContent="Cannot unpack game. Open the complete download in a recent browser. "+error.message;console.error(error)});</script>';
  console.log("Losslessly packed and verified", ids.size, "unique resources and game code");
  return Buffer.concat([Buffer.from(html.slice(0,pos)), ...blocks, Buffer.from(boot + html.slice(pos))]);
}