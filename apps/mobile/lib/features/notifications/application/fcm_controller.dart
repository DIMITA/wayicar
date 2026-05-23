import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/fcm_repository.dart';

final fcmInitProvider = FutureProvider<void>((ref) async {
  final repo = ref.watch(fcmRepositoryProvider);
  final token = await repo.getToken();
  if (token != null) {
    await repo.registerWithBackend(token);
  }
  FirebaseMessaging.instance.onTokenRefresh.listen((t) async {
    await repo.registerWithBackend(t);
  });
  FirebaseMessaging.onMessage.listen((msg) {
    // foreground notification handling — could show a snackbar via a global Scaffold key
    // Sprint 1 keeps this minimal; visible UX is the native push from background
  });
});
