import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/presentation/return_summary_controller.dart';

import '../../../helpers/test_container.dart';
import '../../bookings/booking_fakes.dart';
import '../inspection_fakes.dart';
import '../inspection_fixtures.dart';

void main() {
  late MockInspectionsRepository repository;
  late MockBookingRepository bookings;

  setUpAll(() {
    registerInspectionFallbacks();
    registerBookingFallbacks();
  });

  setUp(() {
    repository = MockInspectionsRepository();
    bookings = MockBookingRepository();
    when(() => bookings.fetch(any())).thenAnswer((_) async => Success(sampleBooking(status: 'COMPLETED')));
    when(() => repository.overview('b1')).thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(
          checkIn: inspectionJson(status: 'ARCHIVED'),
          checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'VALIDATED'),
          report: reportJson(withFees: true),
        ))));
  });

  ProviderContainer container() => makeContainer(signedIn: true, overrides: [
        ...bookingOverrides(repository: bookings, store: InMemoryBookingLocalStore()),
        ...inspectionOverrides(repository: repository, store: InMemoryInspectionLocalStore(), capture: FakePhotoCapture()),
      ]);

  test('accepting the fees shows the updated report', () async {
    when(() => repository.acceptClaim('b1')).thenAnswer(
      (_) async => Success(InspectionReport.fromJson(reportJson(withFees: true, claimStatus: 'ACCEPTED', canRespond: false))),
    );
    final c = container();
    c.listen(returnSummaryProvider('b1'), (_, _) {});
    await c.read(returnSummaryProvider('b1').future);
    expect(await c.read(returnSummaryProvider('b1').notifier).accept(), isNull);
    expect(c.read(returnSummaryProvider('b1')).value!.report!.claim!.status, ClaimStatus.accepted);
  });

  test('contesting sends the reason', () async {
    when(() => repository.contestClaim('b1', 'Déjà à moitié au départ')).thenAnswer(
      (_) async => Success(InspectionReport.fromJson(reportJson(withFees: true, claimStatus: 'CONTESTED', canRespond: false))),
    );
    final c = container();
    c.listen(returnSummaryProvider('b1'), (_, _) {});
    await c.read(returnSummaryProvider('b1').future);
    expect(await c.read(returnSummaryProvider('b1').notifier).contest('Déjà à moitié au départ'), isNull);
    expect(c.read(returnSummaryProvider('b1')).value!.report!.claim!.status, ClaimStatus.contested);
  });
}
