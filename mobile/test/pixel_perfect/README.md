# Comparaison avec Figma

Chaque écran est rendu par `flutter test` au format du frame (393 × 852, 2x), puis comparé à l'image Figma avec pixelmatch. L'application est native : Playwright ne peut pas la capturer.

```bash
cd mobile
../scripts/pixel-diff/run.sh search 05 06a 06b   # <suite> <écrans>
node ../scripts/pixel-diff/compare.mjs <dossier> 05-explorer   # Figma | app | écarts
node ../scripts/pixel-diff/bands.mjs 05-explorer               # où sont les écarts
```

- Limite : 1 % de pixels différents (seuil 0,1). L'antialiasing du texte est mesuré à part.
- `reference/` : exports Figma en 2x. `photos/` et `chrome/` : contenu des maquettes et barres système.
- Captures et écarts : `build/pixel_perfect/`.

## Résultats au 30 décembre 2026

| Écran | Pixels différents | Écart principal |
|---|---|---|
| 01 Démarrage | 0,01 % | |
| 02 Bienvenue | 0,12 % | |
| 03 Connexion numéro | 0,31 % | |
| 04 Connexion code | 0,39 % | |
| 05 Explorer | 0,14 % | |
| 06a Résultats liste | **1,04 %** | étiquette « Propriétaire vérifié », 0,75 % (D-088) |
| 06b Résultats carte | 0,85 % | mention OpenStreetMap, 0,66 % (D-090) |

Les autres écrans ne sont pas mesurés : leurs données Figma n'ont pas encore été récupérées.
