import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../state/acting_for.dart';

/// Always on screen while a manager works on the fleet of someone else: no
/// one should change a price on the wrong account.
class ActingForBanner extends ConsumerWidget {
  const ActingForBanner({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final owner = ref.watch(actingForProvider);
    if (owner == null) return child;
    return Column(
      children: [
        Material(
          color: context.tokens.infoSoft,
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.only(left: AppSpacing.screenMargin, right: AppSpacing.s8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      'Vous gérez le parc de ${owner.ownerName}.',
                      style: context.textStyles.bodySmall?.copyWith(color: context.tokens.info),
                    ),
                  ),
                  TextButton(onPressed: ref.read(actingForProvider.notifier).stop, child: const Text('Quitter')),
                ],
              ),
            ),
          ),
        ),
        Expanded(child: MediaQuery.removePadding(context: context, removeTop: true, child: child)),
      ],
    );
  }
}
