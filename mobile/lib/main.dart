import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive_ce_flutter/hive_ce_flutter.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';

import 'app.dart';
import 'core/storage/token_storage.dart';
import 'features/auth/presentation/session_controller.dart';
import 'features/bookings/data/booking_local_store.dart';
import 'features/contracts/data/contracts_providers.dart';
import 'features/inspections/data/inspection_local_store.dart';
import 'features/kyc/data/kyc_local_store.dart';
import 'features/messaging/data/messaging_data_providers.dart';
import 'features/notifications/data/firebase_push_messaging.dart';
import 'features/notifications/data/notifications_providers.dart';
import 'features/notifications/domain/push_messaging.dart';
import 'features/payments/data/payments_local_store.dart';
import 'features/search/data/search_local_store.dart';
import 'features/startup/presentation/startup_screen.dart';
import 'features/vehicles/data/vehicle_local_store.dart';
import 'shared/data/offline_copy_store.dart';
import 'shared/data/user_cache.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const StartupApp());

  Intl.defaultLocale = 'fr_FR';
  await initializeDateFormatting('fr_FR');
  await initializeDateFormatting('fr');

  // Hors de Documents : iOS partage ce dossier dans l'app Fichiers (PDF de contrats).
  // Sur le web, Hive stocke dans IndexedDB : pas de dossier.
  if (!kIsWeb) Hive.init((await getApplicationSupportDirectory()).path);
  final userBox = await Hive.openBox<String>(HiveUserCache.boxName);
  final kycBox = await Hive.openBox<String>(HiveKycLocalStore.boxName);
  final vehicleBox = await Hive.openBox<String>(HiveVehicleLocalStore.boxName);
  final searchBox = await Hive.openBox<String>(HiveSearchLocalStore.boxName);
  final bookingBox = await Hive.openBox<String>(HiveBookingLocalStore.boxName);
  final paymentsBox = await Hive.openBox<String>(paymentsBoxName);
  final contractsBox = await Hive.openBox<String>(contractsBoxName);
  final notificationsBox = await Hive.openBox<String>(notificationsBoxName);
  final messagingBox = await Hive.openBox<String>(messagingBoxName);
  final inspectionsBox = await Hive.openBox<String>(HiveInspectionLocalStore.boxName);
  final tokens = SecureTokenStorage(const FlutterSecureStorage());
  final hasSession = await tokens.readRefreshToken() != null;
  final push = await startPushMessaging();

  runApp(ProviderScope(
    overrides: [
      tokenStorageProvider.overrideWithValue(tokens),
      userCacheProvider.overrideWithValue(HiveUserCache(userBox)),
      kycLocalStoreProvider.overrideWithValue(HiveKycLocalStore(kycBox)),
      vehicleLocalStoreProvider.overrideWithValue(HiveVehicleLocalStore(vehicleBox)),
      searchLocalStoreProvider.overrideWithValue(HiveSearchLocalStore(searchBox)),
      bookingLocalStoreProvider.overrideWithValue(HiveBookingLocalStore(bookingBox)),
      paymentsLocalStoreProvider.overrideWithValue(HiveOfflineCopyStore(paymentsBox)),
      contractsLocalStoreProvider.overrideWithValue(HiveOfflineCopyStore(contractsBox)),
      notificationsLocalStoreProvider.overrideWithValue(HiveOfflineCopyStore(notificationsBox)),
      messagingLocalStoreProvider.overrideWithValue(HiveOfflineCopyStore(messagingBox)),
      inspectionLocalStoreProvider.overrideWithValue(HiveInspectionLocalStore(inspectionsBox)),
      pushMessagingProvider.overrideWithValue(push),
      initialSessionProvider.overrideWithValue(
        hasSession ? SessionStatus.authenticated : SessionStatus.unauthenticated,
      ),
    ],
    child: const WayicarApp(),
  ));
}
