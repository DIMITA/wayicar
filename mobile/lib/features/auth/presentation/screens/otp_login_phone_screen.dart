import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../otp_login_controller.dart';
import '../widgets/phone_step_view.dart';

/// Figma 03 · Connexion - numéro.
class OtpLoginPhoneScreen extends ConsumerWidget {
  const OtpLoginPhoneScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(otpLoginControllerProvider);
    return PhoneStepView(
      headerTitle: 'Connexion',
      subtitle: 'Nous vous envoyons un code pour vérifier votre compte. Pas de mot de passe à retenir.',
      isSubmitting: state.isSubmitting,
      failure: state.failure,
      onSubmit: (rawPhone, country) async {
        final sent = await ref
            .read(otpLoginControllerProvider.notifier)
            .requestCode(rawPhone: rawPhone, country: country);
        if (sent && context.mounted) context.push(AppRoutes.loginSmsCode);
      },
    );
  }
}
