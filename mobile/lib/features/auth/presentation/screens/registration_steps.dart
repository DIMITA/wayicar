import '../../../../core/router/app_routes.dart';
import '../registration_controller.dart';

String routeForRegistrationStep(RegistrationStep step) => switch (step) {
      RegistrationStep.phone => AppRoutes.registerPhone,
      RegistrationStep.otp => AppRoutes.registerCode,
      RegistrationStep.email => AppRoutes.registerEmail,
      RegistrationStep.password => AppRoutes.registerPassword,
      RegistrationStep.identity => AppRoutes.registerIdentity,
      RegistrationStep.terms => AppRoutes.registerTerms,
      RegistrationStep.role => AppRoutes.registerRole,
    };

/// Error codes shown on each step after the API sent the user back to it.
const registrationErrorCodesByStep = {
  RegistrationStep.email: {'EMAIL_INVALID', 'EMAIL_ALREADY_USED'},
  RegistrationStep.password: {'PASSWORD_WEAK'},
  RegistrationStep.terms: {'TERMS_NOT_ACCEPTED'},
};
