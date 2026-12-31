import 'dart:io';

import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'journeys/mfc01_authentication.dart';
import 'journeys/mfc02_kyc.dart';
import 'journeys/mfc03_vehicles.dart';
import 'journeys/mfc04_05_search_booking.dart';
import 'journeys/mfc06_07_payment_contract.dart';
import 'journeys/mfc08_11_after_handover.dart';
import 'journeys/mfc12_16_tools.dart';
import 'support/control.dart';

/// Every user journey, on a simulator or emulator, against the local API
/// started with `pnpm device:server` (see integration_test/README.md).
/// One entry point: the app is built once for all journeys.
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  // Lets the system taps of the keyboard journeys reach the app (Android).
  binding.shouldPropagateDevicePointerEvents = true;
  // Semantics labels identify icon buttons, as a screen reader would.
  SemanticsBinding.instance.ensureSemantics();
  final control = E2eControl();

  setUpAll(() async {
    if (Platform.isAndroid) await control.prepareAndroid();
  });
  setUp(control.reset);

  authenticationJourneys(control);
  kycJourneys(control);
  vehicleJourneys(control);
  searchAndBookingJourneys(control);
  paymentAndContractJourneys(control);
  handoverAndAfterJourneys(control);
  toolsJourneys(control);
}
