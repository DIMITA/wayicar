import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/vehicle.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_controller.dart';
import '../widgets/vehicle_documents_panel.dart';
import '../widgets/vehicle_photos_panel.dart';

/// MFC-03C · photos of a listing.
class VehiclePhotosScreen extends ConsumerWidget {
  const VehiclePhotosScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) => _VehicleScaffold(
        vehicleId: vehicleId,
        title: 'Photos',
        builder: (vehicle) => VehiclePhotosPanel(
          vehicleId: vehicleId,
          catalog: ref.watch(catalogOrFallbackProvider),
          editable: vehicle.status.canEdit,
        ),
      );
}

/// MFC-03B · documents of a listing.
class VehicleDocumentsScreen extends ConsumerWidget {
  const VehicleDocumentsScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) => _VehicleScaffold(
        vehicleId: vehicleId,
        title: 'Documents',
        builder: (vehicle) => VehicleDocumentsPanel(vehicle: vehicle),
      );
}

class _VehicleScaffold extends ConsumerWidget {
  const _VehicleScaffold({required this.vehicleId, required this.title, required this.builder});

  final String vehicleId;
  final String title;
  final Widget Function(Vehicle vehicle) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = ref.watch(vehicleProvider(vehicleId));
    return Scaffold(
      appBar: AppHeader(title: title),
      body: switch (vehicle) {
        AsyncValue(:final value?) => SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
            child: builder(value),
          ),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(vehicleProvider(vehicleId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}
