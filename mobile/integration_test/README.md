# Parcours sur appareil (simulateur iOS, émulateur Android)

Chaque parcours utilisateur des modules MFC-01 à MFC-16 se joue sur un vrai périphérique virtuel. Le test tape sur les écrans par leurs textes, contre l'API locale complète.

## Lancer

```bash
docker compose up -d                       # racine du dépôt
cd api
pnpm device:server                         # API :3000 + contrôle :3100, base wayicar_device (ADB=<chemin> si adb hors du PATH)
# iOS : DEVICE_PUBLIC_BASE_URL=http://127.0.0.1:3000 pnpm device:server

cd mobile
# Simulateur iOS
flutter test integration_test/app_test.dart -d <id simulateur> --dart-define=API_BASE_URL=http://127.0.0.1:3000
# Émulateur Android (10.0.2.2 = le Mac vu de l'émulateur)
flutter test integration_test/app_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000
# Un seul parcours
flutter test integration_test/app_test.dart -d <appareil> --plain-name 'MFC-05' --dart-define=...
```

## Principe

- `api/test/device/server.ts` démarre l'application Nest réelle avec l'horloge pilotable et les messages enregistrés des tests e2e. Le serveur de contrôle (`control-server.ts`, port 3100) fournit ce que l'application ne peut pas faire elle-même :
  - lire un OTP ;
  - préparer les autres acteurs (`/fixtures/*`) ;
  - jouer l'administrateur (`/admin/*`) ;
  - avancer l'horloge.
- Ce serveur n'existe que dans `test/` : l'API de production n'expose aucune de ces routes.
- Chaque test repart d'une base vide (`/reset`) et d'une application sans session ni cache (`launchFreshApp`).
- Seuls l'appareil photo et la galerie de l'OS sont simulés (`FakeCamera`), parce qu'un test Flutter ne peut pas les piloter. La copie, la compression et l'envoi des photos restent réels.
- Un seul point d'entrée (`app_test.dart`) : l'application n'est compilée qu'une fois pour tous les parcours.

Le serveur de test écoute sur 127.0.0.1 : viser `127.0.0.1` et non `localhost` sur iOS, car `localhost` peut tomber sur `pnpm start:dev` (IPv6) s’il tourne en même temps.

## Clavier des appareils virtuels

- **Émulateur Android :** le Gboard de l'émulateur peut remplacer le clavier par la saisie manuscrite au stylet (une barre flottante : effacer, tabulation, emoji) dans tous les champs non masqués, même pour un tap au doigt. Les tests le coupent eux-mêmes. À la main : `adb shell settings put secure stylus_handwriting_enabled 0`. Les AVD doivent aussi avoir `hw.keyboard=no`.
- **Simulateur iOS :** décocher I/O > Keyboard > Connect Hardware Keyboard (⌘⇧K). Le réglage vaut pour chaque simulateur séparément.
- **Tests de clavier :** sur Android, ils touchent le champ par un vrai tap système (`/android/tap`), qui passe par le clavier et la saisie au stylet. Un tap simulé dans Flutter ne passe pas par là.
