import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_codes.dart';
import '../vehicle_controller.dart';
import '../widgets/vehicle_widgets.dart';
import '../../../../core/config/public_config.dart';
import '../../../../shared/state/acting_for.dart';
import '../widgets/duplicate_vehicle_sheet.dart';

/// ECR-12 · owner view of one listing.
class VehicleDetailScreen extends ConsumerWidget {
  const VehicleDetailScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = ref.watch(vehicleProvider(vehicleId));
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: vehicle.value?.title ?? 'Mon véhicule'),
      body: switch (vehicle) {
        AsyncValue(:final value?) => _Content(vehicle: value),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(vehicleProvider(vehicleId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Content extends ConsumerStatefulWidget {
  const _Content({required this.vehicle});

  final Vehicle vehicle;

  @override
  ConsumerState<_Content> createState() => _ContentState();
}

class _ContentState extends ConsumerState<_Content> {
  String? _busy;

  Vehicle get vehicle => widget.vehicle;

  VehicleController get _controller => ref.read(vehicleProvider(vehicle.id).notifier);

  void _openSection(VehicleSection section) => context.push(switch (section) {
        VehicleSection.photos => AppRoutes.vehiclePhotos(vehicle.id),
        VehicleSection.documents => AppRoutes.vehicleDocuments(vehicle.id),
        _ => AppRoutes.vehicleSection(vehicle.id, section.name),
      });

  Future<void> _run(String action, Future<AppFailure?> Function() call, String done) async {
    setState(() => _busy = action);
    final failure = await call();
    if (!mounted) return;
    setState(() => _busy = null);
    showMessage(context, failure?.message ?? done);
  }

  Future<void> _submit() => _run('submit', _controller.submit, 'Votre annonce est envoyée à l’équipe Wayicar pour validation.');

  Future<void> _pause() async {
    final confirmed = await confirmAction(
      context,
      title: 'Mettre l’annonce en pause ?',
      message: 'Elle n’apparaîtra plus dans les recherches. Vos réservations en cours ne changent pas.',
      confirmLabel: 'Mettre en pause',
    );
    if (confirmed) await _run('pause', _controller.pause, 'Annonce en pause.');
  }

  Future<void> _resume() => _run('resume', _controller.resume, 'Annonce remise en ligne.');

  Future<void> _archive() async {
    final confirmed = await confirmAction(
      context,
      title: 'Archiver ce véhicule ?',
      message: 'Il sera retiré des résultats de recherche. Vous pourrez le restaurer plus tard.',
      confirmLabel: 'Archiver',
    );
    if (confirmed) await _run('archive', _controller.archive, 'Véhicule archivé.');
  }

  Future<void> _restore() =>
      _run('restore', _controller.restore, 'Véhicule restauré en brouillon : soumettez-le pour le remettre en ligne.');

  Future<void> _delete() async {
    final confirmed = await confirmAction(
      context,
      title: 'Supprimer ce véhicule ?',
      message: 'Il disparaîtra de « Mes véhicules ». L’historique est conservé et vous pourrez annuler juste après.',
      confirmLabel: 'Supprimer',
      isDestructive: true,
    );
    if (!confirmed) return;
    setState(() => _busy = 'delete');
    final failure = await _controller.delete();
    if (!mounted) return;
    setState(() => _busy = null);
    if (failure != null) return showMessage(context, failure.message);
    final messenger = ScaffoldMessenger.of(context);
    final restore = ref.read(vehicleProvider(vehicle.id).notifier).restore;
    if (context.canPop()) context.pop();
    messenger.showSnackBar(SnackBar(
      content: const Text('Véhicule supprimé.'),
      action: SnackBarAction(label: 'Annuler', onPressed: restore),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final status = vehicle.status;
    return RefreshIndicator(
      onRefresh: _controller.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
        children: [
          _Header(vehicle: vehicle),
          AppSpacing.gap16,
          DecisionBanner(vehicle: vehicle, onRenewDocuments: () => _openSection(VehicleSection.documents)),
          if (status.canSubmit) ...[
            AppSpacing.gap16,
            SectionCard(
              title: 'Ce qu’il reste à faire',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ReadinessChecklist(readiness: vehicle.readiness, onOpen: _openSection),
                  AppSpacing.gap12,
                  PrimaryButton(
                    label: 'Soumettre à validation',
                    isLoading: _busy == 'submit',
                    onPressed: vehicle.readiness.ready && _busy == null ? _submit : null,
                  ),
                ],
              ),
            ),
          ],
          AppSpacing.gap24,
          const SectionLabel('Annonce'),
          MenuCard(rows: [
            for (final section in VehicleSection.values)
              MenuRow(
                leading: Icon(_sectionIcons[section]),
                label: section.label,
                value: sectionSummary(vehicle, section),
                onTap: _canOpen(section) ? () => _openSection(section) : null,
              ),
          ]),
          if (!status.canEdit && status != VehicleStatus.pendingReview) ...[
            AppSpacing.gap8,
            const InfoNote('Restaurez le véhicule pour modifier sa fiche.'),
          ],
          if (status.canManageAvailability) ...[
            AppSpacing.gap24,
            const SectionLabel('Disponibilités et tarifs'),
            MenuCard(rows: [
              MenuRow(
                leading: const Icon(Icons.calendar_month_outlined),
                label: 'Calendrier',
                onTap: () => context.push(AppRoutes.vehicleCalendar(vehicle.id)),
              ),
              MenuRow(
                leading: const Icon(Icons.sell_outlined),
                label: 'Tarifs saisonniers et promotions',
                onTap: () => context.push(AppRoutes.vehiclePriceRules(vehicle.id)),
              ),
              MenuRow(
                leading: const Icon(Icons.build_outlined),
                label: 'Maintenances et incidents',
                onTap: () => context.push(AppRoutes.vehicleMaintenance(vehicle.id)),
              ),
              MenuRow(
                leading: const Icon(Icons.event_repeat_outlined),
                label: 'Entretiens planifiés',
                onTap: () => context.push(AppRoutes.vehicleServicePlans(vehicle.id)),
              ),
              MenuRow(
                leading: const Icon(Icons.link_outlined),
                label: 'Lien du calendrier',
                onTap: () => context.push(AppRoutes.vehicleCalendarLink(vehicle.id)),
              ),
              // The position of a vehicle stays with its owner.
              if (ref.watch(actingForProvider) == null && ref.watch(publicConfigProvider).isOpen('trackers'))
                MenuRow(
                  leading: const Icon(Icons.my_location_outlined),
                  label: 'Traceur',
                  onTap: () => context.push(AppRoutes.vehicleTracker(vehicle.id)),
                ),
            ]),
          ],
          AppSpacing.gap24,
          MenuCard(rows: [
            MenuRow(
              leading: const MenuIcon(AppIcons.clock),
              label: 'Historique des modifications',
              onTap: () => context.push(AppRoutes.vehicleHistory(vehicle.id)),
            ),
            MenuRow(
              leading: const Icon(Icons.copy_outlined),
              label: 'Dupliquer l’annonce',
              onTap: () => duplicateVehicle(context, vehicle.id),
            ),
          ]),
          AppSpacing.gap24,
          if (status.canRestore)
            PrimaryButton(label: 'Restaurer le véhicule', isLoading: _busy == 'restore', onPressed: _busy == null ? _restore : null),
          if (status.canPause) ...[
            SecondaryButton(label: 'Mettre en pause', isLoading: _busy == 'pause', onPressed: _busy == null ? _pause : null),
            AppSpacing.gap8,
          ],
          if (status.canResume) ...[
            if (!vehicle.readiness.ready) ...[
              SectionCard(title: 'Ce qu’il reste à faire', child: ReadinessChecklist(readiness: vehicle.readiness, onOpen: _openSection)),
              AppSpacing.gap12,
            ],
            PrimaryButton(label: 'Remettre en ligne', isLoading: _busy == 'resume', onPressed: _busy == null ? _resume : null),
            AppSpacing.gap8,
          ],
          if (status.canArchive) ...[
            SecondaryButton(label: 'Archiver le véhicule', isLoading: _busy == 'archive', onPressed: _busy == null ? _archive : null),
            AppSpacing.gap8,
          ],
          if (status.canDelete)
            DangerButton(label: 'Supprimer le véhicule', isLoading: _busy == 'delete', onPressed: _busy == null ? _delete : null),
          if (status == VehicleStatus.suspended)
            const InfoNote('Une annonce suspendue ne peut être ni archivée ni supprimée tant que la décision est en cours.'),
        ],
      ),
    );
  }

  bool _canOpen(VehicleSection section) => switch (section) {
        VehicleSection.documents => vehicle.status.canManageDocuments,
        VehicleSection.photos => vehicle.status.canManageDocuments,
        _ => vehicle.status.canEdit,
      };

  static const _sectionIcons = {
    VehicleSection.identity: Icons.badge_outlined,
    VehicleSection.characteristics: Icons.directions_car_outlined,
    VehicleSection.equipment: Icons.checklist_outlined,
    VehicleSection.location: Icons.place_outlined,
    VehicleSection.pricing: Icons.payments_outlined,
    VehicleSection.photos: Icons.photo_library_outlined,
    VehicleSection.documents: Icons.description_outlined,
  };
}

class _Header extends StatelessWidget {
  const _Header({required this.vehicle});

  final Vehicle vehicle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(borderRadius: AppRadii.borderL, child: VehiclePhotoImage(url: vehicle.mainPhotoUrl)),
        AppSpacing.gap12,
        Row(
          children: [
            Expanded(child: Text(vehicle.title, style: context.textStyles.headlineSmall)),
            VehicleStatusBadge(vehicle.status),
          ],
        ),
        AppSpacing.gap4,
        Text(
          [vehicle.plateNumber, vehicle.location.shortLabel].where((part) => part.isNotEmpty).join(' · '),
          style: context.textStyles.bodySmall,
        ),
      ],
    );
  }
}
