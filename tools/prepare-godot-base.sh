#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="$ROOT/engine/NightDrop"
GODOT_PROJECT="$PROJECT/project.godot"
PRESET="$PROJECT/export_presets.cfg"

test -f "$GODOT_PROJECT" || { echo "Projet Godot absent : $GODOT_PROJECT"; exit 1; }
test -f "$PROJECT/scenes/main.tscn" || { echo "Scène monde ouvert introuvable : scenes/main.tscn"; exit 1; }

# Keep this preparation compatible with the minimal official Godot CI image:
# no Python, package manager or network install is required.
sed -i \
  -e 's|^config/name=.*|config/name="LEONIDA"|' \
  -e 's|^run/main_scene=.*|run/main_scene="res://scenes/main.tscn"|' \
  "$GODOT_PROJECT"

grep -q '^config/name="LEONIDA"$' "$GODOT_PROJECT"
grep -q '^run/main_scene="res://scenes/main.tscn"$' "$GODOT_PROJECT"

if [ -f "$PRESET" ]; then
  sed -i \
    -e 's|export/NightDrop.apk|export/LEONIDA.apk|g' \
    -e 's|com.nightdrop.game|com.leonida.offline|g' \
    -e 's|package/name="Night Drop"|package/name="LEONIDA"|g' \
    -e 's|gradle_build/use_gradle_build=true|gradle_build/use_gradle_build=false|' \
    "$PRESET"
  grep -q 'com.leonida.offline' "$PRESET"
fi

# Fail early if the Android CI image is missing any export prerequisite.
if [[ "${CI:-}" == "true" ]]; then
  : "${JAVA_HOME:?JAVA_HOME must be configured by the Android workflow}"
  test -x "$JAVA_HOME/bin/java"
  command -v sdkmanager >/dev/null
  test -s "$HOME/.local/share/godot/export_templates/4.7.2.stable/android_source.zip"
fi

# Download and install the detailed, CC0 PBR environment assets before Godot imports the project.
bash "$ROOT/tools/fetch-visual-assets.sh"
bash "$ROOT/tools/apply-visual-overhaul.sh"

# Target the modern Vulkan Forward+ renderer and a balanced high-quality lighting profile.
sed -i \
  -e 's|config/features=PackedStringArray("4.7", "GL Compatibility")|config/features=PackedStringArray("4.7", "Forward Plus")|' \
  -e 's|renderer/rendering_method="gl_compatibility"|renderer/rendering_method="forward_plus"|' \
  -e 's|renderer/rendering_method.mobile="gl_compatibility"|renderer/rendering_method.mobile="forward_plus"|' \
  "$GODOT_PROJECT"
sed -i 's|var quality := GraphicsProfile.Quality.LOW|var quality := GraphicsProfile.Quality.MEDIUM|' \
  "$PROJECT/scripts/city.gd" "$PROJECT/scripts/day_night.gd"

grep -q 'renderer/rendering_method="forward_plus"' "$GODOT_PROJECT"
grep -q 'renderer/rendering_method.mobile="forward_plus"' "$GODOT_PROJECT"

echo "LEONIDA : monde ouvert sélectionné, art réaliste et rendu Vulkan Forward+ activés."
