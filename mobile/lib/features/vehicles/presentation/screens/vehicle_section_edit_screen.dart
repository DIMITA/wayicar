import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/field_errors.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_form.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_controller.dart';
import '../widgets/vehicle_section_forms.dart';

/// Edits one section of an existing listing.
class VehicleSectionEditScreen extends ConsumerWidget {
  const VehicleSectionEditScreen({super.key, required this.vehicleId, required this.section});

  final String vehicleId;
  final VehicleSection section;

  @override
  Widget build(BuildContext context, WidgetRef ref) => switch (ref.watch(vehicleProvider(vehicleId))) {
        AsyncValue(:final value?) => _SectionForm(vehicle: value, section: section),
        AsyncValue(:final error?) => Scaffold(
            appBar: AppHeader(title: section.label),
            body: ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(vehicleProvider(vehicleId)),
            ),
          ),
        _ => Scaffold(appBar: AppHeader(title: section.label), body: const LoadingView()),
      };
}

class _SectionForm extends ConsumerStatefulWidget {
  const _SectionForm({required this.vehicle, required this.section});

  final Vehicle vehicle;
  final VehicleSection section;

  @override
  ConsumerState<_SectionForm> createState() => _SectionFormState();
}

class _SectionFormState extends ConsumerState<_SectionForm> {
  late VehicleForm _form = VehicleForm.fromVehicle(widget.vehicle);
  Map<String, String> _errors = const {};
  AppFailure? _failure;
  bool _saving = false;

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _failure = null;
      _errors = const {};
    });
    final failure = await ref.read(vehicleProvider(widget.vehicle.id).notifier).saveSection(widget.section, _form);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (failure is FieldErrors) {
        _errors = failure.fields;
      } else {
        _failure = failure;
      }
    });
    if (failure == null) {
      showMessage(context, 'Modifications enregistrées.');
      if (context.canPop()) context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final critical = widget.section == VehicleSection.identity && widget.vehicle.status == VehicleStatus.published;
    return FormScreen(
      title: widget.section.label,
      content: [
        if (critical)
          const InfoNote('Modifier l’immatriculation ou le numéro de châssis renvoie l’annonce en validation : '
              'elle sera retirée de la recherche le temps de la vérification.'),
        VehicleSectionForm(
          section: widget.section,
          form: _form,
          errors: _errors,
          catalog: ref.watch(catalogOrFallbackProvider),
          onChanged: (form) => setState(() => _form = form),
        ),
        if (_failure case final failure?) FailureMessage(failure.message),
      ],
      actions: [PrimaryButton(label: 'Enregistrer', isLoading: _saving, onPressed: _save)],
    );
  }
}
