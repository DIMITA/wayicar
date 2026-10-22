import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/state/offline_guard.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../data/inspections_providers.dart';
import '../domain/inspection.dart';

/// The return of the vehicle (screens 18, 26 and 27): comparison, fees and
/// the renter's answer (D-056).
class ReturnSummaryController extends AsyncNotifier<InspectionOverview> {
  ReturnSummaryController(this.bookingId);

  final String bookingId;

  @override
  Future<InspectionOverview> build() async => switch (await ref.read(inspectionsRepositoryProvider).overview(bookingId)) {
        Success(:final value) => value,
        Failure(:final failure) => throw failure,
      };

  Future<AppFailure?> accept() => _answer(() => ref.read(inspectionsRepositoryProvider).acceptClaim(bookingId));

  Future<AppFailure?> contest(String reason) =>
      _answer(() => ref.read(inspectionsRepositoryProvider).contestClaim(bookingId, reason));

  Future<AppFailure?> _answer(Future<Result<InspectionReport>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        final current = state.value;
        if (current != null) {
          state = AsyncData(InspectionOverview(
            checkIn: current.checkIn,
            checkOut: current.checkOut,
            report: value,
            requiredZones: current.requiredZones,
            accessoryCatalog: current.accessoryCatalog,
          ));
        }
        ref.invalidate(bookingDetailProvider(bookingId));
        return null;
      case Failure(:final failure):
        return failure;
    }
  }
}

final returnSummaryProvider =
    AsyncNotifierProvider.family<ReturnSummaryController, InspectionOverview, String>(ReturnSummaryController.new);
