#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="$ROOT/engine/NightDrop"
DEST="$PROJECT/assets/leonida_visuals"
mkdir -p "$DEST"

download_asset() {
  local name="$1" url="$2" expected="$3"
  local target="$DEST/$name" tmp="$DEST/$name.part"
  if [ -s "$target" ] && [ "$(stat -c%s "$target")" = "$expected" ]; then
    echo "Asset déjà présent : $name"
    return
  fi
  echo "Téléchargement CC0 : $name"
  wget --quiet --show-progress --tries=3 --timeout=60 "$url" -O "$tmp"
  local actual
  actual="$(stat -c%s "$tmp")"
  if [ "$actual" != "$expected" ]; then
    echo "Taille inattendue pour $name : $actual (attendu $expected)" >&2
    rm -f "$tmp"
    exit 1
  fi
  local magic
  magic="$(head -c 4 "$tmp" | od -An -tx1 | tr -d ' \n')"
  if [ "$magic" != "676c5446" ]; then
    echo "Fichier GLB invalide : $name" >&2
    rm -f "$tmp"
    exit 1
  fi
  mv "$tmp" "$target"
}

# Original 3D assets dedicated to CC0 1.0 by Mint. The GLB files include PBR textures.
download_asset "palm-tree.glb" "https://cdn.mint.gg/owned-artifacts/0a2d550bda23727dbfe230ea8859ae7fe8587d850e653f1fe4bcbc9f9b60f25f" "3438356"
download_asset "coconut-palm-tree.glb" "https://cdn.mint.gg/owned-artifacts/8e3682817ae6257ad8068014018cf68763474c16a1012e605f82f0763c232825" "3628664"
download_asset "palm-tree-cluster.glb" "https://cdn.mint.gg/owned-artifacts/6e9e5bc0ced70e23367538c23981420e42e756f7b1775ab4d370ffdc2659e9a" "3218928"
download_asset "glass-skyscraper-tower.glb" "https://cdn.mint.gg/owned-artifacts/344966f3f7e93949ec04f2784ab0794af65a7be9d2b60511ea62427061bbccae" "2577020"
download_asset "modern-office-skyscraper.glb" "https://cdn.mint.gg/owned-artifacts/3813934feb63127fbfd85f8a1fa064a7411cea0307b5ded2b934db55f7f2dc6f" "3288940"
download_asset "modern-apartment-building.glb" "https://cdn.mint.gg/owned-artifacts/6023ae2d514a445951aad8bdb6e796e9c606302a8f38ab305e0a274d6867666a" "2019532"
download_asset "modern-commercial-building.glb" "https://cdn.mint.gg/owned-artifacts/3094f93bea5b77c8ff2e29b1de8067310a795b3e6d4f00b5cfbdd3475c5809e5" "2030808"
download_asset "realistic-city-building.glb" "https://cdn.mint.gg/owned-artifacts/45dece1a5ddba598c2d931ff6c5715c9efe5457bd4642381aed5af4e02e15aed" "2497736"

cat > "$DEST/ASSET_LICENSES.md" <<'EOF'
# LEONIDA visual asset pack

The following GLB models are published by Mint under CC0 1.0 Universal, according to their individual model pages. They may be copied, modified and used commercially without attribution. Keep this file with the assets.

- Palm Tree: https://mint.gg/free-3d-models/palm-tree
- Coconut Palm Tree: https://mint.gg/free-3d-models/coconut-palm-tree
- Palm Tree Cluster: https://mint.gg/free-3d-models/palm-tree-cluster
- Glass Skyscraper Tower: https://mint.gg/free-3d-models/glass-skyscraper-tower
- Modern Office Skyscraper: https://mint.gg/free-3d-models/modern-office-skyscraper
- Modern Apartment Building: https://mint.gg/free-3d-models/modern-apartment-building
- Modern Commercial Building: https://mint.gg/free-3d-models/modern-commercial-building
- Realistic City Building: https://mint.gg/free-3d-models/realistic-city-building

These are visual environment props, not rigged gameplay assets. Vehicle handling, doors, entry/exit and collision remain controlled by LEONIDA gameplay scripts.
EOF

echo "LEONIDA visual pack downloaded and validated."
