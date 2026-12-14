import { Color, DoubleSide, FrontSide, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, type Texture } from 'three';
import {
  concreteTexture,
  grassTexture,
  plankTexture,
  roadTexture,
  sandTexture,
  surfaceMaps,
  windowTextures,
  type SignAtlas,
  type WindowTextures,
} from './Textures';

/**
 * Shared materials for the static city. Everything uses vertex colors so one material
 * covers a whole chunk; `setNight(n)` ramps window emissive and neon brightness.
 */
export class CityMaterials {
  readonly concreteWindows: WindowTextures;
  readonly decoWindows: WindowTextures;
  readonly glassWindows: WindowTextures;

  readonly walls: MeshStandardMaterial;
  readonly deco: MeshStandardMaterial;
  readonly glass: MeshStandardMaterial;
  readonly flat: MeshStandardMaterial;
  readonly concrete: MeshStandardMaterial;
  readonly grass: MeshStandardMaterial;
  readonly sand: MeshStandardMaterial;
  readonly planks: MeshStandardMaterial;
  readonly neon: MeshBasicMaterial;
  readonly lampGlow: MeshBasicMaterial;
  /** Instance-colored traffic signal lamps (no vertex colors). */
  readonly signal: MeshBasicMaterial;
  readonly roads: Record<'street' | 'avenue' | 'highway' | 'dirt' | 'bridge' | 'asphalt', MeshStandardMaterial>;
  readonly signs: MeshBasicMaterial;
  private readonly neonColor = new Color(1, 1, 1);

  constructor(seed: string, signAtlasTexture: SignAtlas['texture']) {
    this.concreteWindows = windowTextures(seed, 'concrete');
    this.decoWindows = windowTextures(seed, 'deco');
    this.glassWindows = windowTextures(seed, 'glass');

    const windowMat = (t: WindowTextures, roughness: number, metalness: number): MeshStandardMaterial =>
      new MeshStandardMaterial({
        map: t.map,
        emissiveMap: t.emissiveMap,
        emissive: new Color(1, 1, 1),
        emissiveIntensity: 0,
        vertexColors: true,
        roughness,
        metalness,
        side: FrontSide,
      });
    this.walls = windowMat(this.concreteWindows, 0.9, 0.0);
    const facadeMaps = surfaceMaps(`facade:${seed}`, 0.88);
    this.walls.normalMap = facadeMaps.normalMap;
    this.walls.roughnessMap = facadeMaps.roughnessMap;
    this.walls.normalScale.set(0.42, 0.42);
    this.deco = windowMat(this.decoWindows, 0.85, 0.0);
    this.deco.normalMap = facadeMaps.normalMap;
    this.deco.roughnessMap = facadeMaps.roughnessMap;
    this.deco.normalScale.set(0.3, 0.3);
    this.glass = new MeshPhysicalMaterial({
      map: this.glassWindows.map,
      emissiveMap: this.glassWindows.emissiveMap,
      emissive: new Color(1, 1, 1),
      emissiveIntensity: 0,
      vertexColors: true,
      roughness: 0.2,
      metalness: 0.32,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      reflectivity: 0.85,
      side: FrontSide,
    });
    const glassMaps = surfaceMaps(`glass:${seed}`, 0.18);
    this.glass.normalMap = glassMaps.normalMap;
    this.glass.roughnessMap = glassMaps.roughnessMap;
    this.glass.normalScale.set(0.08, 0.08);

    this.flat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0 });
    this.concrete = textured(concreteTexture(), 0.95, surfaceMaps('concrete', 0.92));
    // Lot slabs sit 4 cm above the ground plane; offset them so distant slabs never z-fight.
    this.concrete.polygonOffset = true;
    this.concrete.polygonOffsetFactor = -1;
    this.concrete.polygonOffsetUnits = -1;
    this.grass = textured(grassTexture(), 1.0);
    this.sand = textured(sandTexture(), 1.0);
    this.planks = textured(plankTexture(), 0.9);
    this.neon = new MeshBasicMaterial({ vertexColors: true, color: this.neonColor, side: DoubleSide, toneMapped: false });
    this.lampGlow = new MeshBasicMaterial({ color: 0xfff1c0, toneMapped: false });
    this.signal = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.signs = new MeshBasicMaterial({ map: signAtlasTexture, side: DoubleSide, toneMapped: false, transparent: false });

    const road = (kind: 'street' | 'avenue' | 'highway' | 'dirt' | 'bridge' | 'asphalt'): MeshStandardMaterial => {
      const maps = surfaceMaps(`road:${kind}`, kind === 'dirt' ? 0.98 : 0.94);
      const material = new MeshStandardMaterial({
        map: roadTexture(kind),
        normalMap: maps.normalMap,
        roughnessMap: maps.roughnessMap,
        roughness: 0.95,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      });
      material.normalScale.set(0.22, 0.22);
      return material;
    };
    this.roads = {
      street: road('street'),
      avenue: road('avenue'),
      highway: road('highway'),
      dirt: road('dirt'),
      bridge: road('bridge'),
      asphalt: road('asphalt'),
    };
    this.setNight(0);
  }

  /** 0 = day (windows dark, neon dim), 1 = night (windows lit, neon full). */
  setNight(night01: number): void {
    const n = Math.max(0, Math.min(1, night01));
    this.walls.emissiveIntensity = n * 1.4;
    this.deco.emissiveIntensity = n * 1.6;
    this.glass.emissiveIntensity = n * 1.1;
    // Neon reads as "off" plastic tubes by day and bright saturated light at night.
    const k = 0.18 + 0.82 * n;
    this.neon.color.setScalar(k * 1.6);
    this.lampGlow.color.setRGB(0.45 + 0.55 * n, 0.42 + 0.5 * n, 0.32 + 0.4 * n).multiplyScalar(0.5 + 1.5 * n);
    this.signs.color.setScalar(0.35 + 0.65 * n);
  }

  dispose(): void {
    for (const material of [this.walls, this.deco, this.glass, this.concrete, ...Object.values(this.roads)]) {
      material.normalMap?.dispose();
      material.roughnessMap?.dispose();
    }
    for (const t of [this.concreteWindows, this.decoWindows, this.glassWindows]) {
      t.map.dispose();
      t.emissiveMap.dispose();
    }
    for (const m of [this.walls, this.deco, this.glass, this.flat, this.concrete, this.grass, this.sand, this.planks, this.neon, this.lampGlow, this.signal, this.signs]) {
      m.dispose();
    }
    for (const m of Object.values(this.roads)) {
      m.map?.dispose();
      m.dispose();
    }
  }
}

function textured(map: Texture, roughness: number, maps?: { normalMap: Texture; roughnessMap: Texture }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map, vertexColors: true, roughness, metalness: 0, ...maps });
  material.normalScale.set(0.3, 0.3);
  return material;
}
