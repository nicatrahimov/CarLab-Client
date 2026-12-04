import assert from "node:assert/strict";
import test from "node:test";
import { validateGlb } from "../src/features/demo/glbFile.ts";

function glb(document) {
  const json = JSON.stringify(document);
  const padded = json.padEnd(Math.ceil(json.length / 4) * 4, " ");
  const data = new ArrayBuffer(20 + padded.length);
  const header = new DataView(data);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, data.byteLength, true);
  header.setUint32(12, padded.length, true);
  header.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(data, 20).set(new TextEncoder().encode(padded));
  return data;
}

test("accepts GLBs with embedded buffers and images", () => {
  assert.doesNotThrow(() => validateGlb(glb({
    asset: { version: "2.0" }, buffers: [{ byteLength: 24 }], images: [{ bufferView: 0 }, { uri: "data:image/png;base64,a" }]
  })));
});

test("rejects relative and remote resources before the loader can request them", () => {
  assert.throws(() => validateGlb(glb({ images: [{ uri: "https://example.com/paint.png" }] })), /self-contained/);
  assert.throws(() => validateGlb(glb({ buffers: [{ uri: "body.bin" }] })), /self-contained/);
});

test("rejects invalid and truncated GLBs", () => {
  assert.throws(() => validateGlb(new ArrayBuffer(8)), /glTF 2\.0/);
  const data = glb({ asset: { version: "2.0" } });
  assert.throws(() => validateGlb(data.slice(0, -2)), /incomplete or damaged/);
});
