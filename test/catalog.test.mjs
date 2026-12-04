import assert from "node:assert/strict";
import test from "node:test";
import { loadVehicle, loadVehicles } from "../src/features/catalog/catalog.ts";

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

test("loads a registered vehicle and its garage profile from the API", async () => {
  const signal = new AbortController().signal;
  const vehicle = { id: "fixture-coupe", displayName: "Test coupe", garage: {
    modelUrl: "/api/assets/fixture-model/2", posterUrl: "/api/assets/fixture-model/2/poster", profile: { frontAxis: "+x", paintMaterial: "body" }
  } };
  const result = await loadVehicle(vehicle.id, signal, async (url, options) => {
    assert.equal(url, "/api/catalog/vehicles/fixture-coupe");
    assert.deepEqual(options, { signal });
    return Response.json(vehicle);
  });
  assert.deepEqual(result, vehicle);
});

test("reports when a registered vehicle is unavailable", async () => {
  await assert.rejects(loadVehicle("unknown", undefined, async () => new Response(null, { status: 404 })), /This vehicle is unavailable/);
});
