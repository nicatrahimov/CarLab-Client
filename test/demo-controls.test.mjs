import assert from "node:assert/strict";
import test from "node:test";
import { MeshStandardMaterial, Texture } from "three";
import { applyPaint, cameraDirection, findPaintMaterials, readFrontAxis } from "../src/features/demo/garageControls.ts";

test("front, side and rear align to the configured vehicle orientation", () => {
  const front = cameraDirection(readFrontAxis("+x"), "front");
  const side = cameraDirection(readFrontAxis("+x"), "side");
  const rear = cameraDirection(readFrontAxis("+x"), "rear");
  assert.ok(front.x > .95 && front.z === 0);
  assert.ok(side.z > .95 && side.x === 0);
  assert.ok(rear.x < -.95 && rear.z === 0);
  assert.equal(readFrontAxis("constructor"), undefined);
});

test("paint only changes the configured material and restores its original color and texture", () => {
  const texture = new Texture();
  const body = new MeshStandardMaterial({ name: "skin_0", color: "#dad7cc", map: texture });
  const wheel = new MeshStandardMaterial({ name: "wheel", color: "#444444" });
  const matches = findPaintMaterials([body, wheel], "skin_0");
  assert.deepEqual(findPaintMaterials([body, wheel]), []);
  applyPaint(matches, "#3563a2");
  assert.equal(body.color.getHexString(), "3563a2");
  assert.equal(wheel.color.getHexString(), "444444");
  assert.equal(body.map, texture);
  applyPaint(matches, null);
  assert.equal(body.color.getHexString(), "dad7cc");
  assert.equal(body.map, texture);
});
