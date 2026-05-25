import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'app.dart';
import 'features/kyc/domain/kyc_draft.dart';
import 'features/listing/domain/listing_draft.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await Hive.initFlutter();
  Hive.registerAdapter(KycDraftAdapter());
  Hive.registerAdapter(ListingDraftAdapter());
  await Hive.openBox<KycDraft>('kyc_draft');
  await Hive.openBox<ListingDraft>('listing_draft');
  runApp(const ProviderScope(child: CarpoolApp()));
}
