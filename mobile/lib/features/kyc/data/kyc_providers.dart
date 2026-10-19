import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/kyc_repository.dart';
import 'api_kyc_repository.dart';

final kycRepositoryProvider = Provider<KycRepository>(
  (ref) => ApiKycRepository(dio: ref.watch(dioProvider)),
);
