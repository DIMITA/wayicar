import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/application/auth_controller.dart';
import '../../features/auth/domain/auth_state.dart';
import '../../features/auth/presentation/phone_input_screen.dart';
import '../../features/auth/presentation/otp_input_screen.dart';
import '../../features/profile/application/current_user_provider.dart';
import '../../features/profile/domain/profile_step.dart';
import '../../features/profile/presentation/profile_step_identity_screen.dart';
import '../../features/profile/presentation/profile_step_photo_screen.dart';
import '../../features/profile/presentation/profile_step_location_role_screen.dart';
import '../../features/kyc/presentation/kyc_intro_screen.dart';
import '../../features/kyc/presentation/kyc_doc_capture_screen.dart';
import '../../features/kyc/presentation/kyc_selfie_screen.dart';
import '../../features/kyc/presentation/kyc_review_screen.dart';
import '../../features/kyc/presentation/kyc_pending_screen.dart';
import 'routes.dart';

const bool _skipKyc = bool.fromEnvironment('SKIP_KYC', defaultValue: false);

final routerProvider = Provider<GoRouter>((ref) {
  final auth = ref.watch(authControllerProvider);

  String? guard(BuildContext ctx, GoRouterState state) {
    final loc = state.matchedLocation;
    final isAuthRoute = loc.startsWith('/auth');
    final isOnboarding = loc.startsWith('/onboarding');

    switch (auth) {
      case AuthLoading():
        return loc == Routes.splash ? null : Routes.splash;
      case AuthUnauthenticated():
        return isAuthRoute ? null : Routes.authPhone;
      case AuthOtpSent():
        return loc == Routes.authOtp ? null : Routes.authOtp;
      case AuthAuthenticated():
        final userAsync = ref.watch(currentUserProvider);
        return userAsync.when(
          loading: () => loc == Routes.splash ? null : Routes.splash,
          // /users/me errored — token is dead or user was removed. Force back to phone auth.
          error: (_, __) => loc == Routes.authPhone ? null : Routes.authPhone,
          data: (u) {
            if (!u.profileComplete) {
              final step = resolveProfileStep(u);
              final target = switch (step) {
                ProfileStep.identity => Routes.onboardingProfileIdentity,
                ProfileStep.photo => Routes.onboardingProfilePhoto,
                ProfileStep.locationRole => Routes.onboardingProfileLocationRole,
                ProfileStep.complete => Routes.home,
              };
              return loc == target ? null : target;
            }
            if (_skipKyc) return loc == Routes.home ? null : Routes.home;
            if (u.kycStatus == 'approved') return loc == Routes.home ? null : Routes.home;
            if (u.kycStatus == 'submitted') return loc == Routes.onboardingKycPending ? null : Routes.onboardingKycPending;
            return isOnboarding && !loc.startsWith('/onboarding/profile') ? null : Routes.onboardingKycIntro;
          },
        );
    }
  }

  return GoRouter(
    initialLocation: Routes.splash,
    redirect: guard,
    routes: [
      GoRoute(path: Routes.splash, builder: (_, __) => const _Splash()),
      // Routes added in following tasks 5-10
      GoRoute(path: Routes.authPhone, builder: (_, __) => const PhoneInputScreen()),
      GoRoute(path: Routes.authOtp, builder: (_, __) => const OtpInputScreen()),
      GoRoute(path: Routes.onboardingProfileIdentity, builder: (_, __) => const ProfileStepIdentityScreen()),
      GoRoute(path: Routes.onboardingProfilePhoto, builder: (_, __) => const ProfileStepPhotoScreen()),
      GoRoute(path: Routes.onboardingProfileLocationRole, builder: (_, __) => const ProfileStepLocationRoleScreen()),
      GoRoute(path: Routes.onboardingKycIntro, builder: (_, __) => const KycIntroScreen()),
      GoRoute(path: Routes.onboardingKycDocFront, builder: (_, __) => const KycDocCaptureScreen(isBack: false)),
      GoRoute(path: Routes.onboardingKycDocBack, builder: (_, __) => const KycDocCaptureScreen(isBack: true)),
      GoRoute(path: Routes.onboardingKycSelfie, builder: (_, __) => const KycSelfieScreen()),
      GoRoute(path: Routes.onboardingKycReview, builder: (_, __) => const KycReviewScreen()),
      GoRoute(path: Routes.onboardingKycPending, builder: (_, __) => const KycPendingScreen()),
      GoRoute(path: Routes.home, builder: (_, __) => const _Placeholder(label: 'Home')),
    ],
  );
});

class _Splash extends StatelessWidget {
  const _Splash();
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: CircularProgressIndicator()));
}

class _Placeholder extends StatelessWidget {
  final String label;
  const _Placeholder({required this.label});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(label)), body: Center(child: Text(label)));
}
