#!/usr/bin/env bash
# Génère mobile/lib/core/push/firebase_options.dart depuis google-services.json et
# GoogleService-Info.plist (console Firebase, apps app.wayicar.wayicar), posés à la racine du dépôt.
# Usage : scripts/firebase-options.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
android="$root/google-services.json"
ios="$root/GoogleService-Info.plist"
out="$root/mobile/lib/core/push/firebase_options.dart"
package="app.wayicar.wayicar"

plist() { plutil -extract "$1" raw "$ios"; }
[ "$(plist BUNDLE_ID)" = "$package" ] || { echo "GoogleService-Info.plist vise $(plist BUNDLE_ID), pas $package" >&2; exit 1; }

read -r a_app a_key a_sender a_project a_bucket < <(python3 - "$android" "$package" <<'PY'
import json, sys
config = json.load(open(sys.argv[1]))
client = next((c for c in config["client"] if c["client_info"]["android_client_info"]["package_name"] == sys.argv[2]), None)
if client is None:
    sys.exit(f"google-services.json ne contient pas d'app {sys.argv[2]}")
info = config["project_info"]
print(client["client_info"]["mobilesdk_app_id"], client["api_key"][0]["current_key"],
      info["project_number"], info["project_id"], info.get("storage_bucket", ""))
PY
)

cat > "$out" <<DART
// Généré par scripts/firebase-options.sh : ne pas modifier à la main.
// Identifiants publics des applis Firebase (pas des secrets), projet $a_project.
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

FirebaseOptions? firebaseOptionsFor(TargetPlatform platform) => switch (platform) {
      TargetPlatform.android => const FirebaseOptions(
          apiKey: '$a_key',
          appId: '$a_app',
          messagingSenderId: '$a_sender',
          projectId: '$a_project',
          storageBucket: '$a_bucket',
        ),
      TargetPlatform.iOS => const FirebaseOptions(
          apiKey: '$(plist API_KEY)',
          appId: '$(plist GOOGLE_APP_ID)',
          messagingSenderId: '$(plist GCM_SENDER_ID)',
          projectId: '$(plist PROJECT_ID)',
          storageBucket: '$(plist STORAGE_BUCKET)',
          iosBundleId: '$(plist BUNDLE_ID)',
        ),
      _ => null,
    };
DART
echo "Écrit : $out"
