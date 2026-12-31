import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_dropdown_field.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../../vehicles/presentation/my_vehicles_controller.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// Advice computed from the calendar and the market, then a price
/// simulation (MFC-12J). Nothing changes without the owner's agreement.
class OwnerAdviceScreen extends ConsumerWidget {
  const OwnerAdviceScreen({super.key});

  Future<void> _decide(BuildContext context, WidgetRef ref, OwnerAdvice advice, {required bool apply}) async {
    if (apply) {
      final confirmed = await confirmAction(
        context,
        title: advice.title,
        message: '${advice.action!.effect} Vous pourrez le modifier depuis le véhicule.',
        confirmLabel: 'Appliquer le conseil',
      );
      if (!confirmed) return;
    }
    final result = await ref.read(ownerToolsRepositoryProvider).decideAdvice(advice.key, apply: apply);
    if (!context.mounted) return;
    showMessage(context, failureOf(result) ?? (apply ? 'Conseil appliqué.' : 'Conseil ignoré.'));
    ref.invalidate(ownerAdviceProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        backgroundColor: context.tokens.surfaceMuted,
        appBar: const AppHeader(title: 'Conseils'),
        body: AsyncBody(
          value: ref.watch(ownerAdviceProvider),
          onRefresh: () async => ref.refresh(ownerAdviceProvider.future).then((_) {}, onError: (_) {}),
          builder: (items) => [
            if (items.isEmpty) const EmptyText('Aucun conseil pour le moment : vos annonces sont bien réglées.'),
            for (final advice in items) ...[
              SectionCard(
                title: advice.title,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(advice.explanation, style: context.textStyles.bodyMedium),
                    AppSpacing.gap16,
                    if (advice.action != null) ...[
                      PrimaryButton(label: 'Appliquer', onPressed: () => _decide(context, ref, advice, apply: true)),
                      AppSpacing.gap8,
                    ],
                    SecondaryButton(label: 'Ignorer', onPressed: () => _decide(context, ref, advice, apply: false)),
                  ],
                ),
              ),
              AppSpacing.gap16,
            ],
            const _Simulator(),
          ],
        ),
      );
}

class _Simulator extends ConsumerStatefulWidget {
  const _Simulator();

  @override
  ConsumerState<_Simulator> createState() => _SimulatorState();
}

class _SimulatorState extends ConsumerState<_Simulator> {
  final _price = TextEditingController();
  String? _vehicleId;
  PriceSimulation? _simulation;

  @override
  void dispose() {
    _price.dispose();
    super.dispose();
  }

  Future<String?> _simulate() async {
    final price = int.tryParse(_price.text);
    if (_vehicleId == null || price == null || price == 0) return 'Choisissez un véhicule et un prix par jour.';
    final result =
        await ref.read(ownerToolsRepositoryProvider).simulate(vehicleId: _vehicleId!, dailyPrice: price);
    if (!mounted) return null;
    if (result case Success(:final value)) setState(() => _simulation = value);
    return failureOf(result);
  }

  @override
  Widget build(BuildContext context) {
    final vehicles = ref.watch(myVehiclesProvider).value ?? const [];
    if (vehicles.isEmpty) return const SizedBox.shrink();
    return SectionCard(
      title: 'Simuler un prix',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AppDropdownField<String>(
            label: 'Véhicule',
            value: _vehicleId,
            items: {for (final vehicle in vehicles) vehicle.id: vehicle.title},
            onChanged: (id) => setState(() {
              _vehicleId = id;
              _simulation = null;
            }),
          ),
          AppSpacing.gap16,
          AppTextField(
            label: 'Prix par jour (FCFA)',
            controller: _price,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          ),
          AppSpacing.gap16,
          ActionButton(label: 'Simuler', onRun: _simulate),
          if (_simulation case final simulation?) ...[
            AppSpacing.gap16,
            Text(
              'Sur ${simulation.days} jours : ${formatFcfa(simulation.scenarioNet)} nets, '
              'contre ${formatFcfa(simulation.currentNet)} avec le prix actuel, à occupation égale.',
              style: context.textStyles.bodyMedium,
            ),
            if (simulation.marketMedian case final median?)
              Text('Prix médian de véhicules comparables : ${formatFcfa(median)}.', style: context.textStyles.bodySmall),
          ],
        ],
      ),
    );
  }
}
