# LEONIDA

LEONIDA is being migrated from the previous browser-based prototype to the open-source **SanAndreasUnity** Unity game engine.

## Current migration layout

- `engine/SanAndreasUnity` is a Git submodule pinned to the upstream `dev` revision.
- The previous browser prototype remains in the repository root and is preserved for reference; it is not the new game engine.
- The upstream engine source is licensed under MIT. Its copyright and license notices must be retained.

## Important runtime requirement

SanAndreasUnity does **not** distribute the original Grand Theft Auto: San Andreas game data. To run the complete game, you must own a legitimate copy and provide its game files to the application as described by the upstream project. This repository does not contain Rockstar game assets.

## Get the Unity project

Clone with submodules enabled:

```bash
git clone --recurse-submodules https://github.com/loicnanecou7-maker/Leonida-perso.git
cd Leonida-perso
```

If you already cloned the repository:

```bash
git submodule update --init --recursive
```

Open `engine/SanAndreasUnity` in Unity **2020.3.26 or newer**, then open the startup scene at `Assets/Scenes/Startup.unity`.

The upstream source includes a mobile touch-input implementation (`Assets/Scripts/UI/TouchInput.cs`). This confirms that touch controls exist in the source; it does **not** yet prove that the current project has been configured, built, and tested correctly on the LEONIDA target phone.

For Android, follow the upstream [Android setup guide](https://github.com/in0finite/SanAndreasUnity/wiki/Running-on-Android). Android build support must be installed in Unity. A successful GitHub source import is not, by itself, a compiled or tested Android APK.

## Upstream project

- Source: https://github.com/in0finite/SanAndreasUnity
- Android guide: https://github.com/in0finite/SanAndreasUnity/wiki/Running-on-Android
- Upstream license: MIT (see the upstream `LICENSE` file).

## Migration status

The Unity engine is linked as a pinned Git submodule. Its own nested dependencies are included when cloning with `--recurse-submodules`. The previous browser prototype remains preserved.

Still not completed or verified: LEONIDA-specific branding and gameplay changes, Android build configuration, an installable APK, and a real-device test. The complete GTA game world also requires legitimate game data supplied by the user; those proprietary files are not included in this repository.
