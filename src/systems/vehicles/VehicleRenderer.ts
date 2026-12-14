import { AnimationMixer, Color, DynamicDrawUsage, Group, InstancedMesh, LoopOnce, Matrix4, Quaternion, Vector3, type AnimationClip } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Vehicle } from '../../entities/Vehicle';
import {
  CAR_PART_INSTANCES,
  CAR_PART_KINDS,
  CAR_RIGHT_AXIS,
  CAR_UP,
  carPartGeometries,
  createCarMaterials,
  materialForPart,
  type CarMaterials,
  type CarPart,
  type CarPartKind,
} from '../../gfx/CarBuilder';
import { VEHICLE_IDS } from '../../data/vehicles';
import { VehicleConfig } from './config';
import { damageTier } from './VehicleFx';
import { createSportsCarVisual, type SportsCarVisual } from '../../gfx/SportsCarAsset';

const ZERO_MATRIX = new Matrix4().makeScale(0, 0, 0);
const GLASS = new Color(0x1c2733);
const GLASS_WRECK = new Color(0x0d0f12);
const DARK = new Color(0x2a2a2e);
const DARK_WRECK = new Color(0x0c0c0c);
const RUBBER = new Color(0x141414);
const RIM = new Color(0xb9c0c8);
const HUB = new Color(0x343a42);
const HEAD_OFF = new Color(0.5, 0.5, 0.45);
const HEAD_ON = new Color(1.0, 0.96, 0.8);
const HEAD_WRECK = new Color(0.12, 0.12, 0.1);
const TAIL_OFF = new Color(0.32, 0.05, 0.05);
const TAIL_ON = new Color(0.72, 0.08, 0.08);
const TAIL_BRAKE = new Color(1.0, 0.14, 0.12);
const TAIL_WRECK = new Color(0.08, 0.02, 0.02);
const BAR_OFF = new Color(0x1a1a28);
const BAR_RED = new Color(1.0, 0.1, 0.1);
const BAR_BLUE = new Color(0.2, 0.35, 1.0);
const TAXI_SIGN = new Color(1.0, 0.82, 0.25);
const TAXI_SIGN_DAY = new Color(0.75, 0.62, 0.2);

interface SportsCarAsset {
  scene: Group;
  animations: AnimationClip[];
}

interface SportsCarInstance {
  vehicleId: number;
  slot: number;
  visual: SportsCarVisual;
  mixer: AnimationMixer;
  lastTime: number;
  wheelCount: number;
}

/**
 * Instanced meshes batch each mechanical detail across every vehicle; body and glass
 * retain archetype-specific shell meshes. Each vehicle owns one slot; part K uses
 * instances slot·n(K) .. slot·n(K)+n(K)-1.
 */
export class VehicleRenderer {
  private readonly meshes = new Map<CarPartKind, InstancedMesh>();
  private readonly shellMeshes = new Map<string, InstancedMesh>();
  private readonly freeSlots: number[] = [];
  private readonly materials: CarMaterials;
  private readonly mat = new Matrix4();
  private readonly pos = new Vector3();
  private readonly scale = new Vector3();
  private readonly quat = new Quaternion();
  private readonly steerQuat = new Quaternion();
  private readonly spinQuat = new Quaternion();
  private readonly color = new Color();
  private readonly base = new Color();
  /** Slots whose matrices are currently non-zero (so hiding writes once). */
  private readonly shown: boolean[];
  private sportsAsset: SportsCarAsset | null = null;
  private sportsInstance: SportsCarInstance | null = null;

  constructor(private readonly parent: Group, readonly capacity: number) {
    this.materials = createCarMaterials();
    const geometries = carPartGeometries('sedan');
    for (const id of VEHICLE_IDS) {
      const archetypeGeometry = carPartGeometries(id);
      for (const kind of ['body', 'glass'] as const) {
        const mesh = new InstancedMesh(archetypeGeometry[kind], materialForPart(kind, this.materials), capacity);
        mesh.name = `vehicles:${id}:${kind}`;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        for (let i = 0; i < capacity; i++) { mesh.setMatrixAt(i, ZERO_MATRIX); mesh.setColorAt(i, DARK); }
        if (mesh.instanceColor) mesh.instanceColor.setUsage(DynamicDrawUsage);
        parent.add(mesh);
        this.shellMeshes.set(`${id}:${kind}`, mesh);
      }
    }
    for (const kind of CAR_PART_KINDS) {
      if (kind === 'body' || kind === 'glass') continue;
      const count = capacity * CAR_PART_INSTANCES[kind];
      const mesh = new InstancedMesh(geometries[kind], materialForPart(kind, this.materials), count);
      mesh.name = `vehicles:${kind}`;
      mesh.frustumCulled = false;
      mesh.castShadow = kind === 'bumper' || kind === 'wheel';
      mesh.receiveShadow = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, ZERO_MATRIX);
        mesh.setColorAt(i, DARK);
      }
      if (mesh.instanceColor) mesh.instanceColor.setUsage(DynamicDrawUsage);
      parent.add(mesh);
      this.meshes.set(kind, mesh);
    }
    this.shown = new Array<boolean>(capacity).fill(false);
    for (let i = capacity - 1; i >= 0; i--) this.freeSlots.push(i);
  }

  /** Loads the bundled CC0 sports car; procedural vehicles remain the safe fallback. */
  async loadSportsAsset(url: string): Promise<boolean> {
    const runtime = window as Window & { __SPORTS_CAR_ASSET_READY__?: boolean };
    runtime.__SPORTS_CAR_ASSET_READY__ = false;
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      this.sportsAsset = { scene: gltf.scene, animations: gltf.animations };
      runtime.__SPORTS_CAR_ASSET_READY__ = true;
      console.info('[vehicles] detailed CC0 sports car loaded', { animations: gltf.animations.length });
      return true;
    } catch (error) {
      console.warn('[vehicles] detailed sports car unavailable; using procedural fallback', error);
      return false;
    }
  }

  get hasDetailedSportsInstance(): boolean {
    return this.sportsInstance !== null;
  }

  get detailedSportsWheelCount(): number {
    return this.sportsInstance?.wheelCount ?? 0;
  }

  get freeCount(): number {
    return this.freeSlots.length;
  }

  alloc(): number {
    return this.freeSlots.length ? (this.freeSlots.pop() as number) : -1;
  }

  free(slot: number): void {
    if (slot < 0) return;
    if (this.sportsInstance?.slot === slot) this.releaseSportsInstance();
    this.hide(slot);
    this.freeSlots.push(slot);
  }

  hide(slot: number): void {
    if (this.sportsInstance?.slot === slot) this.sportsInstance.visual.root.visible = false;
    if (!this.shown[slot]) return;
    this.shown[slot] = false;
    for (const mesh of this.shellMeshes.values()) mesh.setMatrixAt(slot, ZERO_MATRIX);
    for (const kind of CAR_PART_KINDS) {
      if (kind === 'body' || kind === 'glass') continue;
      const mesh = this.meshes.get(kind) as InstancedMesh;
      const n = CAR_PART_INSTANCES[kind];
      for (let k = 0; k < n; k++) mesh.setMatrixAt(slot * n + k, ZERO_MATRIX);
    }
  }

  /** Writes matrices and colours for one visible vehicle. */
  write(v: Vehicle, night01: number, timeSec: number): void {
    const slot = v.slot;
    if (slot < 0) return;
    if (v.playerDriven && v.archetypeId === 'sports' && this.sportsAsset) {
      this.hide(slot);
      this.writeDetailedSportsCar(v, night01, timeSec);
      return;
    }
    if (this.sportsInstance?.vehicleId === v.id) this.releaseSportsInstance();
    this.shown[slot] = true;
    const layout = v.layout;
    const parts = layout.parts;
    const tier = damageTier(v);
    this.base.set(v.color).multiplyScalar(VehicleConfig.damage.tierDarkening[tier]);
    const wrecked = v.state.wrecked;
    const lightsOn = v.state.lightsOn && !wrecked;
    const braking = !wrecked && v.hasController && v.controls.brake > 0.1 && v.state.forwardSpeed > 0.3;
    const sirenRed = v.state.sirenOn && (timeSec % VehicleConfig.lights.sirenFlashPeriod) * 2 < VehicleConfig.lights.sirenFlashPeriod;

    // Parts absent from this archetype (light bar, taxi sign) collapse to zero scale.
    let presentMask = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      this.writePart(v, slot, p, night01, lightsOn, braking, sirenRed, wrecked);
      if (p.kind === 'lightbar') presentMask |= 1;
      if (p.kind === 'taxiSign') presentMask |= 2;
    }
    if (!(presentMask & 1)) (this.meshes.get('lightbar') as InstancedMesh).setMatrixAt(slot, ZERO_MATRIX);
    if (!(presentMask & 2)) (this.meshes.get('taxiSign') as InstancedMesh).setMatrixAt(slot, ZERO_MATRIX);
  }

  private writeDetailedSportsCar(v: Vehicle, night01: number, timeSec: number): void {
    const asset = this.sportsAsset;
    if (!asset) return;
    if (!this.sportsInstance || this.sportsInstance.vehicleId !== v.id || this.sportsInstance.slot !== v.slot) {
      this.releaseSportsInstance();
      const visual = createSportsCarVisual(asset.scene, v.layout.archetype.dims);
      const mixer = new AnimationMixer(visual.model);
      // Open both animated doors once when the player takes control of this detailed car.
      for (const clip of asset.animations.filter((entry) => entry.name.startsWith('Doors_PingPong'))) {
        const action = mixer.clipAction(clip);
        action.reset();
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
        action.play();
      }
      this.parent.add(visual.root);
      this.sportsInstance = {
        vehicleId: v.id,
        slot: v.slot,
        visual,
        mixer,
        lastTime: timeSec,
        wheelCount: v.layout.parts.filter((part) => part.kind === 'wheel').length,
      };
    }
    const instance = this.sportsInstance;
    instance.visual.root.visible = true;
    instance.visual.root.position.copy(v.position);
    instance.visual.root.quaternion.copy(v.quaternion);
    const delta = Math.max(0, Math.min(0.1, timeSec - instance.lastTime));
    instance.lastTime = timeSec;
    instance.mixer.update(delta);
    this.writeSportsWheels(v, night01, timeSec);
  }

  private writeSportsWheels(v: Vehicle, night01: number, timeSec: number): void {
    const wrecked = v.state.wrecked;
    const lightsOn = v.state.lightsOn && !wrecked;
    const braking = !wrecked && v.hasController && v.controls.brake > 0.1 && v.state.forwardSpeed > 0.3;
    const sirenRed = v.state.sirenOn && (timeSec % VehicleConfig.lights.sirenFlashPeriod) * 2 < VehicleConfig.lights.sirenFlashPeriod;
    for (const part of v.layout.parts) {
      if (
        part.kind === 'wheel' ||
        part.kind === 'rim' ||
        part.kind === 'hub' ||
        part.kind === 'spokes' ||
        part.kind === 'brakeDisc' ||
        part.kind === 'brakeCaliper'
      ) {
        this.writePart(v, v.slot, part, night01, lightsOn, braking, sirenRed, wrecked);
      }
    }
    // Mark the instanced slot visible so hide() clears these wheel assemblies on the next cull.
    this.shown[v.slot] = true;
  }

  private releaseSportsInstance(): void {
    const instance = this.sportsInstance;
    if (!instance) return;
    instance.mixer.stopAllAction();
    this.parent.remove(instance.visual.root);
    this.sportsInstance = null;
  }

  private writePart(v: Vehicle, slot: number, p: CarPart, night01: number, lightsOn: boolean, braking: boolean, sirenRed: boolean, wrecked: boolean): void {
    const shell = p.kind === 'body' || p.kind === 'glass';
    const mesh = shell
      ? this.shellMeshes.get(`${v.layout.archetype.id}:${p.kind}`) as InstancedMesh
      : this.meshes.get(p.kind) as InstancedMesh;
    const index = shell ? slot : slot * CAR_PART_INSTANCES[p.kind] + p.index;
    this.pos.copy(p.offset).applyQuaternion(v.quaternion).add(v.position);
    this.quat.copy(v.quaternion);
    if (p.wheel >= 0) {
      if (p.wheel < 2) this.quat.multiply(this.steerQuat.setFromAxisAngle(CAR_UP, -v.steerVisual));
      if (p.spin) this.quat.multiply(this.spinQuat.setFromAxisAngle(CAR_RIGHT_AXIS, v.wheelSpin));
    } else if (p.rotX !== 0) {
      this.quat.multiply(this.steerQuat.setFromAxisAngle(CAR_RIGHT_AXIS, p.rotX));
    }
    this.scale.copy(p.size);
    this.mat.compose(this.pos, this.quat, this.scale);
    mesh.setMatrixAt(index, this.mat);

    const c = this.color;
    switch (p.role) {
      case 'paint':
        c.copy(this.base);
        break;
      case 'glass':
        c.copy(wrecked ? GLASS_WRECK : GLASS);
        break;
      case 'dark':
        c.copy(wrecked ? DARK_WRECK : DARK);
        break;
      case 'rubber':
        c.copy(RUBBER);
        break;
      case 'rim':
        c.copy(RIM);
        break;
      case 'hub':
        c.copy(HUB);
        break;
      case 'headlight':
        c.copy(wrecked ? HEAD_WRECK : lightsOn ? HEAD_ON : HEAD_OFF);
        break;
      case 'taillight':
        c.copy(wrecked ? TAIL_WRECK : braking ? TAIL_BRAKE : lightsOn ? TAIL_ON : TAIL_OFF);
        break;
      case 'lightbar':
        c.copy(wrecked ? DARK_WRECK : v.state.sirenOn ? (sirenRed ? BAR_RED : BAR_BLUE) : BAR_OFF);
        break;
      case 'taxi':
        c.copy(wrecked ? DARK_WRECK : night01 > 0.5 ? TAXI_SIGN : TAXI_SIGN_DAY);
        break;
    }
    mesh.setColorAt(index, c);
  }

  /** Upload the changed buffers once per frame. */
  commit(): void {
    for (const mesh of [...this.meshes.values(), ...this.shellMeshes.values()]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(parent: Group): void {
    this.releaseSportsInstance();
    if (this.sportsAsset) {
      const geometries = new Set<import('three').BufferGeometry>();
      const materials = new Set<import('three').Material>();
      this.sportsAsset.scene.traverse((object) => {
        const mesh = object as import('three').Mesh;
        if (!mesh.isMesh) return;
        geometries.add(mesh.geometry);
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      this.sportsAsset = null;
    }
    for (const mesh of [...this.meshes.values(), ...this.shellMeshes.values()]) {
      parent.remove(mesh);
      mesh.dispose();
    }
    this.shellMeshes.clear();
    for (const m of Object.values(this.materials)) m.dispose();
    this.meshes.clear();
  }
}
