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
    for (const id of VEHICLE_IDS) {
      const layout = carLayout(id);
      expect(layout.parts.filter((part) => part.kind === 'wheel')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'rim')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'hub')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'spokes')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'brakeDisc')).toHaveLength(4);
      expect(layout.parts.filter((part) => part.kind === 'brakeCaliper')).toHaveLength(4);
      for (const kind of ['rim', 'hub', 'spokes', 'brakeDisc', 'brakeCaliper'] as const) {
        const geometry = carPartGeometries(id)[kind];
        expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
        expect(geometry.index?.count).toBeGreaterThan(0);
      }
    }
  });
});
