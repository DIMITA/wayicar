import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/step_bar.dart';
import '../../domain/photo_slots.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_catalog.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_drafts.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_controller.dart';
import '../vehicle_photos_controller.dart';
import '../vehicle_wizard_controller.dart';
import '../widgets/vehicle_documents_panel.dart';
import '../widgets/vehicle_photos_panel.dart';
import '../widgets/vehicle_section_forms.dart';
import '../widgets/vehicle_widgets.dart';

/// MFC-03A · « Ajouter un véhicule » in 8 steps. Everything typed is kept on
/// the phone; each step is sent when the owner continues.
class VehicleWizardScreen extends ConsumerWidget {
  const VehicleWizardScreen({super.key});

  static const submitted = 'Votre annonce est envoyée à l’équipe Wayicar pour validation.';

  static const _subtitles = {
    WizardStep.identity: 'Les informations de votre carte grise.',
    WizardStep.characteristics: 'Ce que les locataires filtrent dans leurs recherches.',
    WizardStep.equipment: 'Équipements de série et options que vous proposez.',
    WizardStep.location: 'Où le locataire récupère le véhicule.',
    WizardStep.pricing: 'Vous fixez vos prix. Voici ce que paiera le locataire.',
    WizardStep.documents: 'La carte grise et l’assurance sont obligatoires pour publier.',
    WizardStep.review: 'Vérifiez votre annonce avant de l’envoyer à l’équipe Wayicar.',
  };

  Future<void> _submit(BuildContext context, WidgetRef ref) async {
    final vehicleId = ref.read(vehicleWizardProvider).draft.vehicleId;
    final failure = await ref.read(vehicleWizardProvider.notifier).submit();
    if (failure != null || vehicleId == null || !context.mounted) return;
    showMessage(context, submitted);
    context.pushReplacement(AppRoutes.vehicle(vehicleId));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehicleWizardProvider);
    final catalog = ref.watch(catalogOrFallbackProvider);
    final controller = ref.read(vehicleWizardProvider.notifier);
    final draft = state.draft;
    final step = draft.step;
    final isReview = step == WizardStep.review;
    return Scaffold(
      appBar: const AppHeader(title: 'Ajouter un véhicule'),
      body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, 0),
              child: StepBar(step: step.index + 1, count: WizardStep.values.length, label: step.label),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s20, AppSpacing.screenMargin, AppSpacing.s24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (step == WizardStep.photos)
                      StepHeading(
                        title: 'Ajoutez des photos',
                        subtitle: '${catalog.limits.minPhotos} photos minimum, prises de jour : '
                            'avant, arrière, les deux côtés, l’intérieur et le compteur.',
                      )
                    else
                      StepHeading(title: step.label, subtitle: _subtitles[step]),
                    AppSpacing.gap20,
                    _StepContent(state: state, catalog: catalog, onRetrySync: controller.sync),
                    if (step.index > 0) ...[
                      AppSpacing.gap8,
                      GhostButton(label: 'Retour à l’étape précédente', onPressed: state.busy ? null : controller.back),
                    ],
                  ],
                ),
              ),
            ),
            ActionBar(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (state.failure case final failure?) ...[FailureMessage(failure.message), AppSpacing.gap8],
                  if (state.notice case final notice?) ...[InfoNote(notice), AppSpacing.gap8],
                  if (isReview)
                    _SubmitButton(draft: draft, busy: state.busy, onSubmit: () => _submit(context, ref))
                  else
                    _ContinueButton(
                      photosOf: step == WizardStep.photos ? draft.vehicleId : null,
                      minPhotos: catalog.limits.minPhotos,
                      busy: state.busy,
                      onPressed: controller.next,
                    ),
                ],
              ),
            ),
          ],
        ),
    );
  }
}

class _StepContent extends ConsumerWidget {
  const _StepContent({required this.state, required this.catalog, required this.onRetrySync});

  final WizardState state;
  final VehicleCatalog catalog;
  final Future<AppFailure?> Function() onRetrySync;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final draft = state.draft;
    final step = draft.step;
    final section = step.section;
    final vehicleId = draft.vehicleId;
    if (step.hasForm && section != null) {
      return VehicleSectionForm(
        section: section,
        form: draft.form,
        errors: state.errors,
        catalog: catalog,
        onChanged: ref.read(vehicleWizardProvider.notifier).edit,
      );
    }
    if (vehicleId == null) return _NotSentYet(onRetry: onRetrySync);
    return switch (step) {
      WizardStep.photos => VehiclePhotosPanel(vehicleId: vehicleId, catalog: catalog, showCounter: false),
      WizardStep.documents => switch (ref.watch(vehicleProvider(vehicleId))) {
          AsyncValue(:final value?) => VehicleDocumentsPanel(vehicle: value),
          AsyncValue(:final error?) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(vehicleProvider(vehicleId)),
            ),
          _ => const LoadingView(),
        },
      _ => _ReviewStep(vehicleId: vehicleId, pending: draft.unsynced),
    };
  }
}

/// Photos and documents need the listing on the server.
class _NotSentYet extends StatefulWidget {
  const _NotSentYet({required this.onRetry});

  final Future<AppFailure?> Function() onRetry;

  @override
  State<_NotSentYet> createState() => _NotSentYetState();
}

class _NotSentYetState extends State<_NotSentYet> {
  bool _sending = false;

  Future<void> _retry() async {
    setState(() => _sending = true);
    final failure = await widget.onRetry();
    if (!mounted) return;
    setState(() => _sending = false);
    if (failure != null) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Fiche pas encore envoyée',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Vos informations sont enregistrées sur ce téléphone. Envoyez-les pour ajouter photos et documents.',
              style: context.textStyles.bodyMedium,
            ),
            AppSpacing.gap12,
            SecondaryButton(label: 'Envoyer maintenant', isLoading: _sending, onPressed: _retry),
          ],
        ),
      );
}

class _ReviewStep extends ConsumerStatefulWidget {
  const _ReviewStep({required this.vehicleId, required this.pending});

  final String vehicleId;
  final Set<VehicleSection> pending;

  @override
  ConsumerState<_ReviewStep> createState() => _ReviewStepState();
}

class _ReviewStepState extends ConsumerState<_ReviewStep> {
  @override
  void initState() {
    super.initState();
    // Photos and documents changed on other steps: reload the checklist.
    unawaited(Future.microtask(() => ref.read(vehicleProvider(widget.vehicleId).notifier).refresh()));
  }

  void _open(VehicleSection section) => ref
      .read(vehicleWizardProvider.notifier)
      .goTo(WizardStep.values.firstWhere((step) => step.section == section));

  @override
  Widget build(BuildContext context) {
    final vehicle = ref.watch(vehicleProvider(widget.vehicleId));
    return switch (vehicle) {
      AsyncValue(:final value?) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (widget.pending.isNotEmpty) ...[
              const InfoNote('Certaines informations ne sont pas encore envoyées. Retrouvez du réseau puis réessayez.'),
              AppSpacing.gap16,
            ],
            SectionCard(
              title: 'Ce qu’il reste à faire',
              child: ReadinessChecklist(readiness: value.readiness, onOpen: _open),
            ),
            AppSpacing.gap16,
            _Summary(vehicle: value, onOpen: _open),
          ],
        ),
      AsyncValue(:final error?) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(vehicleProvider(widget.vehicleId)),
        ),
      _ => const LoadingView(),
    };
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.vehicle, required this.onOpen});

  final Vehicle vehicle;
  final ValueChanged<VehicleSection> onOpen;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: vehicle.title,
      child: Column(
        children: [
          for (final section in VehicleSection.values)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(section.label),
              subtitle: Text(sectionSummary(vehicle, section)),
              trailing: TextButton(onPressed: () => onOpen(section), child: const Text('Modifier')),
            ),
        ],
      ),
    );
  }
}

/// « Encore 4 photos pour continuer » (Figma 16) on the photo step.
class _ContinueButton extends ConsumerWidget {
  const _ContinueButton({
    required this.photosOf,
    required this.minPhotos,
    required this.busy,
    required this.onPressed,
  });

  /// The vehicle whose photos are counted; null on the other steps.
  final String? photosOf;
  final int minPhotos;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicleId = photosOf;
    final photos = vehicleId == null ? null : ref.watch(vehiclePhotosProvider(vehicleId));
    // Photos waiting for the network count: the owner took them.
    final missing = photos == null ? null : missingPhotosLabel(photos.counted.length + photos.queue.length, minPhotos);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (missing != null) ...[
          Text(missing, textAlign: TextAlign.center, style: context.textStyles.bodySmall),
          AppSpacing.gap8,
        ],
        PrimaryButton(label: 'Continuer', isLoading: busy, onPressed: missing == null ? onPressed : null),
      ],
    );
  }
}

class _SubmitButton extends ConsumerWidget {
  const _SubmitButton({required this.draft, required this.busy, required this.onSubmit});

  final VehicleWizardDraft draft;
  final bool busy;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicleId = draft.vehicleId;
    final ready = vehicleId != null &&
        draft.unsynced.isEmpty &&
        (ref.watch(vehicleProvider(vehicleId)).value?.readiness.ready ?? false);
    return PrimaryButton(label: 'Soumettre à validation', isLoading: busy, onPressed: ready ? onSubmit : null);
  }
}
