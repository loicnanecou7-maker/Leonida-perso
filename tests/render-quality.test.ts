import { describe, expect, it } from 'vitest';
import { clampMobilePixelRatio, maxRenderPixelRatio, MOBILE_MAX_PIXEL_RATIO, MOBILE_MIN_PIXEL_RATIO } from '../src/core/renderQuality';

describe('mobile render quality', () => {
  it('caps touch rendering for high-density phone screens', () => {
    expect(maxRenderPixelRatio(3, true)).toBe(MOBILE_MAX_PIXEL_RATIO);
  });

  it('keeps desktop resolution policy separate from touch policy', () => {
    expect(maxRenderPixelRatio(3, false, 2)).toBe(2);
  });

  it('falls back safely when the device pixel ratio is invalid', () => {
    expect(maxRenderPixelRatio(0, true)).toBe(1);
    expect(maxRenderPixelRatio(Number.NaN, true)).toBe(1);
  });

  it('clamps adaptive resolution to the supported mobile range', () => {
    expect(clampMobilePixelRatio(0.2, 2)).toBe(MOBILE_MIN_PIXEL_RATIO);
    expect(clampMobilePixelRatio(1.8, 2)).toBe(MOBILE_MAX_PIXEL_RATIO);
  });

  it('never returns below the upper bound on low-DPR devices', () => {
    expect(clampMobilePixelRatio(0.4, 0.6)).toBe(0.6);
  });
});
