import '../../../core/network/result.dart';
import 'vehicle.dart';
import 'vehicle_codes.dart';
import 'vehicle_form.dart';
import 'vehicle_repository.dart';

/// Sends one section of the form on its route (PATCH, PUT /features or
/// PUT /pricing). Shared by the wizard and the edit screens.
Future<Result<Vehicle>> pushSection(
  VehicleRepository repository,
  String vehicleId,
  VehicleSection section,
  VehicleForm form,
) =>
    switch (section) {
      VehicleSection.identity => repository.update(vehicleId, identityPayload(form)),
      VehicleSection.characteristics => repository.update(vehicleId, characteristicsPayload(form)),
      VehicleSection.location => repository.update(vehicleId, locationPayload(form)),
      VehicleSection.equipment => repository.updateFeatures(vehicleId, featuresPayload(form)),
      VehicleSection.pricing => repository.updatePricing(vehicleId, pricingPayload(form)),
      VehicleSection.photos || VehicleSection.documents => repository.fetch(vehicleId),
    };
