# LEONIDA — integration and verification checklist

## Engine integrated

- Repository: [SanAndreasUnity](https://github.com/in0finite/SanAndreasUnity)
- Pinned upstream revision: `f685c437f48721afc0787f27d22c85d96e8684c7`
- Integration method: Git submodule at `engine/SanAndreasUnity`
- Unity editor version recorded upstream: `2020.3.26f1`
- Startup scene: `Assets/Scenes/Startup.unity`
- Main game scenes also present upstream: `Assets/Scenes/Main.unity` and `Assets/Scenes/Demo.unity`
- Mobile source: `Assets/Scripts/UI/TouchInput.cs` is present and implements on-screen character movement, actions, camera-look dragging, and vehicle controls.
- Upstream project documents Android support and requires the original PC game data to be supplied by the player.

## Why this is a submodule

The complete engine is maintained in its upstream repository and contains its own nested Git submodules (MirrorLite, UnityStandardAssets, NavMeshes, NetworkDiscoveryUnity, and UGameCoreUtilities). Keeping the engine as a pinned submodule preserves its full source history and dependencies without creating a fragile partial copy. Use recursive submodule checkout:

```bash
git submodule update --init --recursive
```

## Required before calling LEONIDA playable

- [ ] Checkout the repository including all recursive submodules.
- [ ] Open the Unity project with Unity 2020.3.26f1 or a compatible version.
- [ ] Resolve/import all Unity packages and confirm there are no compile errors.
- [ ] Supply legally obtained GTA: San Andreas PC game data using the upstream Android instructions.
- [ ] Confirm touch controls are enabled and correctly laid out on the target Android device.
- [ ] Configure Android player settings, package identifier, orientation, graphics and performance limits.
- [ ] Build an Android APK/AAB with Unity Android Build Support.
- [ ] Install and test on the target phone: startup, loading, movement, camera, actions, vehicles, NPCs, memory and thermal performance.

## Important limits

This repository does not contain Rockstar's proprietary game files, maps, textures, models, sounds, animations or trademarks. The engine code is MIT-licensed; that license does not grant rights to redistribute GTA assets. Do not add game files copied from an unlicensed source.

No APK has been produced and no physical Android test has been performed yet. A GitHub submodule pointer is source integration, not proof of a successful build.
