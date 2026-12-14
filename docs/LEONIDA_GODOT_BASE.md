# LEONIDA — fondation monde ouvert hors ligne

Cette branche prépare une version Android native de LEONIDA en réutilisant le prototype open source Night Drop / GTA-mini comme base technique.

## Source intégrée

- Dépôt : https://github.com/alexbieber/GTA-mini
- Révision épinglée : cfb1f29586886704f44293ff196567bb53e6164d
- Code : MIT (conserver le fichier LICENSE et les notices de copyright).
- Modèles/ressources : consulter impérativement assets/CREDITS.txt et les licences individuelles. Les modèles Quaternius et les avions OpenGameArt sont indiqués CC0 dans le dépôt; les HDRI/PBR Poly Haven sont CC0.

Le dépôt source contient déjà un monde ouvert Godot avec caméra troisième personne, personnage animé, voitures conduisibles, circulation, piétons, police, missions, cycle jour/nuit, port/eau, base militaire, avion AN-2 pilotable et commandes tactiles. La scène du monde ouvert est scenes/main.tscn.

## Important : état réel du dépôt source

Le dépôt amont a depuis changé sa scène de démarrage vers un menu de modes compétitifs. Le monde ouvert historique reste présent mais est archivé et doit être explicitement sélectionné. Le dossier Unity mobile est incomplet (scènes Unity non fournies dans le dépôt; dossiers de scènes vides), donc cette intégration utilise Godot, pas la piste Unity.

Le monde ouvert n'est pas encore optimisé pour téléphone : les mesures publiées par l'auteur indiquent environ 9 427 nœuds et 505 MiB de mémoire statique pour son chargement initial sur son poste de test. Il faudra réduire la densité active, ajouter du streaming/LOD et tester sur le Xiaomi avant de parler de version finale.

## Préparation locale

Le sous-module est épinglé à la révision vérifiée ci-dessus. Après clonage avec les sous-modules, exécuter :

```sh
git submodule update --init --recursive
bash tools/prepare-godot-base.sh
```

Le script de préparation sélectionne scenes/main.tscn comme scène de démarrage, renomme le jeu LEONIDA et change l'identifiant Android. Il ne modifie pas le dépôt amont; les changements s'appliquent uniquement à la copie de travail du sous-module.

## Direction artistique LEONIDA

Les images de référence vues dans la conversation sont des références visuelles, pas des fichiers 3D réutilisables. Le but est de créer une ville originale de côte tropicale inspirée de l'ambiance de Flex City : skyline dense, quartiers résidentiels et commerciaux, port, plages, palmiers, routes, garages, circulation et avions visibles dans le ciel.

Les palmiers et éléments tropicaux seront ajoutés à partir de packs CC0 vérifiés, notamment Quaternius 150+ LowPoly Nature Models (CC0). Les bâtiments, voitures et personnages doivent rester sous licences compatibles et leurs crédits seront consignés dans le jeu.

## Premier remplacement visuel réalisé dans la branche

Le pipeline `tools/fetch-visual-assets.sh` récupère huit modèles GLB publiés sous CC0 1.0 : trois palmiers tropicaux, deux tours vitrées, un immeuble résidentiel, un bâtiment commercial et un immeuble urbain réaliste. `tools/apply-visual-overhaul.sh` remplace les bâtiments visibles en boîtes et les arbres sphériques par ces modèles, en conservant des collisions invisibles séparées et des distances d'affichage limitées. Les détails et licences sont consignés dans `docs/ART_DIRECTION.md` et dans le fichier de crédits livré avec les assets.

Ce premier lot ne remplace pas encore tous les éléments provisoires : les commerces, hangars, accessoires, personnages et certains véhicules doivent encore recevoir des modèles détaillés. Les GLB statiques n'ajoutent pas automatiquement des animations, portes ou intérieurs jouables.

## Étapes obligatoires avant une livraison

1. Restaurer la scène monde ouvert comme démarrage et vérifier le lancement Godot.
2. Corriger/adapter les commandes tactiles (déplacement, caméra, entrer/sortir, accélérer/freiner, interaction, avion).
3. Optimiser le monde pour mobile : LOD, culling, streaming par quartiers, limites d'agents actifs et réglages graphiques.
4. Ajouter les quartiers tropicaux, palmiers, commerces et circulation visuelle.
5. Tester automatiquement les déplacements, véhicules, PNJ, police et avion.
6. Produire un APK Android de test par GitHub Actions.
7. Faire tester l'APK sur appareil réel avant toute déclaration de compatibilité.

## Ce qui n'est pas promis à ce stade

Ce commit n'est pas un jeu final ni un APK. Il met en place une base légale et une méthode de préparation. Il ne contient pas la carte propriétaire de Flex City et ne prétend pas reproduire exactement ses fichiers, textures ou bâtiments.

## Construction automatisée

Le workflow .github/workflows/build-leonida-android.yml utilise l'image CI barichello/godot-ci:4.7.2, qui fournit Godot, les modèles d'export et les outils Android. Il effectue l'import, un smoke test headless de la scène monde ouvert, puis tente de produire un APK debug téléchargeable comme artefact GitHub Actions. Un APK n'est considéré comme disponible qu'après un run réussi et un artefact vérifié.
