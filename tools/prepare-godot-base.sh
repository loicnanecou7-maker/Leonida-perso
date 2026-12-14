#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="$ROOT/engine/NightDrop"
test -f "$PROJECT/project.godot" || { echo "Sous-module NightDrop absent. Lance git submodule update --init --recursive."; exit 1; }
test -f "$PROJECT/scenes/main.tscn" || { echo "Scène monde ouvert introuvable."; exit 1; }
python3 - "$PROJECT" <<'PY'
from pathlib import Path
import re, sys
root = Path(sys.argv[1])
p = root / "project.godot"
s = p.read_text()
s, n1 = re.subn(r'(?m)^config/name=.*$', 'config/name="LEONIDA"', s, count=1)
s, n2 = re.subn(r'(?m)^run/main_scene=.*$', 'run/main_scene="res://scenes/main.tscn"', s, count=1)
if n1 != 1 or n2 != 1:
    raise SystemExit("Impossible de patcher le nom ou la scène principale du projet Godot.")
p.write_text(s)
preset = root / "export_presets.cfg"
if preset.exists():
    s = preset.read_text()
    s = s.replace('export/NightDrop.apk', 'export/LEONIDA.apk')
    s = s.replace('com.nightdrop.game', 'com.leonida.offline')
    s = s.replace('package/name="Night Drop"', 'package/name="LEONIDA"')
    preset.write_text(s)
print("LEONIDA : scène monde ouvert sélectionnée, identité Android préparée.")
PY
