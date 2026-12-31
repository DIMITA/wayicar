import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/payments_repository.dart';
import '../domain/wallet_repository.dart';
import 'api_payments_repository.dart';
import 'api_wallet_repository.dart';

final paymentsRepositoryProvider = Provider<PaymentsRepository>(
  (ref) => ApiPaymentsRepository(dio: ref.watch(dioProvider)),
);

final walletRepositoryProvider = Provider<WalletRepository>(
  (ref) => ApiWalletRepository(dio: ref.watch(dioProvider)),
);
