import '../../../core/network/result.dart';
import '../../../shared/data/file_download.dart';
import 'owner_tools.dart';

/// Tools of the owner space (MFC-12) and fleet managers (WF-36).
abstract interface class OwnerToolsRepository {
  Future<Result<OwnerStatistics>> statistics({required DateTime from, required DateTime to});

  /// Next 30, 60 or 90 days.
  Future<Result<OwnerForecast>> forecast(int days);

  Future<Result<List<OwnerAdvice>>> advice();

  Future<Result<void>> decideAdvice(String key, {required bool apply});

  Future<Result<PriceSimulation>> simulate({required String vehicleId, required int dailyPrice});

  Future<Result<List<FleetVehicle>>> calendar({required DateTime from, required DateTime to});

  Future<Result<List<PromoCode>>> promoCodes();

  Future<Result<void>> createPromoCode({
    required String code,
    required int discountPercent,
    required DateTime start,
    required DateTime end,
    int? maxUses,
    String? vehicleId,
  });

  Future<Result<void>> disablePromoCode(String id);

  Future<Result<List<OwnerReport>>> reports();

  Future<Result<void>> createReport({
    required ReportType type,
    required ReportFormat format,
    required DateTime from,
    required DateTime to,
  });

  Future<Result<DownloadedFile>> reportFile(String id);

  Future<Result<List<ReportSchedule>>> reportSchedules();

  Future<Result<void>> scheduleReport({
    required ReportType type,
    required ReportFormat format,
    required ReportFrequency frequency,
  });

  Future<Result<void>> deleteSchedule(String id);

  Future<Result<List<FleetManager>>> managers();

  Future<Result<void>> inviteManager(String phone, Set<FleetPermission> permissions);

  Future<Result<void>> changeManager(String id, Set<FleetPermission> permissions);

  Future<Result<void>> removeManager(String id);

  Future<Result<List<ManagerAction>>> managerActions();

  Future<Result<List<FleetMembership>>> memberships();

  Future<Result<void>> answerMembership(String id, {required bool accept});

  Future<Result<void>> leaveMembership(String id);
}
