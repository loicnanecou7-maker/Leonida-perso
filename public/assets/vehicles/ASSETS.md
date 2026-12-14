# Third-party 3D assets

## Spectral GT RS sports car
- Source: https://github.com/JaronKBragg7337/spectral-gt-rs
- License: CC0 1.0 Universal (public domain dedication; no attribution required).
- Original source GLB: `spectral-gt-rs.glb`, 4,688,844 bytes, embedded materials and four animation clips.
- Runtime model: `spectral-gt-rs-mobile.glb`, generated reproducibly by `scripts/optimize-sports-car.mjs` with geometry simplification, static-mesh joining and 1024px WebP textures.
- Authored in meters; source vehicle front aligned to +X.
- Integrated for the player-controlled `sports` archetype. The runtime converts +X-forward to LEONIDA's +Z-forward frame, normalizes the model to the physics archetype dimensions, grounds it, plays the door clips on entry and rotates the tire nodes with wheel spin.
- Only the player's sports car uses this detailed model; parked and traffic vehicles retain the batched procedural renderer to protect mobile performance. If the GLB fails to load, the procedural renderer remains available.
