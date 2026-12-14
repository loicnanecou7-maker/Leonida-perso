import { Box3, Group, Vector3, type Object3D } from 'three';
import type { VehicleDims } from '../data/vehicles';

export interface SportsCarWheelNode {
  node: Object3D;
  baseRotationY: number;
}

export interface SportsCarVisual {
  root: Group;
  model: Group;
  wheelNodes: SportsCarWheelNode[];
}

/**
 * Converts the CC0 Spectral GT model (+X forward, Y up, Z across) into LEONIDA's
 * vehicle frame (+Z forward), scales it to the sports archetype and grounds it.
 */
export function createSportsCarVisual(
  source: Group,
  dimensions: Pick<VehicleDims, 'length' | 'width' | 'height'>,
): SportsCarVisual {
  const model = source.clone(true);
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  if (size.x < 0.001 || size.y < 0.001 || size.z < 0.001) {
    throw new Error('Sports car GLB has invalid or empty bounds');
  }

  const scaleX = dimensions.length / size.x;
  const scaleY = dimensions.height / size.y;
  const scaleZ = dimensions.width / size.z;
  model.scale.set(scaleX, scaleY, scaleZ);
  // Center the footprint around the physics body and put the tyre bottoms on y=0.
  model.position.set(-center.x * scaleX, -bounds.min.y * scaleY, -center.z * scaleZ);

  const orientation = new Group();
  orientation.name = 'spectral-gt-axis-conversion';
  orientation.rotation.y = -Math.PI / 2;
  orientation.add(model);

  const root = new Group();
  root.name = 'vehicle:spectral-gt-rs';
  root.add(orientation);

  const wheelNodes: SportsCarWheelNode[] = [];
  model.traverse((object) => {
    const mesh = object as typeof object & { isMesh?: boolean; castShadow?: boolean; receiveShadow?: boolean };
    if (mesh.isMesh) {
      // A single detailed player car must not add hundreds of shadow casters on mobile.
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
    if (object.name.toLowerCase().includes('tire')) {
      wheelNodes.push({ node: object, baseRotationY: object.rotation.y });
    }
  });

  return { root, model, wheelNodes };
}
