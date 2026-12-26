// Standalone exports may gzip large, compressible binary assets; the raw
// model is reconstructed byte-for-byte before GLTFLoader sees it.
export async function modelBuffer(response) {
  const buffer = await response.arrayBuffer();
  const magic = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (magic[0] !== 0x1f || magic[1] !== 0x8b) return buffer;
  if (typeof DecompressionStream !== "function") throw Error("This browser cannot decompress the embedded models. Open the game in a recent Chrome, Edge or Firefox.");
  return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
