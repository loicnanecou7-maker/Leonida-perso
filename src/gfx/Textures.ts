import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { Random } from '../core/Random';
import type { RoadKind } from '../world/roadNetwork';

/** All textures are generated from <canvas>; nothing is downloaded. */

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, repeat = true, srgb = true): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Random, alpha: number, cell = 4): void {
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const v = Math.floor(rng.range(0, 255));
      ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

export interface WindowTextures {
  map: Texture;
  emissiveMap: Texture;
  /** Meters covered by one UV unit (4 floors × 4 window columns). */
  uvScale: number;
}

/**
 * 4×4 window grid per texture repeat. Walls are white so vertex colors tint them;
 * windows are dark. The emissive map lights a random subset for the night look.
 */
export function windowTextures(seed: string, style: 'concrete' | 'glass' | 'deco'): WindowTextures {
  const size = 1024;
  const rng = Random.fromString(`windows:${seed}:${style}`);
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: eCanvas, ctx: ectx } = makeCanvas(size, size);
  const cell = size / 4;

  // A restrained façade base with fine mineral variation; the window units are
  // individually framed instead of repeating a flat black rectangle.
  ctx.fillStyle = style === 'glass' ? '#9baebc' : '#e5e0d6';
  ctx.fillRect(0, 0, size, size);
  noise(ctx, size, size, rng, style === 'glass' ? 0.045 : 0.075, 4);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  const litChance = style === 'glass' ? 0.34 : style === 'deco' ? 0.42 : 0.3;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const x = col * cell;
      const y = r * cell;
      const insetX = style === 'glass' ? 8 : 19;
      const insetY = style === 'glass' ? 7 : 13;
      const ww = cell - insetX * 2;
      const wh = cell - insetY * 2;

      // Deep reveal, metal frame and a subtle sill create real façade depth.
      ctx.fillStyle = 'rgba(13,20,27,0.42)';
      ctx.fillRect(x + insetX - 5, y + insetY - 5, ww + 10, wh + 12);
      ctx.fillStyle = style === 'glass' ? '#536878' : '#b7b2a8';
      ctx.fillRect(x + insetX - 3, y + insetY - 3, ww + 6, wh + 7);

      const glass = ctx.createLinearGradient(x + insetX, y + insetY, x + insetX + ww, y + insetY + wh);
      if (style === 'glass') {
        glass.addColorStop(0, '#142a3b');
        glass.addColorStop(0.42, '#45677d');
        glass.addColorStop(0.72, '#213e53');
        glass.addColorStop(1, '#102432');
      } else {
        glass.addColorStop(0, '#172735');
        glass.addColorStop(0.45, '#314c5e');
        glass.addColorStop(1, '#101d29');
      }
      ctx.fillStyle = glass;
      ctx.fillRect(x + insetX, y + insetY, ww, wh);

      // Vertical mullions, transom and reflective sky streaks.
      ctx.fillStyle = 'rgba(8,15,22,0.9)';
      ctx.fillRect(x + insetX + ww * 0.49, y + insetY, 2, wh);
      ctx.fillRect(x + insetX, y + insetY + wh * 0.72, ww, 2);
      ctx.fillStyle = 'rgba(220,237,245,0.24)';
      ctx.beginPath();
      ctx.moveTo(x + insetX + 5, y + insetY + 2);
      ctx.lineTo(x + insetX + ww * 0.33, y + insetY + 2);
      ctx.lineTo(x + insetX + ww * 0.12, y + insetY + wh * 0.55);
      ctx.lineTo(x + insetX + 5, y + insetY + wh * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x + insetX + ww * 0.76, y + insetY + 3, 2, wh * 0.58);

      // Random blinds or curtains prevent every apartment from looking cloned.
      if (style !== 'glass' && rng.chance(0.32)) {
        ctx.fillStyle = 'rgba(205,190,160,0.42)';
        const blindY = y + insetY + wh * rng.range(0.28, 0.68);
        for (let k = 0; k < 5; k++) ctx.fillRect(x + insetX + 3, blindY + k * 4, ww - 6, 1);
      }
      if (style !== 'glass' && rng.chance(0.18)) {
        ctx.fillStyle = 'rgba(214,198,174,0.2)';
        ctx.fillRect(x + insetX + 4, y + insetY + 4, ww * 0.18, wh - 8);
      }

      // Lit rooms glow softly, with warm interior panels rather than a flat emissive square.
      if (rng.chance(litChance)) {
        const warm = rng.chance(0.72);
        const glow = warm ? 'rgb(255,190,112)' : 'rgb(165,211,255)';
        ectx.fillStyle = glow;
        ectx.fillRect(x + insetX + 3, y + insetY + 3, ww - 6, wh - 6);
        ectx.fillStyle = warm ? 'rgba(255,244,206,0.72)' : 'rgba(225,242,255,0.65)';
        ectx.fillRect(x + insetX + 5, y + insetY + 5, (ww - 10) * 0.62, (wh - 10) * 0.34);
        ctx.fillStyle = warm ? 'rgba(255,203,137,0.52)' : 'rgba(183,218,245,0.42)';
        ctx.fillRect(x + insetX + 2, y + insetY + 2, ww - 4, wh - 4);
      }

      // Concrete spandrel and floor seam.
      ctx.fillStyle = style === 'glass' ? 'rgba(12,24,34,0.72)' : 'rgba(52,48,42,0.24)';
      ctx.fillRect(x + 2, y + cell - 5, cell - 4, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 3, y + cell - 7, cell - 6, 1);
    }
  }
  return { map: toTexture(canvas), emissiveMap: toTexture(eCanvas), uvScale: 12.8 };
}

/** Road surface textures. `u` spans the road width, `v` repeats every 12 m along the road. */
export function roadTexture(kind: RoadKind | 'asphalt'): Texture {
  const w = 512;
  const h = 512;
  const rng = Random.fromString(`road:${kind}`);
  const { canvas, ctx } = makeCanvas(w, h);
  const isDirt = kind === 'dirt';
  ctx.fillStyle = isDirt ? '#6f5a3c' : '#3a3a3d';
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, rng, isDirt ? 0.14 : 0.09, 4);
  if (!isDirt) {
    // Fine aggregate, faint longitudinal tire polish and irregular asphalt repairs.
    for (let i = 0; i < 95; i++) {
      const x = rng.range(0, w), y = rng.range(0, h);
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(12,13,15,0.12)' : 'rgba(205,205,198,0.08)';
      ctx.beginPath(); ctx.ellipse(x, y, rng.range(1, 9), rng.range(1, 4), rng.range(-0.4, 0.4), 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const x = rng.range(0, w), y = rng.range(0, h);
      ctx.strokeStyle = 'rgba(18,19,21,0.22)'; ctx.lineWidth = rng.range(1, 2.5);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-22, 22), y + rng.range(10, 55)); ctx.stroke();
    }
    if (kind === 'street' || kind === 'avenue') {
      ctx.fillStyle = 'rgba(25,25,26,0.10)';
      ctx.fillRect(0, h * 0.46, w, h * 0.08);
    }
  }
  if (isDirt) {
    ctx.fillStyle = 'rgba(40,30,18,0.28)';
    ctx.fillRect(w * 0.28, 0, w * 0.1, h);
    ctx.fillRect(w * 0.62, 0, w * 0.1, h);
    return toTexture(canvas);
  }
  if (kind === 'asphalt') return toTexture(canvas);

  const width = kind === 'street' ? 12 : 20;
  const px = (meters: number): number => (meters / width) * w;
  const line = (atM: number, thickM: number, color: string, dashed: boolean): void => {
    ctx.fillStyle = color;
    const x = px(atM) - px(thickM) / 2;
    if (!dashed) ctx.fillRect(x, 0, Math.max(2, px(thickM)), h);
    else for (let y = 0; y < h; y += h / 2) ctx.fillRect(x, y, Math.max(2, px(thickM)), h / 4);
  };
  const yellow = '#d9b43a';
  const white = '#d8d8d0';
  if (kind === 'street') {
    line(width / 2 - 0.16, 0.12, yellow, false);
    line(width / 2 + 0.16, 0.12, yellow, false);
    line(2.5, 0.12, white, false);
    line(9.5, 0.12, white, false);
  } else {
    // avenue / highway / bridge: 4 lanes with 3 m shoulders (highway) or parking (avenue)
    line(width / 2 - 0.18, 0.14, yellow, false);
    line(width / 2 + 0.18, 0.14, yellow, false);
    line(6.5, 0.12, white, true);
    line(13.5, 0.12, white, true);
    line(3, 0.14, white, false);
    line(17, 0.14, white, false);
  }
  return toTexture(canvas);
}

export function sandTexture(): Texture {
  const rng = Random.fromString('sand');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#e6d3a3';
  ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, rng, 0.08, 3);
  return toTexture(canvas);
}

export function concreteTexture(): Texture {
  const rng = Random.fromString('concrete');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, rng, 0.07, 4);
  // Faint slab joints every 128 px (= 4 m at uvScale 8).
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 126, 256, 3);
  ctx.fillRect(126, 0, 3, 256);
  // Hairline wear, pores and subtle discoloration around slab joints.
  for (let i = 0; i < 36; i++) {
    const x = rng.range(0, 256), y = rng.range(0, 256);
    ctx.strokeStyle = 'rgba(75,75,72,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-12, 12), y + rng.range(-8, 8)); ctx.stroke();
  }
  return toTexture(canvas);
}

export function grassTexture(): Texture {
  const rng = Random.fromString('grass');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, rng, 0.12, 6);
  // Tiny grass blades and dry seed heads, kept in a tileable procedural atlas.
  for (let i = 0; i < 420; i++) {
    const x = rng.range(0, 256), y = rng.range(0, 256);
    ctx.strokeStyle = rng.chance(0.5) ? 'rgba(45,82,30,0.18)' : 'rgba(190,178,105,0.14)';
    ctx.lineWidth = rng.range(0.5, 1.2);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-2, 2), y - rng.range(2, 8)); ctx.stroke();
  }
  return toTexture(canvas);
}

export function plankTexture(): Texture {
  const rng = Random.fromString('planks');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#a57a4e';
  ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, rng, 0.1, 4);
  ctx.fillStyle = 'rgba(40,25,10,0.5)';
  for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 2);
  return toTexture(canvas);
}

export interface SignAtlas {
  texture: Texture;
  /** UV rect [u0, v0, u1, v1] per sign id. */
  rects: Map<string, [number, number, number, number]>;
}

/** One atlas of illuminated store signs (4 columns × 8 rows of 512×128 px tiles). */
export function signAtlas(entries: { id: string; text: string; color: number; bg?: number }[]): SignAtlas {
  const cols = 4;
  const rows = 8;
  const tw = 512;
  const th = 128;
  const { canvas, ctx } = makeCanvas(cols * tw, rows * th);
  ctx.fillStyle = '#101010';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rects = new Map<string, [number, number, number, number]>();
  entries.slice(0, cols * rows).forEach((e, i) => {
    const cx = (i % cols) * tw;
    const cy = Math.floor(i / cols) * th;
    const color = `#${e.color.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = e.bg !== undefined ? `#${e.bg.toString(16).padStart(6, '0')}` : '#15151a';
    ctx.fillRect(cx + 2, cy + 2, tw - 4, th - 4);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(cx + 10, cy + 10, tw - 20, th - 20);
    ctx.font = `bold ${e.text.length > 14 ? 52 : 68}px Impact, "Arial Narrow", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.fillText(e.text.toUpperCase(), cx + tw / 2, cy + th / 2 + 4, tw - 40);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55;
    ctx.fillText(e.text.toUpperCase(), cx + tw / 2, cy + th / 2 + 4, tw - 40);
    ctx.globalAlpha = 1;
    // Flip v so that v0 is the bottom of the tile in GL coordinates.
    const v1 = 1 - cy / canvas.height;
    const v0 = 1 - (cy + th) / canvas.height;
    rects.set(e.id, [cx / canvas.width, v0, (cx + tw) / canvas.width, v1]);
  });
  const texture = toTexture(canvas, false);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  return { texture, rects };
}

/** Small 4×4 white noise texture used to break up flat water/ground shading. */
export function tinyNoiseTexture(): Texture {
  const rng = Random.fromString('tiny');
  const { canvas, ctx } = makeCanvas(64, 64);
  noise(ctx, 64, 64, rng, 1, 2);
  const tex = toTexture(canvas, true, false);
  tex.magFilter = NearestFilter;
  return tex;
}


export interface SurfaceMaps {
  normalMap: Texture;
  roughnessMap: Texture;
}

/**
 * Generates tileable micro-relief and roughness maps for the city's PBR surfaces.
 * A seeded height field keeps every run deterministic and avoids external textures.
 */
export function surfaceMaps(seed: string, baseRoughness = 0.82): SurfaceMaps {
  const size = 512;
  const rng = Random.fromString(`surface:${seed}`);
  const gridSize = 64;
  const heightField = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < heightField.length; i++) heightField[i] = rng.range(-1, 1);
  const sample = (x: number, y: number): number => {
    const gx = ((x % gridSize) + gridSize) % gridSize;
    const gy = ((y % gridSize) + gridSize) % gridSize;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const x1 = (x0 + 1) % gridSize, y1 = (y0 + 1) % gridSize;
    const fx = gx - x0, fy = gy - y0;
    const a = heightField[y0 * gridSize + x0] * (1 - fx) + heightField[y0 * gridSize + x1] * fx;
    const b = heightField[y1 * gridSize + x0] * (1 - fx) + heightField[y1 * gridSize + x1] * fx;
    return a * (1 - fy) + b * fy;
  };
  const { canvas: normalCanvas, ctx: normalCtx } = makeCanvas(size, size);
  const { canvas: roughCanvas, ctx: roughCtx } = makeCanvas(size, size);
  const normalData = normalCtx.createImageData(size, size);
  const roughData = roughCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const gx = x / (size / gridSize);
      const gy = y / (size / gridSize);
      const dx = (sample(gx + 0.16, gy) - sample(gx - 0.16, gy)) * 2.8;
      const dy = (sample(gx, gy + 0.16) - sample(gx, gy - 0.16)) * 2.8;
      const invLength = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      normalData.data[i] = Math.round(((-dx * invLength) * 0.5 + 0.5) * 255);
      normalData.data[i + 1] = Math.round(((-dy * invLength) * 0.5 + 0.5) * 255);
      normalData.data[i + 2] = Math.round((invLength * 0.5 + 0.5) * 255);
      normalData.data[i + 3] = 255;
      const grain = sample(gx * 0.72, gy * 0.72);
      const rough = Math.max(0, Math.min(1, baseRoughness + grain * 0.075));
      const rv = Math.round(rough * 255);
      roughData.data[i] = rv;
      roughData.data[i + 1] = rv;
      roughData.data[i + 2] = rv;
      roughData.data[i + 3] = 255;
    }
  }
  normalCtx.putImageData(normalData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  return {
    normalMap: toTexture(normalCanvas, true, false),
    roughnessMap: toTexture(roughCanvas, true, false),
  };
}
