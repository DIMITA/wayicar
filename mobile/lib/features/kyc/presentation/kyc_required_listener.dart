import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/kyc_required_interceptor.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/app_buttons.dart';

/// Bottom sheet explaining that the action needs a verified identity.
/// True when the user chooses to start the verification.
Future<bool> showKycRequiredSheet(BuildContext context, {required String message}) async {
  final verify = await showModalBottomSheet<bool>(
    context: context,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          0,
          AppSpacing.screenMargin,
          AppSpacing.s16,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Vérification d’identité requise', style: context.textStyles.titleMedium),
            AppSpacing.gap8,
            Text(message, style: context.textStyles.bodyMedium),
            AppSpacing.gap24,
            PrimaryButton(label: 'Vérifier mon identité', onPressed: () => Navigator.of(context).pop(true)),
            AppSpacing.gap8,
            GhostButton(label: 'Plus tard', onPressed: () => Navigator.of(context).pop(false)),
          ],
        ),
      ),
    ),
  );
  return verify ?? false;
}

/// Wherever the API answers 403 KYC_REQUIRED, offers to open the KYC hub.
class KycRequiredListener extends ConsumerStatefulWidget {
  const KycRequiredListener({super.key, required this.router, required this.child});

  final GoRouter router;
  final Widget child;

  @override
  ConsumerState<KycRequiredListener> createState() => _KycRequiredListenerState();
}

class _KycRequiredListenerState extends ConsumerState<KycRequiredListener> {
  StreamSubscription<KycRequiredEvent>? _subscription;
  bool _showing = false;

  @override
  void initState() {
    super.initState();
    _subscription = ref.read(kycRequiredEventsProvider).stream.listen(_onKycRequired);
  }

  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose();
  }

  Future<void> _onKycRequired(KycRequiredEvent event) async {
    final router = widget.router;
    final location = router.routerDelegate.currentConfiguration.uri.path;
    final context = router.routerDelegate.navigatorKey.currentContext;
    if (_showing || location.startsWith(AppRoutes.kyc) || context == null) return;
    _showing = true;
    final verify = await showKycRequiredSheet(context, message: event.message);
    _showing = false;
    if (verify) unawaited(router.push(AppRoutes.kyc));
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
