#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CITY="$ROOT/engine/NightDrop/scripts/city.gd"
test -f "$CITY" || { echo "city.gd introuvable" >&2; exit 1; }

if ! grep -q "LEONIDA_REALISTIC_VISUAL_OVERHAUL" "$CITY"; then
tmp="$(mktemp)"
awk '
/^func _city_block\(/ {
  print "func _city_block(i: int, j: int) -> void:"
  print "\tvar x0 := ave_xs[i] + 13.8"
  print "\tvar x1 := ave_xs[i + 1] - 13.8"
  print "\tvar z0 := st_zs[j] + 12.4"
  print "\tvar z1 := st_zs[j + 1] - 12.4"
  print "\tvar style := _block_style(i, j)"
  print "\tvar h := _block_height(i, j)"
  print "\t# LEONIDA_REALISTIC_VISUAL_OVERHAUL: one detailed imported building per city lot."
  print "\t_building(Vector3((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5), Vector3(x1 - x0, h, z1 - z0), style)"
  skip=1
  next
}
/^func _block_style\(/ { skip=0 }
skip { next }
/^func _building\(/ {
  print "func _building(pos: Vector3, size: Vector3, style: String, is_drop := false) -> void:"
  print "\tvar asset_path := \"res://assets/leonida_visuals/realistic-city-building.glb\""
  print "\tvar source_size := Vector3(1.2925, 1.8759, 1.1491)"
  print "\tif size.y >= 52.0:"
  print "\t\tasset_path = \"res://assets/leonida_visuals/glass-skyscraper-tower.glb\""
  print "\t\tsource_size = Vector3(0.4749, 1.8906, 0.4805)"
  print "\telif style == \"office\":"
  print "\t\tasset_path = \"res://assets/leonida_visuals/modern-office-skyscraper.glb\""
  print "\t\tsource_size = Vector3(0.7564, 1.8975, 0.7661)"
  print "\telif style == \"warehouse\":"
  print "\t\tasset_path = \"res://assets/leonida_visuals/modern-commercial-building.glb\""
  print "\t\tsource_size = Vector3(1.6957, 1.8868, 1.0507)"
  print "\telif size.y <= 30.0:"
  print "\t\tasset_path = \"res://assets/leonida_visuals/modern-apartment-building.glb\""
  print "\t\tsource_size = Vector3(1.398, 1.9042, 1.1051)"
  print "\tvar packed := load(asset_path) as PackedScene"
  print "\tif packed == null:"
  print "\t\tpush_error(\"LEONIDA : modèle architectural manquant : %s\" % asset_path)"
  print "\t\treturn"
  print "\tvar visual := packed.instantiate() as Node3D"
  print "\tif visual == null:"
  print "\t\tpush_error(\"LEONIDA : impossible d'instancier : %s\" % asset_path)"
  print "\t\treturn"
  print "\tvar fit := minf(size.x / source_size.x, size.z / source_size.z)"
  print "\tfit = maxf(0.1, fit * 0.96)"
  print "\tvisual.scale = Vector3.ONE * fit"
  print "\tvar visual_height := source_size.y * fit"
  print "\tvisual.position = pos + Vector3(0, visual_height * 0.5, 0)"
  print "\tvisual.name = \"LEONIDA_RealisticBuilding\""
  print "\tfor node in visual.find_children(\"*\", \"GeometryInstance3D\", true, false):"
  print "\t\tvar geometry := node as GeometryInstance3D"
  print "\t\tgeometry.visibility_range_end = 230.0"
  print "\t\tgeometry.visibility_range_end_margin = 35.0"
  print "\t\tgeometry.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF"
  print "\tadd_child(visual)"
  print "\tvar body := StaticBody3D.new()"
  print "\tbody.position = pos + Vector3(0, visual_height * 0.5, 0)"
  print "\tbody.collision_layer = 1"
  print "\tbody.collision_mask = 0"
  print "\tvar collision := CollisionShape3D.new()"
  print "\tvar shape := BoxShape3D.new()"
  print "\tshape.size = Vector3(size.x, visual_height, size.z)"
  print "\tcollision.shape = shape"
  print "\tbody.add_child(collision)"
  print "\tadd_child(body)"
  print "\tif is_drop or size.y > 50.0:"
  print "\t\t_neon_sign(pos + Vector3(0, visual_height + 2.0, size.z * 0.5), \"LEONIDA\")"
  print ""
  print "# LEONIDA_REALISTIC_VISUAL_OVERHAUL"
  skip=1
  next
}
/^func _facade_mat\(/ { skip=0 }
/^func _tree\(/ {
  print "func _tree(pos: Vector3) -> void:"
  print "\tvar use_cluster := _h01(int(pos.x), int(pos.z), 77) > 0.84"
  print "\tvar asset_path := \"res://assets/leonida_visuals/palm-tree.glb\""
  print "\tvar source_height := 1.9045"
  print "\tif use_cluster:"
  print "\t\tasset_path = \"res://assets/leonida_visuals/palm-tree-cluster.glb\""
  print "\t\tsource_height = 1.857"
  print "\telif _h01(int(pos.x), int(pos.z), 78) > 0.48:"
  print "\t\tasset_path = \"res://assets/leonida_visuals/coconut-palm-tree.glb\""
  print "\t\tsource_height = 1.8854"
  print "\tvar packed := load(asset_path) as PackedScene"
  print "\tif packed == null:"
  print "\t\tpush_error(\"LEONIDA : palmier manquant : %s\" % asset_path)"
  print "\t\treturn"
  print "\tvar palm := packed.instantiate() as Node3D"
  print "\tif palm == null:"
  print "\t\treturn"
  print "\tvar scale_factor := 5.8 / source_height"
  print "\tpalm.scale = Vector3.ONE * scale_factor"
  print "\tpalm.position = pos + Vector3(0, 2.9, 0)"
  print "\tpalm.name = \"LEONIDA_RealisticPalm\""
  print "\tfor node in palm.find_children(\"*\", \"GeometryInstance3D\", true, false):"
  print "\t\tvar geometry := node as GeometryInstance3D"
  print "\t\tgeometry.visibility_range_end = 125.0"
  print "\t\tgeometry.visibility_range_end_margin = 20.0"
  print "\t\tgeometry.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF"
  print "\tadd_child(palm)"
  print ""
  print "# LEONIDA_REALISTIC_VISUAL_OVERHAUL"
  skip=1
  next
}
/^func _crate\(/ { skip=0 }
skip { next }
{ print }
' "$CITY" > "$tmp"

if ! grep -q "LEONIDA_REALISTIC_VISUAL_OVERHAUL" "$tmp"; then
  echo "Le patch visuel n'a pas trouvé les fonctions attendues." >&2
  rm -f "$tmp"
  exit 1
fi
mv "$tmp" "$CITY"
fi

MODELS="$ROOT/engine/NightDrop/scripts/models.gd"
test -f "$MODELS" || { echo "models.gd introuvable" >&2; exit 1; }
if ! grep -q "LEONIDA_REALISTIC_NPCS" "$MODELS"; then
  tmp_models="$(mktemp)"
  awk '
  /^static func instance_person\(/ {
    print "static func instance_person(skin_path: String) -> Dictionary:"
    print "\tif skin_path == officer_skin():"
    print "\t\treturn _instance_kenney_person(skin_path)"
    print "\tvar real_path := REAL_WOMAN if randi() % 2 == 0 else REAL_MAN"
    print "\treturn _instance_real_person(real_path)"
    print "\t# LEONIDA_REALISTIC_NPCS"
    print ""
    skip=1
    next
  }
  /^static func play_move\(/ { skip=0 }
  skip { next }
  { print }
  ' "$MODELS" > "$tmp_models"
  if ! grep -q "LEONIDA_REALISTIC_NPCS" "$tmp_models"; then
    echo "Le remplacement des personnages n'a pas trouvé la fonction attendue." >&2
    rm -f "$tmp_models"
    exit 1
  fi
  mv "$tmp_models" "$MODELS"
fi

grep -q '^func _city_block' "$CITY"
grep -q 'LEONIDA_RealisticBuilding' "$CITY"
grep -q 'LEONIDA_RealisticPalm' "$CITY"
grep -q 'LEONIDA_REALISTIC_NPCS' "$MODELS"
echo "LEONIDA : bâtiments, palmiers et civils réalistes intégrés."
