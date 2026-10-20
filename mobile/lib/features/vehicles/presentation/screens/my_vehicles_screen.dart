import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../kyc/presentation/kyc_required_listener.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/vehicle.dart';
import '../my_vehicles_controller.dart';
import '../vehicle_wizard_controller.dart';
import '../widgets/vehicle_widgets.dart';

/// ECR-12 · « Mes véhicules » (owner). Tab for owners, also reached from the
/// profile.
class MyVehiclesScreen extends ConsumerWidget {
  const MyVehiclesScreen({super.key});

  static const kycMessage = 'Vérifiez votre identité pour publier un véhicule.';

  Future<void> _add(BuildContext context, WidgetRef ref) async {
    final verified = ref.read(currentUserProvider).value?.isIdentityVerified ?? false;
    if (!verified) {
      final verify = await showKycRequiredSheet(context, message: kycMessage);
      if (verify && context.mounted) await context.push(AppRoutes.kyc);
      return;
    }
    final draft = ref.read(vehicleWizardProvider).draft;
    if (!draft.isEmpty) {
      final restart = await confirmAction(
        context,
        title: 'Recommencer une annonce ?',
        message: 'Votre annonce en cours sur ce téléphone sera oubliée. '
            'Si elle a déjà été enregistrée, elle reste dans vos brouillons.',
        confirmLabel: 'Recommencer',
      );
      if (!restart) return;
      await ref.read(vehicleWizardProvider.notifier).discard();
    }
    if (context.mounted) await context.push(AppRoutes.vehicleNew);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicles = ref.watch(myVehiclesProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Mes véhicules'),
      body: switch (vehicles) {
        AsyncValue(:final value?) => _VehicleList(vehicles: value, onAdd: () => _add(context, ref)),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(myVehiclesProvider),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _VehicleList extends ConsumerWidget {
  const _VehicleList({required this.vehicles, required this.onAdd});

  final List<VehicleSummary> vehicles;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final verified = ref.watch(currentUserProvider).value?.isIdentityVerified ?? false;
    final draft = ref.watch(vehicleWizardProvider).draft;
    final header = <Widget>[
      if (!verified) ...[
        SectionCard(
          title: 'Identité à vérifier',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Wayicar vérifie l’identité de chaque propriétaire avant la mise en location d’un véhicule.',
                style: context.textStyles.bodyMedium,
              ),
              AppSpacing.gap8,
              Align(
                alignment: Alignment.centerLeft,
                child: GhostButton(label: 'Vérifier mon identité', expand: false, onPressed: () => context.push(AppRoutes.kyc)),
              ),
            ],
          ),
        ),
        AppSpacing.gap16,
      ],
      if (!draft.isEmpty) ...[
        _ResumeCard(title: _draftTitle(draft.form['brand'], draft.form['model']), step: draft.step.label),
        AppSpacing.gap16,
      ],
    ];
    return RefreshIndicator(
      onRefresh: ref.read(myVehiclesProvider.notifier).refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
        children: [
          ...header,
          if (vehicles.isEmpty) const _EmptyState(),
          for (final vehicle in vehicles) ...[
            VehicleCard(vehicle: vehicle, onTap: () => context.push(AppRoutes.vehicle(vehicle.id))),
            AppSpacing.gap16,
          ],
          AppSpacing.gap8,
          PrimaryButton(label: 'Ajouter un véhicule', onPressed: onAdd),
        ],
      ),
    );
  }

  static String _draftTitle(String brand, String model) {
    final name = '$brand $model'.trim();
    return name.isEmpty ? 'Nouvelle annonce' : name;
  }
}

class _ResumeCard extends StatelessWidget {
  const _ResumeCard({required this.title, required this.step});

  final String title;
  final String step;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: 'Annonce en cours',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('$title · étape « $step »', style: context.textStyles.bodyMedium),
          AppSpacing.gap8,
          SecondaryButton(label: 'Reprendre l’annonce', onPressed: () => context.push(AppRoutes.vehicleNew)),
        ],
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
      child: Column(
        children: [
          CircleAvatar(
            radius: AppSizes.avatar / 2,
            backgroundColor: context.tokens.brandSoft,
            child: AppIcon(AppIcons.car, size: AppSizes.iconL, color: context.colors.primary),
          ),
          AppSpacing.gap16,
          Text('Rentabilisez votre véhicule', style: context.textStyles.titleMedium, textAlign: TextAlign.center),
          AppSpacing.gap8,
          Text(
            'Ajoutez votre premier véhicule : comptez une dizaine de minutes, avec vos papiers et 5 photos.',
            style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}
