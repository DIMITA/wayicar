import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/connectivity.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// App-wide strip shown above every screen while the device has no network.
class OfflineBanner extends ConsumerWidget {
  const OfflineBanner({super.key, required this.child});

  static const message = 'Vous êtes hors ligne. Les données affichées peuvent ne pas être à jour.';

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final offline = ref.watch(isOfflineProvider);
    if (!offline) return child;
    return Column(
      children: [
        Material(
          color: context.tokens.warningSoft,
          child: SafeArea(
            bottom: false,
            child: Semantics(
              liveRegion: true,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.screenMargin,
                  vertical: AppSpacing.s8,
                ),
                child: Row(
                  children: [
                    Icon(Icons.wifi_off, size: AppSizes.iconS, color: context.tokens.warning),
                    AppSpacing.gap8,
                    Expanded(
                      child: Text(
                        message,
                        style: context.textStyles.bodySmall?.copyWith(color: context.tokens.warning),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        Expanded(
          child: MediaQuery.removePadding(context: context, removeTop: true, child: child),
        ),
      ],
    );
  }
}
