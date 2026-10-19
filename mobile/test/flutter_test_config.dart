import 'dart:async';

import 'package:intl/date_symbol_data_local.dart';

/// Mirrors `main`: French date symbols are loaded before anything runs.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  await initializeDateFormatting('fr');
  await testMain();
}
