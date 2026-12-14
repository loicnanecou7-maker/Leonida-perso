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
    "$PRESET"
  grep -q 'com.leonida.offline' "$PRESET"
fi

# Download and install the detailed, CC0 PBR environment assets before Godot imports the project.
bash "$ROOT/tools/fetch-visual-assets.sh"
bash "$ROOT/tools/apply-visual-overhaul.sh"

echo "LEONIDA : monde ouvert sélectionné, identité Android préparée et direction artistique réaliste appliquée."
