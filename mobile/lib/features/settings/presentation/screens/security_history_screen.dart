import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/security_event.dart';
import '../security_events_provider.dart';

class SecurityHistoryScreen extends ConsumerWidget {
  const SecurityHistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final events = ref.watch(securityEventsProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Historique de sécurité'),
      body: switch (events) {
        AsyncValue(:final value?) when value.isEmpty =>
          const Center(child: Text('Aucun événement pour le moment.')),
        AsyncValue(:final value?) => RefreshIndicator(
            onRefresh: () => ref.refresh(securityEventsProvider.future),
            child: ListView.separated(
              itemCount: value.length,
              separatorBuilder: (_, _) => const Divider(),
              itemBuilder: (_, index) => _EventTile(event: value[index]),
            ),
          ),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(securityEventsProvider),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _EventTile extends StatelessWidget {
  const _EventTile({required this.event});

  final SecurityEvent event;

  @override
  Widget build(BuildContext context) {
    final details = [
      formatDateTime(event.occurredAt.toLocal()),
      ?event.device,
      ?event.ipMasked,
    ].join(' · ');
    return ListTile(
      title: Text(event.label),
      subtitle: Text(details),
      trailing: event.isFailure ? const _FailureBadge() : null,
    );
  }
}

class _FailureBadge extends StatelessWidget {
  const _FailureBadge();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s2),
        decoration: BoxDecoration(color: context.tokens.dangerSoft, borderRadius: AppRadii.borderPlein),
        child: Text('Échec', style: context.textStyles.labelSmall?.copyWith(color: context.tokens.danger)),
      );
}
