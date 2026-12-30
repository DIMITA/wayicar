// Généré par scripts/firebase-options.sh : ne pas modifier à la main.
// Identifiants publics des applis Firebase (pas des secrets), projet carpool-1da16.
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

FirebaseOptions? firebaseOptionsFor(TargetPlatform platform) => switch (platform) {
  TargetPlatform.android => const FirebaseOptions(
    apiKey: 'AIzaSyBJGTDFfCvROWdU1GW3eWlsX4pD9Vs8Kpg',
    appId: '1:536287418678:android:4fec1121ac32f0d8f5bb97',
    messagingSenderId: '536287418678',
    projectId: 'carpool-1da16',
    storageBucket: 'carpool-1da16.firebasestorage.app',
  ),
  TargetPlatform.iOS => const FirebaseOptions(
    apiKey: 'AIzaSyAK9aTe_oh_5ZPfJrTrLbgYUSPwYz3Cux8',
    appId: '1:536287418678:ios:4f4faee68f442be1f5bb97',
    messagingSenderId: '536287418678',
    projectId: 'carpool-1da16',
    storageBucket: 'carpool-1da16.firebasestorage.app',
    iosBundleId: 'app.wayicar.wayicar',
  ),
  _ => null,
};
