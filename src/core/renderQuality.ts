/** Pixel-ratio policy shared by renderer setup, viewport changes and quality scaling. */
export const MOBILE_MAX_PIXEL_RATIO = 1.35;
export const MOBILE_MIN_PIXEL_RATIO = 0.8;

export function maxRenderPixelRatio(devicePixelRatio: number, touchDevice: boolean, desktopMax = 2): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, touchDevice ? MOBILE_MAX_PIXEL_RATIO : desktopMax);
}

export function clampMobilePixelRatio(value: number, devicePixelRatio: number): number {
  const upper = maxRenderPixelRatio(devicePixelRatio, true);
  const finite = Number.isFinite(value) ? value : upper;
  return Math.max(Math.min(MOBILE_MIN_PIXEL_RATIO, upper), Math.min(upper, finite));
}
