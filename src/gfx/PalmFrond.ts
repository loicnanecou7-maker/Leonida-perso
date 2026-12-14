import { BufferGeometry, Float32BufferAttribute } from 'three';

/**
 * One feathered tropical palm frond. The rachis follows +X; paired tapered
 * leaflets fan out on both sides. Geometry is shared by every palm instance.
 */
export function makePalmFrondGeometry(length: number, droop: number, spread: number): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const addTriangle = (a: [number, number, number], b: [number, number, number], c: [number, number, number]): void => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...c, ...b, ...a);
    // Duplicate vertices as well as indices: sharing vertices would cancel normals.
    indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
  };

  const yAt = (t: number): number => -droop * t * t * 0.34;
  // Narrow, slightly arched central rib.
  const ribSegments = 8;
  for (let i = 0; i < ribSegments; i++) {
    const t0 = i / ribSegments;
    const t1 = (i + 1) / ribSegments;
    const x0 = length * t0;
    const x1 = length * t1;
    const w0 = 0.035 * (1 - t0 * 0.72);
    const w1 = 0.035 * (1 - t1 * 0.72);
    addTriangle([x0, yAt(t0), -w0], [x1, yAt(t1), -w1], [x1, yAt(t1), w1]);
    addTriangle([x0, yAt(t0), -w0], [x1, yAt(t1), w1], [x0, yAt(t0), w0]);
  }

  // Long leaflets near the base, shorter and more upright near the tip.
  const pairs = 13;
  for (let i = 1; i <= pairs; i++) {
    const t = i / (pairs + 1);
    const x = length * t;
    const baseY = yAt(t);
    const taper = Math.sin(Math.PI * t) ** 0.62;
    const reach = spread * taper * (0.72 + 0.28 * (1 - t));
    const forward = length * (0.045 + 0.035 * (1 - t));
    const down = droop * (0.08 + 0.16 * t);
    for (const side of [-1, 1]) {
      const root: [number, number, number] = [x, baseY, 0];
      const outer: [number, number, number] = [x + forward * 0.45, baseY - down * 0.55, side * reach];
      const tip: [number, number, number] = [Math.min(length, x + forward), baseY - down, side * reach * 0.46];
      addTriangle(root, outer, tip);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
