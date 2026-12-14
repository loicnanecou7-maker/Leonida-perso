import { readFileSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const input = 'public/assets/vehicles/spectral-gt-rs.glb';
const output = 'public/assets/vehicles/spectral-gt-rs-mobile.glb';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);
const root = document.getRoot();

// Preserve tire nodes for live wheel spin and animation-target nodes for door clips.
// Static mesh nodes become merge candidates; glTF Transform joins only compatible siblings.
const animatedNodes = new Set(root.listAnimations().flatMap((animation) =>
  animation.listChannels().map((channel) => channel.getTargetNode()),
));
let tireIndex = 0;
for (const node of root.listNodes()) {
  const name = node.getName();
  if (name.toLowerCase().includes('tire')) {
    node.setName(`LEONIDA_TIRE_${tireIndex++}_${name}`);
  } else if (node.getMesh() && !animatedNodes.has(node)) {
    node.setName('');
  }
}

console.info('[asset-opt] simplifying geometry and joining static meshes while preserving tire nodes');
await document.transform(
  dedup(),
  flatten(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.08, error: 0.02, lockBorder: true }),
  join({ keepNamed: true }),
  prune(),
);
await io.write(output, document);

const buffer = readFileSync(output);
if (buffer.subarray(0, 4).toString('ascii') !== 'glTF') throw new Error('Optimized output is not a GLB');
const jsonLength = buffer.readUInt32LE(12);
const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength));
const accessors = gltf.accessors ?? [];
const meshTriangles = (gltf.meshes ?? []).map((mesh) =>
  (mesh.primitives ?? []).reduce((sum, primitive) => {
    const accessor = accessors[primitive.indices ?? primitive.attributes?.POSITION];
    if (!accessor) return sum;
    const count = accessor.count;
    if (primitive.mode === 5 || primitive.mode === 6) return sum + Math.max(0, count - 2);
    return primitive.mode === undefined || primitive.mode === 4 ? sum + Math.floor(count / 3) : sum;
  }, 0),
);
const sceneTriangles = (gltf.nodes ?? []).reduce((sum, node) =>
  sum + (Number.isInteger(node.mesh) ? meshTriangles[node.mesh] ?? 0 : 0), 0);
const meshNodes = (gltf.nodes ?? []).filter((node) => Number.isInteger(node.mesh)).length;
const tireNodes = (gltf.nodes ?? []).filter((node) => node.name?.toLowerCase().includes('tire')).length;
const animationCount = (gltf.animations ?? []).length;
const bytes = statSync(output).size;

console.info('[asset-opt] result', { bytes, meshNodes, triangles: sceneTriangles, tireNodes, animations: animationCount });
if (tireNodes < 4) throw new Error(`Optimized GLB lost wheel nodes: ${tireNodes}`);
if (animationCount < 2) throw new Error(`Optimized GLB lost door/steering animations: ${animationCount}`);
if (sceneTriangles > 2500000) throw new Error(`Mobile GLB remains too dense: ${sceneTriangles} triangles`);
if (meshNodes > 180) throw new Error(`Mobile GLB still has too many mesh nodes: ${meshNodes}`);
