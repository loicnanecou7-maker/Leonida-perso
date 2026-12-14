import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createSportsCarVisual } from '../src/gfx/SportsCarAsset';

describe('CC0 sports car asset adapter', () => {
  it('converts the source +X-forward model to the game +Z-forward vehicle dimensions', () => {
    const source = new Group();
    source.add(new Mesh(new BoxGeometry(4.4, 1.2, 1.95), new MeshBasicMaterial()));
    const frontTire = new Group();
    frontTire.name = 'Front_Tire_L';
    const rearTire = new Group();
    rearTire.name = 'Rear_Tire_R';
    source.add(frontTire, rearTire);

    const visual = createSportsCarVisual(source, { length: 4.4, width: 1.95, height: 1.2 });
    const bounds = new Box3().setFromObject(visual.root);
    const size = bounds.getSize(new Vector3());

    expect(size.x).toBeCloseTo(1.95, 4);
    expect(size.y).toBeCloseTo(1.2, 4);
    expect(size.z).toBeCloseTo(4.4, 4);
    expect(bounds.min.y).toBeCloseTo(0, 4);
    expect(visual.wheelNodes).toHaveLength(2);
    expect(source.rotation.y).toBe(0);
  });

  it('rejects empty or degenerate model bounds instead of producing invalid scales', () => {
    expect(() => createSportsCarVisual(new Group(), { length: 4.4, width: 1.95, height: 1.2 })).toThrow(/invalid or empty bounds/);
  });
});
