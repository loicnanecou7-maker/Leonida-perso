# LEONIDA — direction artistique définitive

## Règle non négociable

LEONIDA n'utilise pas de direction voxel, Minecraft, blocs cubiques ou arbres-boules comme rendu final. Les volumes cubiques restent autorisés uniquement pour les collisions invisibles, les chaussées simples et les volumes techniques. Les bâtiments et la végétation visibles doivent être des modèles 3D détaillés avec matériaux PBR. Le profil de rendu cible Vulkan Forward+ avec éclairage moyen, ombres et occlusion ambiante ; il sera ajusté après mesure sur téléphone.

## Ambiance visée

Ville originale de côte tropicale américaine : lumière chaude, ciel et horizon marins, plages, port, marina, palmiers, boulevards bordés d'arbres, quartiers résidentiels, commerces, centre d'affaires et skyline vitrée. La ville doit avoir une identité propre et ne pas reprendre les fichiers propriétaires de Flex City, One State ou GTA.

## Premier lot d'assets détaillés

Le script `tools/fetch-visual-assets.sh` télécharge et vérifie huit GLB CC0 1.0 depuis les fiches Mint correspondantes :
- 3 variantes de palmiers tropicaux ;
- 2 tours vitrées ;
- 1 immeuble résidentiel moderne ;
- 1 bâtiment commercial moderne ;
- 1 immeuble urbain réaliste.

Le script `tools/apply-visual-overhaul.sh` remplace les arbres sphériques et les bâtiments en boîtes visibles par ces modèles. Les collisions des bâtiments restent des volumes invisibles séparés. Les modèles architecturaux ont une distance d'affichage limitée pour contenir le coût GPU.

## Systèmes conservés

Les scripts de circulation, conduite, entrée/sortie de véhicules, piétons, police, armes, magasins, missions, avion, sauvegarde et commandes tactiles restent la base fonctionnelle. Le rendu d'un véhicule est séparé de son contrôleur physique : l'amélioration de son modèle ne doit pas casser la conduite. Les civils sont basculés vers les personnages humains réalistes déjà présents dans le pack source, avec conservation du modèle de piéton de secours si l'animation du modèle réaliste est absente.

## Ordre de travail

1. Vérifier l'import Godot et le lancement après l'intégration des GLB.
2. Capturer des vues du monde en journée et de nuit pour contrôler les échelles, les sols et les collisions.
3. Remplacer progressivement les bâtiments civiques, hangars, commerces et accessoires encore provisoires.
4. Mettre à niveau les véhicules avec carrosseries, roues et intérieurs séparés, sans casser les contrôleurs.
5. Mettre à niveau les personnages avec des rigs humains cohérents et animations compatibles.
6. Ajouter l'intérieur jouable des commerces et garages, les portes et les interactions.
7. Optimiser par quartiers, LOD, culling, densité d'agents et budgets mémoire avant les essais sur téléphone.

## Limites honnêtes

Le premier lot améliore réellement les bâtiments et les palmiers, mais ne transforme pas instantanément tous les systèmes en photoréalisme. Les GLB Mint sont des modèles statiques CC0 : ils ne fournissent pas à eux seuls des animations, des portes ouvrantes, des intérieurs jouables ou des contrôleurs de véhicules. Ces comportements doivent être développés séparément. La compatibilité mobile n'est validée qu'après un APK installé et testé sur un appareil réel.
