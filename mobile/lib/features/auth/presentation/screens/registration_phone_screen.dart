import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../registration_controller.dart';
import '../widgets/phone_step_view.dart';

class RegistrationPhoneScreen extends ConsumerWidget {
  const RegistrationPhoneScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(registrationControllerProvider);
    return PhoneStepView(
      headerTitle: 'Créer un compte',
      initialCountry: state.country,
      isSubmitting: state.isSubmitting,
      failure: state.failure,
      onSubmit: (rawPhone, country) async {
        final sent = await ref
            .read(registrationControllerProvider.notifier)
            .sendCode(rawPhone: rawPhone, country: country);
        if (sent && context.mounted) context.push(AppRoutes.registerCode);
      },
    );
  }
}
