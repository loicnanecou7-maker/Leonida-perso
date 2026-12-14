import { readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const input = 'public/assets/vehicles/spectral-gt-rs.glb';
const output = 'public/assets/vehicles/spectral-gt-rs-mobile.glb';

const args = [
  '--yes',
  '@gltf-transform/cli@4.5.0',
  'optimize',
  input,
  output,
  '--flatten', 'true',
  '--join', 'true',
  // Static named meshes may join; glTF Transform skips animation-target nodes.
  '--join-named', 'true',
  '--instance', 'false',
  '--palette', 'false',
  '--simplify-ratio', '0.08',
  '--simplify-error', '0.02',
  '--simplify-lock-border', 'true',
  '--texture-compress', 'webp',
  '--texture-size', '1024',
  '--compress', 'false',
  '--target', 'performance',
];

console.info('[asset-opt] creating mobile GLB with preserved animation targets');
const result = spawnSync('npx', args, { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`glTF Transform exited with status ${result.status}`);

const buffer = readFileSync(output);
if (buffer.subarray(0, 4).toString('ascii') !== 'glTF') throw new Error('Optimized output is not a GLB');
const jsonLength = buffer.readUInt32LE(12);
const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength));
const accessorCounts = gltf.accessors ?? [];
const meshTriangles = (gltf.meshes ?? []).map((mesh) =>
  (mesh.primitives ?? []).reduce((sum, primitive) => {
    const accessor = accessorCounts[primitive.indices ?? primitive.attributes?.POSITION];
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

console.info('[asset-opt] result', {
  bytes,
  meshNodes,
  triangles: sceneTriangles,
  tireNodes,
  animations: animationCount,
});

if (tireNodes < 4) throw new Error(`Optimized GLB lost wheel nodes: ${tireNodes}`);
if (animationCount < 2) throw new Error(`Optimized GLB lost door/steering animations: ${animationCount}`);
if (sceneTriangles > 2_500_000) throw new Error(`Mobile GLB remains too dense: ${sceneTriangles} triangles`);
if (meshNodes > 180) throw new Error(`Mobile GLB still has too many mesh nodes: ${meshNodes}`);
