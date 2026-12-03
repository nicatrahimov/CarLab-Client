import assert from "node:assert/strict";
import test from "node:test";
import { loadVehicles } from "../src/features/catalog/catalog.ts";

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
