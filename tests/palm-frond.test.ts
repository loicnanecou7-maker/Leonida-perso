import { describe, expect, it } from 'vitest';
import { makePalmFrondGeometry } from '../src/gfx/PalmFrond';

describe('makePalmFrondGeometry', () => {
  it('creates a finite, indexed feathered frond mesh', () => {
    const geometry = makePalmFrondGeometry(3.2, 0.62, 0.5);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    expect(position.count).toBeGreaterThan(100);
    expect(geometry.index).not.toBeNull();
    expect(geometry.index!.count % 3).toBe(0);
    expect(normal.count).toBe(position.count);
    for (let i = 0; i < position.count; i++) {
      expect(Number.isFinite(position.getX(i))).toBe(true);
      expect(Number.isFinite(position.getY(i))).toBe(true);
      expect(Number.isFinite(position.getZ(i))).toBe(true);
      expect(Number.isFinite(normal.getX(i))).toBe(true);
      expect(Number.isFinite(normal.getY(i))).toBe(true);
      expect(Number.isFinite(normal.getZ(i))).toBe(true);
      const normalLength = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      expect(normalLength).toBeGreaterThan(0.9);
      expect(normalLength).toBeLessThan(1.1);
    }
    expect(geometry.boundingSphere?.radius).toBeGreaterThan(0);
    geometry.dispose();
  });
});
