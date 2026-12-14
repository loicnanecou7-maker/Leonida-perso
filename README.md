# LEONIDA

LEONIDA is an independent browser-based open-world prototype built with Three.js and Rapier. It uses procedural, original low-poly assets; it does not contain Rockstar game files or proprietary GTA assets.

## Play the browser build

The GitHub Pages deployment is built from the `mobile-touch-controls` branch:

**https://loicnanecou7-maker.github.io/Leonida-perso/**

Open the link in Chrome. On supported phones, the build includes an on-screen movement stick, camera swipe zone and action buttons. Desktop keyboard/mouse controls remain available.

The visual style is currently a procedural low-poly prototype, not photorealistic GTA graphics. This browser build is the correct starting point for testing on your phone before considering an Android package.

## Build and verification

```bash
npm ci
npm test
npm run build
npm run smoke
```

GitHub Actions runs tests, creates the production build, launches Chromium for a runtime smoke test (including a mobile viewport), then deploys the site to GitHub Pages. Check [workflow runs](https://github.com/loicnanecou7-maker/Leonida-perso/actions) for the latest result.

## Current limitations

- The world and assets are procedural and stylized; realistic licensed 3D models, textures and animations have not yet been integrated.
- The mobile controls are implemented, but actual hands-on testing on the target Xiaomi phone is still required.
- The current web build is not an Android APK. An APK wrapper/conversion can be attempted after the Chrome version is tested and its mobile behavior is stable.
- This is an independent fan-made prototype, not affiliated with Rockstar Games or Take-Two Interactive.

## License

Code is released under the MIT License in `LICENSE`.
