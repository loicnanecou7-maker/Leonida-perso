import { readFileSync, statSync, writeFileSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const input = 'public/assets/vehicles/spectral-gt-rs.glb';
const prepared = 'public/assets/vehicles/spectral-gt-rs-prepared.glb';
const output = 'public/assets/vehicles/spectral-gt-rs-mobile.glb';

function prepareNamedNodesForMobileJoin(sourcePath, preparedPath) {
  const source = readFileSync(sourcePath);
  if (source.subarray(0, 4).toString('ascii') !== 'glTF') throw new Error('Source is not a GLB');
  const chunks = [];
  let offset = 12;
  let jsonChunkIndex = -1;
  let tireIndex = 0;
  let animationTargetCount = 0;
  while (offset + 8 <= source.length) {
    const length = source.readUInt32LE(offset);
    const type = source.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + length;
    if (end > source.length) throw new Error('Corrupt GLB chunk length');
    const data = source.subarray(start, end);
    if (type === 0x4e4f534a) {
      const gltf = JSON.parse(data.toString('utf8').trim());
      const animatedNodes = new Set();
      for (const animation of gltf.animations ?? []) {
        for (const channel of animation.channels ?? []) {
          if (Number.isInteger(channel.target?.node)) animatedNodes.add(channel.target.node);
        }
      }
      animationTargetCount = animatedNodes.size;
      for (let i = 0; i < (gltf.nodes ?? []).length; i++) {
        const node = gltf.nodes[i];
        const name = node.name ?? `node_${i}`;
        if (name.toLowerCase().includes('tire') && Number.isInteger(node.mesh)) {
          // The original wheel meshes are omitted from the mobile LOD. Instanced,
          // steerable LEONIDA wheel/rim/disc/caliper geometry replaces them.
          delete node.mesh;
          node.name = `LEONIDA_PROCEDURAL_WHEEL_ANCHOR_${tireIndex++}`;
        } else if (animatedNodes.has(i)) {
          node.name = name;
        } else if (Number.isInteger(node.mesh)) {
          node.name = '';
        }
      }
      let json = Buffer.from(JSON.stringify(gltf), 'utf8');
      const padding = (4 - (json.length % 4)) % 4;
      if (padding) json = Buffer.concat([json, Buffer.alloc(padding, 0x20)]);
      chunks.push({ type, data: json });
      jsonChunkIndex = chunks.length - 1;
    } else {
      chunks.push({ type, data });
    }
    offset = end;
  }
  if (jsonChunkIndex < 0) throw new Error('GLB JSON chunk missing');
  const chunkBuffers = chunks.map(({ type, data }) => {
    const header = Buffer.alloc(8);
    header.writeUInt32LE(data.length, 0);
    header.writeUInt32LE(type, 4);
    return Buffer.concat([header, data]);
  });
  const totalLength = 12 + chunkBuffers.reduce((sum, chunk) => sum + chunk.length, 0);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);
  writeFileSync(preparedPath, Buffer.concat([header, ...chunkBuffers]));
  console.info(`[asset-opt] removed ${tireIndex} tire meshes and preserved ${animationTargetCount} animation targets before joining`);
}

prepareNamedNodesForMobileJoin(input, prepared);

const args = [
  '--yes',
  '@gltf-transform/cli@4.5.0',
  'optimize',
  prepared,
  output,
  '--flatten', 'true',
  '--join', 'true',
  '--join-named', 'true',
  '--instance', 'false',
  '--palette', 'false',
  '--simplify-ratio', '0.08',
  '--simplify-error', '0.02',
  '--simplify-lock-border', 'true',
  '--texture-compress', 'webp',
  '--texture-size', '1024',
  '--compress', 'false',
];
console.info('[asset-opt] simplifying geometry and joining static body meshes');
const result = spawnSync('npx', args, { stdio: 'inherit' });
try { unlinkSync(prepared); } catch {}
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`glTF Transform exited with status ${result.status}`);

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
const tireMeshNodes = (gltf.nodes ?? []).filter((node) => node.name?.toLowerCase().includes('tire') && Number.isInteger(node.mesh)).length;
const animationCount = (gltf.animations ?? []).length;
const bytes = statSync(output).size;

console.info('[asset-opt] result', { bytes, meshNodes, triangles: sceneTriangles, remainingTireMeshes: tireMeshNodes, animations: animationCount });
if (tireMeshNodes !== 0) throw new Error(`Optimized GLB still contains ${tireMeshNodes} tire meshes`);
if (animationCount < 2) throw new Error(`Optimized GLB lost door/steering animations: ${animationCount}`);
if (sceneTriangles > 2500000) throw new Error(`Mobile GLB remains too dense: ${sceneTriangles} triangles`);
if (meshNodes > 80) throw new Error(`Mobile GLB still has too many mesh nodes: ${meshNodes}`);
