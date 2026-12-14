import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createSportsCarVisual } from '../src/gfx/SportsCarAsset';

describe('CC0 sports car asset adapter', () => {
  it('converts the source +X-forward body to the game +Z-forward frame and suspension clearance', () => {
    const source = new Group();
    source.add(new Mesh(new BoxGeometry(4.4, 1.2, 1.95), new MeshBasicMaterial()));

    const visual = createSportsCarVisual(source, {
      length: 4.4,
      width: 1.95,
      height: 1.45,
      clearance: 0.32,
    });
    const bounds = new Box3().setFromObject(visual.root);
    const size = bounds.getSize(new Vector3());

    expect(size.x).toBeCloseTo(1.95, 4);
    expect(size.y).toBeCloseTo(1.13, 4);
    expect(size.z).toBeCloseTo(4.4, 4);
    expect(bounds.min.y).toBeCloseTo(0.32, 4);
    expect(bounds.max.y).toBeCloseTo(1.45, 4);
    expect(source.rotation.y).toBe(0);
  });

  it('rejects empty or degenerate model bounds instead of producing invalid scales', () => {
    expect(() => createSportsCarVisual(new Group(), {
      length: 4.4,
      width: 1.95,
      height: 1.45,
      clearance: 0.32,
    })).toThrow(/invalid or empty body bounds/);
  });
});
