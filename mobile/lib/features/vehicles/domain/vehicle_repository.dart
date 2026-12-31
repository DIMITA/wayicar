import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/file_download.dart';
import 'vehicle.dart';
import 'vehicle_calendar.dart';
import 'vehicle_catalog.dart';
import 'vehicle_codes.dart';
import 'vehicle_records.dart';
import 'vehicle_time.dart';

export '../../../core/network/multipart_uploader.dart' show UploadFile, UploadProgress;

/// Owner routes of MFC-03 (docs/api/MFC-03.md).
abstract interface class VehicleRepository {
  Future<Result<VehicleCatalog>> fetchCatalog();

  Future<Result<List<VehicleSummary>>> fetchMine();

  Future<Result<Vehicle>> fetch(String id);

  /// [idempotencyKey]: kept by the caller while it resends the same draft;
  /// a new one is generated when null.
  Future<Result<Vehicle>> create(Map<String, Object?> body, {String? idempotencyKey});

  Future<Result<Vehicle>> update(String id, Map<String, Object?> patch);

  Future<Result<Vehicle>> updateFeatures(String id, Map<String, Object?> body);

  Future<Result<Vehicle>> updatePricing(String id, Map<String, Object?> body);

  Future<Result<Vehicle>> submit(String id);

  /// Out of the catalogue, back without a new review.
  Future<Result<Vehicle>> pause(String id);

  Future<Result<Vehicle>> resume(String id);

  Future<Result<Vehicle>> archive(String id);

  Future<Result<Vehicle>> restore(String id);

  Future<Result<void>> delete(String id);

  Future<Result<List<VehicleHistoryEntry>>> fetchHistory(String id, {String? ownerId});

  Future<Result<List<VehiclePhoto>>> fetchPhotos(String id);

  Future<Result<List<VehiclePhoto>>> uploadPhoto(
    String id,
    UploadFile file, {
    PhotoAngle? angle,
    UploadProgress? onProgress,
  });

  Future<Result<List<VehiclePhoto>>> reorderPhotos(String id, List<String> photoIds);

  Future<Result<List<VehiclePhoto>>> setMainPhoto(String id, String photoId);

  Future<Result<List<VehiclePhoto>>> deletePhoto(String id, String photoId);

  Future<Result<List<VehicleDocument>>> fetchDocuments(String id);

  Future<Result<VehicleDocument>> uploadDocument(
    String id, {
    required VehicleDocumentType type,
    required Map<String, String> fields,
    required UploadFile front,
    UploadFile? back,
    UploadProgress? onProgress,
  });

  Future<Result<void>> withdrawDocument(String id, String documentId);

  Future<Result<VehicleCalendar>> fetchCalendar(String id, Period window);

  Future<Result<CalendarEntry>> createBlock(String id, {required Period period, String? note});

  Future<Result<void>> deleteBlock(String id, String blockId);

  Future<Result<List<PriceRule>>> fetchPriceRules(String id);

  Future<Result<PriceRule>> createPriceRule(String id, Map<String, Object?> body);

  Future<Result<void>> deletePriceRule(String id, String ruleId);

  Future<Result<VehicleQuote>> quote(String id, {required Period period, List<String> options = const []});

  Future<Result<List<Maintenance>>> fetchMaintenances(String id);

  Future<Result<MaintenanceChange>> declareMaintenance(String id, Map<String, Object?> body);

  Future<Result<MaintenanceChange>> extendMaintenance(String id, String maintenanceId, DateTime endAt);

  Future<Result<Maintenance>> resolveMaintenance(String id, String maintenanceId, String resolution);

  Future<Result<Maintenance>> closeMaintenance(String id, String maintenanceId);

  /// Replaces the three values: null clears one.
  Future<Result<void>> saveMaintenanceCosts(
    String id,
    String maintenanceId, {
    required int? cost,
    required String? provider,
    required int? mileageKm,
  });

  Future<Result<void>> uploadMaintenanceInvoice(String id, String maintenanceId, UploadFile file);

  Future<Result<DownloadedFile>> maintenanceInvoice(String id, String maintenanceId);
}
