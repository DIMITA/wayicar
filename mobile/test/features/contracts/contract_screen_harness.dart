import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../helpers/pump_app.dart';
import '../bookings/booking_fakes.dart';
import '../payments/payment_fakes.dart';
import 'contract_fakes.dart';

/// Everything a contract screen needs: the API, the offline store, the PDF
/// saver and a verified renter `u1`.
class ContractHarness {
  final repository = MockContractsRepository();
  final store = InMemoryPaymentsLocalStore();
  final pdfs = SavedPdfs();
  AppUser user = verifiedUser();

  List<Override> get overrides => contractOverrides(repository: repository, store: store, pdfs: pdfs, user: user);

  Future<GoRouter> pump(WidgetTester tester, Widget screen, {List<String> stubs = const [], bool online = true}) =>
      pumpScreen(tester, screen, signedIn: true, online: online, stubs: stubs, overrides: overrides);
}
