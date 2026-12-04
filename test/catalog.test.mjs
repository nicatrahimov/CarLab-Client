import assert from "node:assert/strict";
import test from "node:test";
import { loadLocalDemoVehicle, loadVehicles } from "../src/features/catalog/catalog.ts";

test("reads the vehicle library from the local API", async () => {
  const example = [{ id: "catalog-example", version: 1, displayName: "Example", makeId: "fixture", seriesId: "fixture", generationCode: "g1", hasBaseAsset: false }];
  const result = await loadVehicles(undefined, async url => {
    assert.equal(url, "/api/catalog/vehicles");
    return Response.json(example);
  });
  assert.deepEqual(result, example);
});

test("reports unavailable catalog responses", async () => {
  await assert.rejects(loadVehicles(undefined, async () => new Response(null, { status: 503 })), /503/);
});

test("loads the demo card from model headers without downloading the GLB", async () => {
  const signal = new AbortController().signal;
  const result = await loadLocalDemoVehicle(signal, async (url, options) => {
    assert.equal(url, "/__carlab_demo/model");
    assert.deepEqual(options, { method: "HEAD", signal });
    return new Response(null, { headers: {
      "X-CarLab-File-Name": "2008%20BMW%20M3%20E92.glb",
      "X-CarLab-Has-Poster": "1"
    } });
  });
  assert.deepEqual(result, { displayName: "2008 BMW M3 E92", hasPoster: true });
});

test("omits the demo card when the model is unavailable", async () => {
  assert.equal(await loadLocalDemoVehicle(undefined, async () => new Response(null, { status: 404 })), null);
});
