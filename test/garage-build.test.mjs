import assert from "node:assert/strict";
import test from "node:test";
import { defaultAppearance, garageBuildKey, parseGarageBuild, readBuildAppearance, updateGarageBuild } from "../src/features/demo/garageBuild.ts";

const e46 = { vehicleId: "m3-e46", vehicleVersion: 2, modelUrl: "/api/assets/e46-base/1" };
const e92 = { vehicleId: "m3-e92", vehicleVersion: 1, modelUrl: "/api/assets/e92-base/1" };

test("build appearance uses stable identifiers, preserves earlier edits, and round-trips as JSON", () => {
  const painted = updateGarageBuild(undefined, e46, { paintId: "red" });
  const finished = updateGarageBuild(painted, e46, { wheelFinishId: "gunmetal", exhaustFinishId: "brushed-titanium" });
  const restored = parseGarageBuild(JSON.parse(JSON.stringify(finished)));

  assert.equal(restored.schemaVersion, 1);
  assert.deepEqual(restored.target, e46);
  assert.deepEqual(readBuildAppearance(restored, e46), {
    paintId: "red", wheelFinishId: "gunmetal", exhaustFinishId: "brushed-titanium", angelEyesOn: false
  });
  assert.equal(painted.appearance.wheelFinishId, "original");
});

test("a different vehicle, profile revision, or base asset starts with default appearance", () => {
  const stored = updateGarageBuild(undefined, e46, { paintId: "black", angelEyesOn: true });
  const differentTargets = [e92, { ...e46, vehicleVersion: 3 }, { ...e46, modelUrl: "/api/assets/e46-base/2" }];

  for (const target of differentTargets) {
    assert.deepEqual(readBuildAppearance(stored, target), defaultAppearance);
    assert.deepEqual(updateGarageBuild(stored, target, { wheelFinishId: "satin-black" }).appearance, {
      ...defaultAppearance, wheelFinishId: "satin-black"
    });
  }
  assert.deepEqual(readBuildAppearance({ ...stored, schemaVersion: 2 }, e46), defaultAppearance);
});

test("saved garage builds reject damaged records and keep revision keys separate", () => {
  const saved = updateGarageBuild(undefined, e46, { paintId: "red" });
  const versions = [e46, e92, { ...e46, vehicleVersion: 3 }, { ...e46, modelUrl: "/api/assets/e46-base/2" }];
  assert.equal(new Set(versions.map(garageBuildKey)).size, versions.length);
  assert.deepEqual(parseGarageBuild(saved), saved);

  for (const corrupt of [null, { ...saved, target: null }, { ...saved, schemaVersion: 2 },
    { ...saved, target: { ...e46, vehicleVersion: 0 } }, { ...saved, appearance: { ...saved.appearance, angelEyesOn: "true" } }]) {
    assert.equal(parseGarageBuild(corrupt), undefined);
  }
});
