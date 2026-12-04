import assert from "node:assert/strict";
import test from "node:test";
import { MeshPhysicalMaterial, MeshStandardMaterial, Texture } from "three";
import { applyFinish, cameraDirection, findFinishMaterials, readFrontAxis } from "../src/features/demo/garageControls.ts";

test("front, side and rear align to the configured vehicle orientation", () => {
  const front = cameraDirection(readFrontAxis("+x"), "front");
  const side = cameraDirection(readFrontAxis("+x"), "side");
  const rear = cameraDirection(readFrontAxis("+x"), "rear");
  assert.ok(front.x > .95 && front.z === 0);
  assert.ok(side.z > .95 && side.x === 0);
  assert.ok(rear.x < -.95 && rear.z === 0);
  assert.equal(readFrontAxis("constructor"), undefined);
});

test("paint only changes the configured material and restores its original surface and texture", () => {
  const texture = new Texture();
  const body = new MeshPhysicalMaterial({
    name: "skin_0", color: "#dad7cc", map: texture, metalness: .05, roughness: .2,
    clearcoat: .07, clearcoatRoughness: .25, specularIntensity: .0625
  });
  const wheel = new MeshStandardMaterial({ name: "wheel", color: "#444444" });
  const matches = findFinishMaterials([body, wheel], "skin_0");
  assert.deepEqual(findFinishMaterials([body, wheel]), []);
  applyFinish(matches, { color: "#3563a2", metalness: .4, roughness: .33, clearcoat: .96, clearcoatRoughness: .14, specularIntensity: .92 });
  assert.equal(body.color.getHexString(), "3563a2");
  assert.equal(wheel.color.getHexString(), "444444");
  assert.deepEqual([body.metalness, body.roughness, body.clearcoat, body.clearcoatRoughness, body.specularIntensity], [.4, .33, .96, .14, .92]);
  assert.equal(body.map, texture);
  applyFinish(matches, null);
  assert.equal(body.color.getHexString(), "dad7cc");
  assert.deepEqual([body.metalness, body.roughness, body.clearcoat, body.clearcoatRoughness, body.specularIntensity], [.05, .2, .07, .25, .0625]);
  assert.equal(body.map, texture);
});

test("wheel finishes restore stock independently of body paint and preserve tires and brake rotors", () => {
  const finish = { color: "#de9654", metalness: .62, roughness: .36, clearcoat: .27, clearcoatRoughness: .27, specularIntensity: .88 };
  const texture = new Texture();
  const wheel = new MeshPhysicalMaterial({ name: "wheel", map: texture, roughness: .5, metalness: 0, specularIntensity: 0 });
  const body = new MeshPhysicalMaterial({ name: "skin_0", color: "#a11933" });
  const tire = new MeshStandardMaterial({ name: "tire", color: "#232323" });
  const rotor = new MeshStandardMaterial({ name: "rotor1", color: "#787878" });
  const matches = findFinishMaterials([wheel, body, tire, rotor], "wheel");

  applyFinish(matches, finish);
  assert.equal(wheel.color.getHexString(), "de9654");
  assert.equal(wheel.metalness, .62);
  assert.equal(wheel.map, texture);
  assert.equal(body.color.getHexString(), "a11933");
  assert.equal(tire.color.getHexString(), "232323");
  assert.equal(rotor.color.getHexString(), "787878");

  applyFinish(matches, null);
  assert.equal(wheel.color.getHexString(), "ffffff");
  assert.deepEqual([wheel.roughness, wheel.metalness, wheel.clearcoat, wheel.specularIntensity], [.5, 0, 0, 0]);
  assert.equal(wheel.map, texture);
  assert.equal(body.color.getHexString(), "a11933");
});
