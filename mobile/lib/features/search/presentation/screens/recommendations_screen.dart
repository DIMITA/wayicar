import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/public_config.dart';
import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/data/json_api.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../auth/presentation/widgets/sign_in_prompt.dart';
import '../../data/search_providers.dart';
import '../../domain/recommendation.dart';
import '../explore_controller.dart';
import '../widgets/search_widgets.dart';

final recommendationsProvider = FutureProvider.autoDispose<List<Recommendation>>(
  (ref) async => unwrap(await ref.watch(searchRepositoryProvider).recommendations()),
);

/// « Véhicules pour vous » (MFC-15): a search in plain words, then
/// suggestions, each with its reason and a way to refuse it.
class RecommendationsScreen extends ConsumerStatefulWidget {
  const RecommendationsScreen({super.key});

  @override
  ConsumerState<RecommendationsScreen> createState() => _RecommendationsScreenState();
}

class _RecommendationsScreenState extends ConsumerState<RecommendationsScreen> {
  final _text = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<String?> _search() async {
    final text = _text.text.trim();
    if (text.length < 2) {
      setState(() => _error = 'Décrivez le véhicule que vous cherchez.');
      return null;
    }
    final result = await ref.read(searchRepositoryProvider).interpret(text);
    if (!mounted) return null;
    if (result case Failure(:final failure)) {
      setState(() => _error = failure.message);
      return null;
    }
    final InterpretedSearch(:criteria, :ignored) = (result as Success<InterpretedSearch>).value;
    if (!criteria.hasLocation) {
      setState(() => _error = 'Précisez une ville, par exemple « SUV à Cotonou ».');
      return null;
    }
    setState(() => _error = null);
    runSearch(context, ref, criteria);
    return ignored.isEmpty ? null : 'Mots non pris en compte : ${ignored.join(', ')}.';
  }

  Future<String?> _dismiss(String vehicleId) async {
    final result = await ref.read(searchRepositoryProvider).dismissRecommendation(vehicleId);
    if (mounted) ref.invalidate(recommendationsProvider);
    return failureOf(result) ?? 'Ce véhicule ne vous sera plus proposé.';
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: context.tokens.surfaceMuted,
        appBar: const AppHeader(title: 'Véhicules pour vous'),
        body: ListView(
          padding: AppSpacing.screenPadding,
          children: [
            AppTextField(
              label: 'Que cherchez-vous ?',
              hint: 'SUV automatique à Cotonou, moins de 40 000',
              controller: _text,
              errorText: _error,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _search(),
            ),
            AppSpacing.gap12,
            ActionButton(label: 'Rechercher', primary: true, onRun: _search),
            AppSpacing.gap24,
            ..._suggestions(),
          ],
        ),
      );

  List<Widget> _suggestions() {
    if (!ref.watch(publicConfigProvider).isOpen('recommendations')) return const [];
    if (!ref.watch(isSignedInProvider)) {
      const reason = 'Connectez-vous pour recevoir des suggestions selon vos locations et vos favoris.';
      return [
        const InfoNote(reason),
        AppSpacing.gap12,
        SecondaryButton(label: 'Se connecter', onPressed: () => promptSignIn(context, reason: reason)),
      ];
    }
    return switch (ref.watch(recommendationsProvider)) {
      AsyncValue(:final value?) => [
          if (value.isEmpty) const EmptyText('Pas encore de suggestion : vos recherches et favoris les alimentent.'),
          for (final item in value) ...[
            Text(item.explanation, style: context.textStyles.bodyMedium),
            AppSpacing.gap8,
            ResultCard(result: item.vehicle, onTap: () => context.push(AppRoutes.catalogVehicle(item.vehicle.id))),
            AppSpacing.gap8,
            ActionButton(label: 'Ne plus proposer', onRun: () => _dismiss(item.vehicle.id)),
            AppSpacing.gap24,
          ],
        ],
      AsyncValue(hasError: true) => [
          const Text('Les suggestions ne sont pas disponibles pour le moment.'),
          AppSpacing.gap12,
          SecondaryButton(label: 'Réessayer', onPressed: () => ref.invalidate(recommendationsProvider)),
        ],
      _ => const [LoadingView()],
    };
  }
}
