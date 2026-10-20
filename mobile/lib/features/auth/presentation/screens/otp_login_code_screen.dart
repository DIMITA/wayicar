import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../login_controller.dart';
import '../otp_login_controller.dart';
import '../widgets/code_step_view.dart';

/// Figma 04 · Connexion - code. The router leaves this screen once signed in.
class OtpLoginCodeScreen extends ConsumerWidget {
  const OtpLoginCodeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(otpLoginControllerProvider);
    final controller = ref.read(otpLoginControllerProvider.notifier);
    final failure = state.failure;
    return CodeStepView(
      phone: state.phone,
      isSubmitting: state.isSubmitting,
      errorMessage: failure == null ? null : loginFailureMessage(failure),
      onResend: () async {
        await controller.resendCode();
        return ref.read(otpLoginControllerProvider).failure?.retryAfter;
      },
      onChangeNumber: () => context.canPop() ? context.pop() : context.go(AppRoutes.loginSms),
      onCompleted: controller.verifyCode,
    );
  }
}
