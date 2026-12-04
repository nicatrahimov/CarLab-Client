import assert from "node:assert/strict";
import test from "node:test";
import { applyGarageBuildAction, defaultAppearance, garageHistoryLimit, hasCustomAppearance, updateGarageBuild } from "../src/features/demo/garageBuild.ts";

const target = { vehicleId: "m3-e92", vehicleVersion: 1, modelUrl: "/api/assets/e92-base/1" };

test("undo and redo persist only the fields changed by the edit", () => {
  const painted = applyGarageBuildAction(undefined, target, { type: "change", change: { paintId: "red" } });
  const finished = applyGarageBuildAction(painted.history, target, { type: "change", change: { wheelFinishId: "gunmetal" } });
  const undone = applyGarageBuildAction(finished.history, target, { type: "undo" });
  const redone = applyGarageBuildAction(undone.history, target, { type: "redo" });

  assert.deepEqual(undone.history.current, painted.history.current);
  assert.deepEqual(undone.change, { wheelFinishId: "original" });
  assert.deepEqual(redone.history, finished.history);
  assert.deepEqual(redone.change, { wheelFinishId: "gunmetal" });
});

test("only a new edit clears the redo branch", () => {
  const painted = applyGarageBuildAction(undefined, target, { type: "change", change: { paintId: "red" } });
  const undone = applyGarageBuildAction(painted.history, target, { type: "undo" });
  assert.equal(applyGarageBuildAction(undone.history, target, { type: "change", change: { paintId: "white" } }), undefined);
  assert.equal(applyGarageBuildAction(undone.history, target, { type: "redo" }).history.current.appearance.paintId, "red");

  const branched = applyGarageBuildAction(undone.history, target, { type: "change", change: { paintId: "black" } });
  assert.equal(applyGarageBuildAction(branched.history, target, { type: "redo" }), undefined);
  assert.deepEqual(branched.history.current.appearance, { ...defaultAppearance, paintId: "black" });
});

test("reset saves all appearance defaults for the selected asset and is one reversible edit", () => {
  const saved = updateGarageBuild(undefined, target, {
    paintId: "red", wheelFinishId: "gunmetal", exhaustFinishId: "brushed-titanium", angelEyesOn: true
  });
  const restored = { current: saved, past: [], future: [] };
  assert.equal(hasCustomAppearance(saved.appearance), true);
  assert.equal(applyGarageBuildAction(restored, target, { type: "undo" }), undefined);

  const reset = applyGarageBuildAction(restored, target, { type: "reset" });
  assert.deepEqual(reset.change, defaultAppearance);
  assert.deepEqual(reset.history.current, { ...saved, appearance: defaultAppearance });
  assert.equal(hasCustomAppearance(reset.history.current.appearance), false);
  assert.equal(applyGarageBuildAction(reset.history, target, { type: "reset" }), undefined);
  assert.deepEqual(applyGarageBuildAction(reset.history, target, { type: "undo" }).history.current, saved);
});

test("history is bounded and starts over for a different asset revision", () => {
  let history;
  for (let edit = 0; edit < garageHistoryLimit + 4; edit++) {
    history = applyGarageBuildAction(history, target, { type: "change", change: { angelEyesOn: edit % 2 === 0 } }).history;
  }
  for (let edit = 0; edit < garageHistoryLimit; edit++) {
    history = applyGarageBuildAction(history, target, { type: "undo" }).history;
  }
  assert.equal(applyGarageBuildAction(history, target, { type: "undo" }), undefined);
  assert.equal(history.future.length, garageHistoryLimit);

  const revised = { ...target, modelUrl: "/api/assets/e92-base/2" };
  assert.equal(applyGarageBuildAction(history, revised, { type: "redo" }), undefined);
  const painted = applyGarageBuildAction(history, revised, { type: "change", change: { paintId: "black" } });
  assert.deepEqual(painted.history.past, [defaultAppearance]);
  assert.equal(painted.history.current.target.modelUrl, revised.modelUrl);
});
