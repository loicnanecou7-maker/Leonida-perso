import { Box3, Group, Vector3 } from 'three';
import type { VehicleDims } from '../data/vehicles';

export interface SportsCarVisual {
  root: Group;
  model: Group;
}

/**
 * Converts the CC0 Spectral GT body (+X forward, Y up, Z across) into LEONIDA's
 * +Z-forward frame. The GLB wheel meshes are omitted from its mobile LOD;
 * four steerable, instanced wheel assemblies are rendered by VehicleRenderer.
 */
export function createSportsCarVisual(
  source: Group,
  dimensions: Pick<VehicleDims, 'length' | 'width' | 'height' | 'clearance'>,
): SportsCarVisual {
  const model = source.clone(true);
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const bodyHeight = dimensions.height - dimensions.clearance;
  if (size.x < 0.001 || size.y < 0.001 || size.z < 0.001 || bodyHeight <= 0) {
    throw new Error('Sports car GLB has invalid or empty body bounds');
  }

  const scaleX = dimensions.length / size.x;
  const scaleY = bodyHeight / size.y;
  const scaleZ = dimensions.width / size.z;
  model.scale.set(scaleX, scaleY, scaleZ);
  // Place the bottom of the detailed body at the archetype's suspension clearance.
  model.position.set(
    -center.x * scaleX,
    dimensions.clearance - bounds.min.y * scaleY,
    -center.z * scaleZ,
  );

  const orientation = new Group();
  orientation.name = 'spectral-gt-axis-conversion';
  orientation.rotation.y = -Math.PI / 2;
  orientation.add(model);

  const root = new Group();
  root.name = 'vehicle:spectral-gt-rs';
  root.add(orientation);

  model.traverse((object) => {
    const mesh = object as typeof object & { isMesh?: boolean; castShadow?: boolean; receiveShadow?: boolean };
    if (mesh.isMesh) {
      // The detailed player body must not add dozens of mobile shadow casters.
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });

  return { root, model };
}
