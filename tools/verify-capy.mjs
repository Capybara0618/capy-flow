// Run from the repository root with Three.js installed.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { Box3, REVISION, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const bytes = await readFile("model/Capy-Flow.glb");
const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const { scene } = await new GLTFLoader().parseAsync(data, "");
const meshes = [];
scene.traverse(object => {
  assert(!object.isCamera && !object.isLight, "Studio leaked into GLB");
  if (!object.isMesh) return;
  const { position, normal } = object.geometry.attributes;
  assert(position.count && position.count === normal.count);
  assert(position.array.every(Number.isFinite));
  meshes.push(object);
});
const named = prefix => meshes.filter(mesh => mesh.name.startsWith(prefix));
const [skin] = named("Capy");
assert.equal(named("Capy").length, 1);
const { color, position } = skin.geometry.attributes;
assert(skin.material.vertexColors && color.count === position.count);
let dark = 0, light = 0;
for (let i = 0; i < color.count; i++) {
  if (color.getX(i) < 0.25) dark++;
  if (color.getX(i) > 0.55) light++;
}
assert(dark > 200 && light > dark, "Missing coat markings");
for (const [name, count] of Object.entries({
  Closed_eye: 2, Nostril_lining: 2, Muzzle_stitch: 1, Headphone: 16,
  Padded_arch: 1, Single_lead: 1, Jack: 3, Reel: 10, Shell: 1
})) assert.equal(named(name).length, count, name);
const box = new Box3().setFromObject(scene, true);
const { x, y, z } = box.getSize(new Vector3());
assert(y > 5 && y < 5.3 && x < 4.3 && z < 3.4);
console.log({ three: REVISION, meshes: meshes.length, colorVertices: color.count, dark, light, x, y, z });
