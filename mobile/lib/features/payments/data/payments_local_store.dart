import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/data/offline_copy_store.dart';

/// Hive box of the payment screens' offline copies.
const paymentsBoxName = 'payments';

/// Overridden in `main` once the Hive box is open.
final paymentsLocalStoreProvider = Provider<OfflineCopyStore>(
  (ref) => throw UnimplementedError('paymentsLocalStoreProvider must be overridden'),
);
