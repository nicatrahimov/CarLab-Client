export function validateGlb(data: ArrayBuffer): void {
  const header = new DataView(data);
  if (data.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2) {
    throw new Error("Choose a glTF 2.0 binary file (.glb).");
  }

  const jsonLength = header.getUint32(12, true);
  if (header.getUint32(8, true) !== data.byteLength || header.getUint32(16, true) !== 0x4e4f534a ||
      jsonLength === 0 || jsonLength > data.byteLength - 20) {
    throw new Error("This GLB appears incomplete or damaged.");
  }

  let document: unknown;
  try {
    document = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength)));
  } catch {
    throw new Error("This GLB contains an invalid scene description.");
  }
  if (typeof document !== "object" || document === null || Array.isArray(document)) {
    throw new Error("This GLB contains an invalid scene description.");
  }

  const { buffers, images } = document as { buffers?: unknown; images?: unknown };
  for (const entries of [buffers, images]) {
    if (entries === undefined) continue;
    if (!Array.isArray(entries) || entries.some(entry => !entry || typeof entry !== "object")) {
      throw new Error("This GLB contains invalid buffer or image definitions.");
    }
    if (entries.some(entry => entry.uri !== undefined && (typeof entry.uri !== "string" || !entry.uri.startsWith("data:")))) {
      throw new Error("Export a self-contained GLB with all textures and geometry embedded.");
    }
  }
}
