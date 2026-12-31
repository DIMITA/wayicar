import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../data/api_vehicle_tools_repository.dart';
import '../my_vehicles_controller.dart';

/// Copies a listing for another vehicle of the same model (MFC-12D), then
/// opens the draft.
Future<void> duplicateVehicle(BuildContext context, String vehicleId) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final plate = TextEditingController();
  String? copyId;
  final done = await showFormSheet(
    context,
    title: 'Dupliquer l’annonce',
    confirmLabel: 'Créer la copie',
    fields: (_) => [
      Text(
        'La copie reprend la fiche et les tarifs. Ajoutez ensuite ses photos, ses documents et sa caution.',
        style: context.textStyles.bodyMedium,
      ),
      AppTextField(
        label: 'Immatriculation du nouveau véhicule',
        controller: plate,
        textCapitalization: TextCapitalization.characters,
      ),
    ],
    onSubmit: () async {
      final text = plate.text.trim();
      if (text.isEmpty) return 'Indiquez l’immatriculation.';
      final result = await container.read(vehicleToolsRepositoryProvider).duplicate(vehicleId, text);
      if (result case Success(:final value)) copyId = value;
      return failureOf(result);
    },
  );
  if (!done || copyId == null) return;
  if (container.exists(myVehiclesProvider)) container.invalidate(myVehiclesProvider);
  if (context.mounted) await context.push(AppRoutes.vehicle(copyId!));
}
