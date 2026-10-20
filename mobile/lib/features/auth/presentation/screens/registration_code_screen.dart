import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../registration_controller.dart';
import '../widgets/code_step_view.dart';

class RegistrationCodeScreen extends ConsumerWidget {
  const RegistrationCodeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(registrationControllerProvider);
    final controller = ref.read(registrationControllerProvider.notifier);
    return CodeStepView(
      phone: state.phone,
      isSubmitting: state.isSubmitting,
      errorMessage: state.failure == null ? null : failureMessageWithDelay(state.failure!),
      onResend: () async {
        await controller.resendCode();
        return ref.read(registrationControllerProvider).failure?.retryAfter;
      },
      onChangeNumber: () => context.canPop() ? context.pop() : context.go(AppRoutes.registerPhone),
      onCompleted: (code) async {
        final verified = await controller.verifyCode(code);
        if (verified && context.mounted) context.push(AppRoutes.registerEmail);
      },
    );
  }
}
