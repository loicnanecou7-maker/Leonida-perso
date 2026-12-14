import { describe, expect, it } from 'vitest';
import { CAR_PART_INSTANCES, carLayout, carPartGeometries } from '../src/gfx/CarBuilder';
import { VEHICLE_IDS } from '../src/data/vehicles';
import { createCarMaterials, materialForPart } from '../src/gfx/CarBuilder';

describe('vehicle wheel detail', () => {
  it('uses the metallic alloy material for the spoke mesh', () => {
    const materials = createCarMaterials();
    expect(materialForPart('spokes', materials)).toBe(materials.rim);
  });
  it('adds four independently animated alloy rims and hub caps to every archetype', () => {
    expect(CAR_PART_INSTANCES.rim).toBe(4);
    expect(CAR_PART_INSTANCES.hub).toBe(4);
    expect(CAR_PART_INSTANCES.spokes).toBe(4);
    expect(CAR_PART_INSTANCES.brakeDisc).toBe(4);
    expect(CAR_PART_INSTANCES.brakeCaliper).toBe(4);
    expect(CAR_PART_INSTANCES.windowPillar).toBe(6);
    expect(CAR_PART_INSTANCES.sideMirror).toBe(2);
    expect(CAR_PART_INSTANCES.doorHandle).toBe(4);
    expect(CAR_PART_INSTANCES.grille).toBe(1);
    expect(CAR_PART_INSTANCES.exhaust).toBe(2);
    for (const id of VEHICLE_IDS) {
      const layout = carLayout(id);
      expect(layout.parts.filter((part) => part.kind === 'wheel')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'rim')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'hub')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'spokes')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'brakeDisc')).toHaveLength(4);
      const calipers = layout.parts.filter((part) => part.kind === 'brakeCaliper');
      expect(calipers).toHaveLength(4);
      expect(calipers.every((part) => part.wheel >= 0 && !part.spin)).toBe(true);
      const pillars = layout.parts.filter((part) => part.kind === 'windowPillar');
      expect(pillars).toHaveLength(6);
      expect(pillars.every((part) => part.role === 'dark' && part.wheel === -1)).toBe(true);
      expect(layout.parts.filter((part) => part.kind === 'sideMirror')).toHaveLength(2);
      expect(layout.parts.filter((part) => part.kind === 'doorHandle')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'grille')).toHaveLength(1);
      expect(layout.parts.filter((part) => part.kind === 'exhaust')).toHaveLength(2);
      expect(layout.parts.filter((part) => part.kind === 'brakeDisc').every((part) => part.spin)).toBe(true);
      for (const kind of ['rim', 'hub', 'spokes', 'brakeDisc', 'brakeCaliper', 'windowPillar', 'sideMirror', 'doorHandle', 'grille', 'exhaust'] as const) {
        const geometry = carPartGeometries(id)[kind];
        expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
        expect(geometry.index?.count).toBeGreaterThan(0);
      }
    }
  });
});
