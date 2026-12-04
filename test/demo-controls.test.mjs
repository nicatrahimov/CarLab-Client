import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Texture } from "three";
import { applyFinish, cameraDirection, captureFinishMaterials, findFinishMaterials, isolateMeshMaterials, readAngelEyes,
  readCabinCamera, readFrontAxis, setAngelEyes } from "../src/features/demo/garageControls.ts";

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

test("cabin camera requires six finite values and a separate look target", () => {
  const camera = readCabinCamera("-0.135,0.78,-0.29,0.89,0.49,-0.10");
  assert.deepEqual(camera.eye.toArray(), [-.135, .78, -.29]);
  assert.deepEqual(camera.lookAt.toArray(), [.89, .49, -.1]);
  for (const invalid of ["", "0,1,0,0,1,0", "0,1,,1,1,0", "0,NaN,0,1,1,0", "0,1,0,1,1,0,1"]) {
    assert.equal(readCabinCamera(invalid), undefined);
  }
});

test("angel eyes validate the asset face range and switch only the paired lamp nodes", () => {
  assert.deepEqual(readAngelEyes("lit.smd|lit_1.smd|72|288"), { unlit: "lit.smd", lit: "lit_1.smd", start: 72, count: 288 });
  for (const invalid of ["lit.smd|lit.smd|0|3", "a|b|2|3", "a|b|0|7", "a|b|0|0", "a|b|0|"]) {
    assert.equal(readAngelEyes(invalid), undefined);
  }
  const unlit = new Object3D();
  const lit = new Object3D();
  const rearLamp = new Object3D();
  setAngelEyes({ unlit, lit }, false);
  assert.deepEqual([unlit.visible, lit.visible, rearLamp.visible], [true, false, true]);
  setAngelEyes({ unlit, lit }, true);
  assert.deepEqual([unlit.visible, lit.visible, rearLamp.visible], [false, true, true]);
});

test("exhaust tip finishes preserve a texture shared with another exhaust mesh", () => {
  const texture = new Texture();
  const shared = new MeshStandardMaterial({ color: "#94969b", map: texture });
  const geometry = new BoxGeometry();
  const tips = new Mesh(geometry, shared);
  const muffler = new Mesh(geometry, shared);
  const tipMaterials = captureFinishMaterials(isolateMeshMaterials(tips));
  applyFinish(tipMaterials, { color: "#3e3f43", metalness: .24, roughness: .42, clearcoat: .16, clearcoatRoughness: .3, specularIntensity: .82 });
  assert.equal(tips.material.color.getHexString(), "3e3f43");
  assert.equal(tips.material.map, texture);
  assert.equal(muffler.material.color.getHexString(), "94969b");
  applyFinish(tipMaterials, null);
  assert.equal(tips.material.color.getHexString(), "94969b");
});
