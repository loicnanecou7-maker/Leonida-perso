import {
  CylinderGeometry,
  BoxGeometry,
  SphereGeometry,
  TorusGeometry,
  Float32BufferAttribute,
  BufferGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import type { VehicleArchetypeId } from '../core/peers';
import { VEHICLES, type VehicleArchetype } from '../data/vehicles';

/**
 * Vehicle visuals use a continuous, archetype-specific sculpted monocoque shell,
 * with only true secondary components (glass, wheels, lamps and bumpers) instanced.
 * Local frame: origin on the ground under the car's center, +Z forward, +X right.
 */
export type CarPartKind =
  | 'body'
  | 'roof'
  | 'glass'
  | 'hood'
  | 'trunk'
  | 'bumper'
  | 'wheel'
  | 'rim'
  | 'hub'
  | 'spokes'
  | 'brakeDisc'
  | 'brakeCaliper'
  | 'windowPillar'
  | 'sideMirror'
  | 'doorHandle'
  | 'grille'
  | 'exhaust'
  | 'headlight'
  | 'taillight'
  | 'lightbar'
  | 'taxiSign';

export type CarColorRole = 'paint' | 'glass' | 'dark' | 'rubber' | 'rim' | 'hub' | 'spokes' | 'brakeDisc' | 'brakeCaliper' | 'windowPillar' | 'sideMirror' | 'doorHandle' | 'grille' | 'exhaust' | 'headlight' | 'taillight' | 'lightbar' | 'taxi';

export const CAR_PART_KINDS: readonly CarPartKind[] = [
  'body',
  'roof',
  'glass',
  'hood',
  'trunk',
  'bumper',
  'wheel',
  'rim',
  'hub',
  'spokes',
  'brakeDisc',
  'brakeCaliper',
  'windowPillar',
  'sideMirror',
  'doorHandle',
  'grille',
  'exhaust',
  'headlight',
  'taillight',
  'lightbar',
  'taxiSign',
];

/** Instance slots per vehicle archetype; repeated mechanical details are individually instanced. */
export const CAR_PART_INSTANCES: Record<CarPartKind, number> = {
  body: 1,
  roof: 1,
  glass: 1,
  hood: 1,
  trunk: 1,
  bumper: 2,
  wheel: 4,
  rim: 4,
  hub: 4,
  spokes: 4,
  brakeDisc: 4,
  brakeCaliper: 4,
  windowPillar: 6,
  sideMirror: 2,
  doorHandle: 4,
  grille: 1,
  exhaust: 2,
  headlight: 2,
  taillight: 2,
  lightbar: 1,
  taxiSign: 1,
};

export interface CarPart {
  kind: CarPartKind;
  /** Instance index within the kind (0..CAR_PART_INSTANCES[kind]-1). */
  index: number;
  offset: Vector3;
  size: Vector3;
  /** Pitch applied to lids so hoods slope toward the nose. */
  rotX: number;
  role: CarColorRole;
  /** Wheel slot: 0 FL, 1 FR, 2 RL, 3 RR; -1 for non-wheels. */
  wheel: number;
  /** Brake calipers steer with the wheel but do not spin with the tyre. */
  spin: boolean;
}

export interface CarLayout {
  archetype: VehicleArchetype;
  parts: CarPart[];
  /** Where smoke/fire spawn (top of the hood). */
  hoodPoint: Vector3;
  /** Collider half extents (x, y, z) and its center height. */
  colliderHalf: Vector3;
  colliderCenterY: number;
}

const layouts = new Map<VehicleArchetypeId, CarLayout>();

export function carLayout(id: VehicleArchetypeId): CarLayout {
  let layout = layouts.get(id);
  if (!layout) {
    layout = buildLayout(VEHICLES[id]);
    layouts.set(id, layout);
  }
  return layout;
}

function part(kind: CarPartKind, index: number, role: CarColorRole, x: number, y: number, z: number, sx: number, sy: number, sz: number, rotX = 0, wheel = -1, spin = true): CarPart {
  return { kind, index, offset: new Vector3(x, y, z), size: new Vector3(sx, sy, sz), rotX, role, wheel, spin };
}

function buildLayout(a: VehicleArchetype): CarLayout {
  const d = a.dims;
  const parts: CarPart[] = [];
  const halfL = d.length / 2;
  const cabinFront = d.cabinOffset + d.cabinLength / 2;
  const isPolice = a.id === 'police' || a.id === 'swat';

  // One continuous shell integrates hood, cabin roof and rear deck; no stacked box body.
  parts.push(part('body', 0, 'paint', 0, 0, 0, d.width, d.height, d.length));
  parts.push(part('glass', 0, 'glass', 0, 0, 0, d.width, d.height, d.length));

  // Six structural window pillars break the continuous glass canopy into real window bays.
  const rearCabin = d.cabinOffset - d.cabinLength / 2;
  const frontCabin = d.cabinOffset + d.cabinLength / 2;
  const pillarY = (d.bodyTop + d.height * 0.98) / 2;
  const pillarLength = d.height * 0.98 - d.bodyTop;
  for (const side of [-1, 1]) {
    const x = side * d.width * 0.35;
    parts.push(part('windowPillar', side < 0 ? 0 : 1, 'dark', x, pillarY, frontCabin - 0.08, 0.085, pillarLength, 0.085, -0.16));
    parts.push(part('windowPillar', side < 0 ? 2 : 3, 'dark', x, pillarY, d.cabinOffset, 0.105, pillarLength, 0.10));
    parts.push(part('windowPillar', side < 0 ? 4 : 5, 'dark', x, pillarY, rearCabin + 0.08, 0.085, pillarLength, 0.085, 0.16));
  }

  // Exterior trim: mirrors, four flush handles, front grille and paired exhaust tips.
  for (const side of [-1, 1]) {
    parts.push(part('sideMirror', side < 0 ? 0 : 1, 'dark', side * (d.width / 2 + 0.09), d.bodyTop + 0.2, frontCabin - 0.12, 0.24, 0.15, 0.22));
    for (const [door, z] of [frontCabin - d.cabinLength * 0.28, rearCabin + d.cabinLength * 0.28].entries()) {
      parts.push(part('doorHandle', (side < 0 ? 0 : 2) + door, 'hub', side * (d.width / 2 + 0.015), d.bodyTop * 0.62, z, 0.24, 0.065, 0.055));
    }
  }
  parts.push(part('grille', 0, 'dark', 0, d.clearance + 0.58, halfL + 0.015, d.width * 0.34, 0.28, 0.045));
  for (const side of [-1, 1]) parts.push(part('exhaust', side < 0 ? 0 : 1, 'dark', side * 0.42, d.clearance + 0.12, -halfL - 0.055, 0.13, 0.13, 0.22));

  const bumperY = d.clearance + 0.18;
  parts.push(part('bumper', 0, 'dark', 0, bumperY, halfL - 0.1, d.width * 0.98, 0.24, 0.26));
  parts.push(part('bumper', 1, 'dark', 0, bumperY, -halfL + 0.1, d.width * 0.98, 0.24, 0.26));

  const wr = d.wheelRadius;
  const wheelPositions: [number, number][] = [
    [-d.track / 2, d.wheelbase / 2],
    [d.track / 2, d.wheelbase / 2],
    [-d.track / 2, -d.wheelbase / 2],
    [d.track / 2, -d.wheelbase / 2],
  ];
  wheelPositions.forEach(([x, z], i) => {
    const side = x < 0 ? -1 : 1;
    parts.push(part('wheel', i, 'rubber', x, wr, z, d.wheelWidth, wr * 2, wr * 2, 0, i));
    // Exposed alloy rim and center cap sit on the camera-facing side of each wheel.
    parts.push(part('rim', i, 'rim', x + side * d.wheelWidth * 0.34, wr, z, 0.045, wr * 1.48, wr * 1.48, 0, i));
    parts.push(part('spokes', i, 'rim', x + side * d.wheelWidth * 0.34, wr, z, 0.035, wr * 2, wr * 2, 0, i));
    // Ventilated brake rotor and caliper remain visible through the alloy spokes.
    parts.push(part('brakeDisc', i, 'rim', x + side * d.wheelWidth * 0.14, wr, z, 0.028, wr * 1.42, wr * 1.42, 0, i));
    parts.push(part('brakeCaliper', i, 'dark', x + side * d.wheelWidth * 0.22, wr + wr * 0.16, z + wr * 0.2, 0.09, wr * 0.58, wr * 0.38, 0, i, false));
    parts.push(part('hub', i, 'hub', x + side * d.wheelWidth * 0.47, wr, z, 0.035, wr * 0.56, wr * 0.56, 0, i));
  });

  const lightY = d.bodyTop - 0.14;
  const lightX = d.width / 2 - 0.36;
  parts.push(part('headlight', 0, 'headlight', -lightX, lightY, halfL - 0.03, 0.34, 0.14, 0.1));
  parts.push(part('headlight', 1, 'headlight', lightX, lightY, halfL - 0.03, 0.34, 0.14, 0.1));
  parts.push(part('taillight', 0, 'taillight', -lightX, lightY, -halfL + 0.03, 0.32, 0.12, 0.1));
  parts.push(part('taillight', 1, 'taillight', lightX, lightY, -halfL + 0.03, 0.32, 0.12, 0.1));

  if (isPolice) parts.push(part('lightbar', 0, 'lightbar', 0, d.height + 0.1, d.cabinOffset + 0.1, d.width * 0.62, 0.16, 0.32));
  if (a.id === 'taxi') parts.push(part('taxiSign', 0, 'taxi', 0, d.height + 0.14, d.cabinOffset + 0.1, 0.72, 0.26, 0.22));

  const colliderH = d.height * 0.9;
  return {
    archetype: a,
    parts,
    hoodPoint: new Vector3(0, d.bodyTop + 0.1, cabinFront + 0.25),
    colliderHalf: new Vector3(d.width / 2, colliderH / 2, d.length / 2),
    colliderCenterY: colliderH / 2,
  };
}

const geometryCache = new Map<VehicleArchetypeId, Record<CarPartKind, BufferGeometry>>();

/** Build a smooth continuous body shell from longitudinal loft sections. */
function loftShell(d: VehicleArchetype['dims'], canopy = false): BufferGeometry {
  const half = d.length / 2;
  const rearCabin = d.cabinOffset - d.cabinLength / 2;
  const frontCabin = d.cabinOffset + d.cabinLength / 2;
  const zs = canopy
    ? [rearCabin, rearCabin + d.cabinLength * 0.08, d.cabinOffset, frontCabin - d.cabinLength * 0.08, frontCabin]
    : [-half, -half * 0.82, rearCabin, rearCabin + d.cabinLength * 0.12, d.cabinOffset, frontCabin - d.cabinLength * 0.12, frontCabin, half * 0.82, half];
  const positions: number[] = [];
  const indices: number[] = [];
  const lower = canopy ? d.bodyTop + 0.015 : d.clearance;
  const shoulder = canopy ? d.height * 0.98 : d.bodyTop;
  const ringCount = 8;
  for (const z of zs) {
    const t = Math.max(0, Math.min(1, (z - rearCabin) / Math.max(0.01, frontCabin - rearCabin)));
    const inCabin = z >= rearCabin && z <= frontCabin;
    const taper = canopy ? 1 : Math.max(0.72, 1 - Math.abs(z) / half * 0.18);
    const width = (canopy ? d.width * (0.34 + 0.04 * Math.sin(t * Math.PI)) : d.width * taper) / d.width;
    const roofWidth = canopy ? width * 0.9 : (inCabin ? 0.34 + 0.08 * Math.sin(t * Math.PI) : 0.025);
    const lowY = lower / d.height;
    const shoulderY = shoulder / d.height;
    const roofY = canopy ? 1 : (inCabin ? 0.985 : shoulderY + 0.025);
    const pts = [
      [-width * 0.42, lowY], [width * 0.42, lowY],
      [width * 0.50, lowY + (shoulderY - lowY) * 0.48],
      [width * 0.49, shoulderY], [roofWidth, roofY],
      [-roofWidth, roofY], [-width * 0.49, shoulderY],
      [-width * 0.50, lowY + (shoulderY - lowY) * 0.48],
    ];
    for (const [x,y] of pts) positions.push(x, y - 0.5, z / d.length);
  }
  for (let r = 0; r < zs.length - 1; r++) {
    for (let k = 0; k < ringCount; k++) {
      const a = r * ringCount + k;
      const b = r * ringCount + (k + 1) % ringCount;
      const c = (r + 1) * ringCount + (k + 1) % ringCount;
      const e = (r + 1) * ringCount + k;
      indices.push(a,b,e,b,c,e);
    }
  }
  for (let k = 1; k < ringCount - 1; k++) {
    indices.push(0,k+1,k);
    const last = (zs.length - 1) * ringCount;
    indices.push(last,last+k,last+k+1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Five alloy spokes in the wheel plane (local X is the axle). */
function createWheelSpokes(): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const inner = 0.14, outer = 0.36, halfWidth = 0.035;
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const uy = Math.cos(angle), uz = Math.sin(angle);
    const vy = -uz, vz = uy;
    const corners = [
      [uy * inner - vy * halfWidth, uz * inner - vz * halfWidth],
      [uy * inner + vy * halfWidth, uz * inner + vz * halfWidth],
      [uy * outer + vy * halfWidth, uz * outer + vz * halfWidth],
      [uy * outer - vy * halfWidth, uz * outer - vz * halfWidth],
    ];
    const base = positions.length / 3;
    for (const x of [-0.5, 0.5]) for (const [y, z] of corners) positions.push(x, y, z);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    indices.push(base + 4, base + 6, base + 5, base + 4, base + 7, base + 6);
    for (let edge = 0; edge < 4; edge++) {
      const a = base + edge, b = base + ((edge + 1) % 4), c = b + 4, d = a + 4;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Archetype-specific shared geometry; no box-built car body remains. */
export function carPartGeometries(id: VehicleArchetypeId): Record<CarPartKind, BufferGeometry> {
  const cached = geometryCache.get(id);
  if (cached) return cached;
  const d = VEHICLES[id].dims;
  const shell = loftShell(d);
  const canopy = loftShell(d, true);
  const wheel = new CylinderGeometry(0.5, 0.5, 1, 48, 1);
  wheel.rotateZ(Math.PI / 2);
  const rim = new TorusGeometry(0.39, 0.055, 8, 32);
  rim.rotateY(Math.PI / 2);
  const hub = new CylinderGeometry(0.5, 0.5, 1, 24, 1);
  hub.rotateZ(Math.PI / 2);
  const spokes = createWheelSpokes();
  const brakeDisc = new CylinderGeometry(0.5, 0.5, 1, 40, 1);
  brakeDisc.rotateZ(Math.PI / 2);
  const brakeCaliper = new SphereGeometry(0.5, 16, 12);
  const windowPillar = new CylinderGeometry(0.5, 0.5, 1, 8, 1);
  const sideMirror = new SphereGeometry(0.5, 16, 12);
  const doorHandle = new BoxGeometry(1, 1, 1);
  const grille = new BoxGeometry(1, 1, 1);
  const exhaust = new CylinderGeometry(0.5, 0.5, 1, 12, 1);
  exhaust.rotateX(Math.PI / 2);
  const detail = new SphereGeometry(0.5, 24, 16);
  const result: Record<CarPartKind, BufferGeometry> = {
    body: shell, roof: detail, glass: canopy, hood: detail, trunk: detail,
    bumper: detail, wheel, rim, hub, spokes, brakeDisc, brakeCaliper, windowPillar, sideMirror, doorHandle, grille, exhaust, headlight: detail, taillight: detail, lightbar: detail, taxiSign: detail,
  };
  geometryCache.set(id, result);
  return result;
}

export interface CarMaterials {
  paint: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  dark: MeshStandardMaterial;
  rubber: MeshStandardMaterial;
  rim: MeshStandardMaterial;
  hub: MeshStandardMaterial;
  /** Unlit so per-instance colour reads as emitted light day and night. */
  light: MeshBasicMaterial;
}

export function createCarMaterials(): CarMaterials {
  return {
    paint: new MeshStandardMaterial({ roughness: 0.24, metalness: 0.62, envMapIntensity: 1.15 }),
    glass: new MeshStandardMaterial({ roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.58, envMapIntensity: 1.35 }),
    dark: new MeshStandardMaterial({ roughness: 0.8, metalness: 0.2 }),
    rubber: new MeshStandardMaterial({ roughness: 0.95, metalness: 0.0 }),
    rim: new MeshStandardMaterial({ roughness: 0.28, metalness: 0.82 }),
    hub: new MeshStandardMaterial({ roughness: 0.42, metalness: 0.68 }),
    light: new MeshBasicMaterial({ toneMapped: false }),
  };
}

export function materialForPart(kind: CarPartKind, m: CarMaterials): Material {
  switch (kind) {
    case 'glass':
      return m.glass;
    case 'bumper':
      return m.dark;
    case 'wheel':
      return m.rubber;
    case 'rim':
    case 'spokes':
    case 'brakeDisc':
      return m.rim;
    case 'brakeCaliper':
    case 'windowPillar':
    case 'sideMirror':
    case 'grille':
    case 'exhaust':
      return m.dark;
    case 'doorHandle':
      return m.hub;
    case 'hub':
      return m.hub;
    case 'headlight':
    case 'taillight':
    case 'lightbar':
    case 'taxiSign':
      return m.light;
    default:
      return m.paint;
  }
}

/** Local door position for a seat: 0 driver (left front), 1 passenger, 2/3 rear. */
export function seatDoorLocal(a: VehicleArchetype, seat: number, outset: number, out: Vector3): Vector3 {
  const side = seat % 2 === 0 ? -1 : 1;
  const z = seat < 2 ? 0.3 : -1.0;
  return out.set(side * (a.dims.width / 2 + outset), 0, z);
}

export const CAR_UP = new Vector3(0, 1, 0);
export const CAR_RIGHT_AXIS = new Vector3(1, 0, 0);

/** Yaw-only quaternion for a heading (0 faces +Z). */
export function headingQuaternion(heading: number, out: Quaternion): Quaternion {
  return out.setFromAxisAngle(CAR_UP, heading);
}
