import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_detail_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/handover_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../../bookings/booking_fakes.dart';
import '../../../bookings/booking_fixtures.dart';
import '../../../bookings/booking_screen_harness.dart';
import '../../contract_fixtures.dart';

/// MFC-07 seen from the booking (MFC-05): the contract section and the
/// check-in refused for want of signatures.
void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  Map<String, dynamic> contractOf(List<Map<String, dynamic>> documents) => {
    ...bookingContractJson(documents: documents),
    'bookingId': bookingId,
  };

  testWidgets('a confirmed booking shows its contract and leads to the signature', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
    harness.showContract(contractOf([documentJson()]));
    await harness.pump(
      tester,
      const BookingDetailScreen(bookingId: bookingId),
      stubs: [AppRoutes.contractDocumentPattern],
    );

    await scrollTo(tester, find.text('Contrat de location'));
    await tapVisible(tester, find.text('Lire et signer le contrat'));
    expect(find.text(stubFor(AppRoutes.contractDocumentPattern)), findsOneWidget);
  });

  testWidgets('a booking awaiting the owner has no contract section', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, const BookingDetailScreen(bookingId: bookingId));

    expect(find.text('Contrat de location'), findsNothing);
    verifyNever(() => harness.contracts.bookingContract(any()));
  });

  testWidgets('a check-in refused for want of signatures opens the document to sign', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
    harness.showContract(
      contractOf([
        documentJson(status: 'ARCHIVED', actions: const ['DOWNLOAD'], awaiting: const []),
        documentJson(id: 'd2', kind: 'AMENDMENT', sequence: 1, number: 'CT-7K3M9QXA-A1'),
      ]),
    );
    when(() => harness.repository.checkIn(bookingId, any())).thenAnswer(
      (_) async => Failure(bookingFailure('CONTRACT_NOT_SIGNED', 'Le contrat doit être signé par les deux parties.')),
    );
    final router = await harness.pump(
      tester,
      const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkIn),
      stubs: [AppRoutes.contractDocumentPattern],
    );

    await tester.enterText(find.byType(TextField).first, '85000');
    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text('Ouvrir le contrat à signer'));

    expect(router.state.uri.path, AppRoutes.contractDocument('d2'));
  });
}
