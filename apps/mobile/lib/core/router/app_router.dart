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
import '../../features/home/presentation/home_shell.dart';
import '../../features/home/presentation/trip_tracking_screen.dart';
import '../../features/listing/presentation/listing_intro_screen.dart';
import '../../features/listing/presentation/listing_step1_basics_screen.dart';
import '../../features/listing/presentation/listing_step2_specs_screen.dart';
import '../../features/listing/presentation/listing_step3_equipment_screen.dart';
import '../../features/listing/presentation/listing_step4_photos_screen.dart';
import '../../features/listing/presentation/listing_step4_camera_screen.dart';
import '../../features/listing/presentation/listing_step5_pricing_screen.dart';
import '../../features/listing/presentation/listing_step6_availability_screen.dart';
import '../../features/listing/presentation/listing_review_screen.dart';
import '../../features/listing/presentation/listing_pending_screen.dart';
import '../../features/listing/presentation/vehicle_detail_screen.dart';
import '../../features/listing/domain/vehicle_summary.dart';
import '../../features/search/presentation/public_vehicle_detail_screen.dart';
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
                ProfileStep.locationRole =>
                  Routes.onboardingProfileLocationRole,
                ProfileStep.complete => Routes.home,
              };
              return loc == target ? null : target;
            }
            final isListing = loc.startsWith('/listing');
            if (isListing && u.role != 'host' && u.role != 'both') {
              return Routes.home;
            }
            // Approved hosts may navigate freely within /listing.
            if (isListing && u.kycStatus == 'approved') return null;
            // In dev with SKIP_KYC, also let hosts/both access /listing.
            if (isListing && _skipKyc) return null;
            if (_skipKyc) return loc == Routes.home ? null : Routes.home;
            // Public vehicle detail is accessible to any authenticated user.
            if (loc.startsWith('/vehicles/')) return null;
            if (loc == Routes.tripTracking) return null;
            if (u.kycStatus == 'approved') {
              return loc == Routes.home ? null : Routes.home;
            }
            if (u.kycStatus == 'submitted') {
              return loc == Routes.onboardingKycPending
                  ? null
                  : Routes.onboardingKycPending;
            }
            return isOnboarding && !loc.startsWith('/onboarding/profile')
                ? null
                : Routes.onboardingKycIntro;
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
      GoRoute(
          path: Routes.authPhone, builder: (_, __) => const PhoneInputScreen(),),
      GoRoute(path: Routes.authOtp, builder: (_, __) => const OtpInputScreen()),
      GoRoute(
          path: Routes.onboardingProfileIdentity,
          builder: (_, __) => const ProfileStepIdentityScreen(),),
      GoRoute(
          path: Routes.onboardingProfilePhoto,
          builder: (_, __) => const ProfileStepPhotoScreen(),),
      GoRoute(
          path: Routes.onboardingProfileLocationRole,
          builder: (_, __) => const ProfileStepLocationRoleScreen(),),
      GoRoute(
          path: Routes.onboardingKycIntro,
          builder: (_, __) => const KycIntroScreen(),),
      GoRoute(
          path: Routes.onboardingKycDocFront,
          builder: (_, __) => const KycDocCaptureScreen(isBack: false),),
      GoRoute(
          path: Routes.onboardingKycDocBack,
          builder: (_, __) => const KycDocCaptureScreen(isBack: true),),
      GoRoute(
          path: Routes.onboardingKycSelfie,
          builder: (_, __) => const KycSelfieScreen(),),
      GoRoute(
          path: Routes.onboardingKycReview,
          builder: (_, __) => const KycReviewScreen(),),
      GoRoute(
          path: Routes.onboardingKycPending,
          builder: (_, __) => const KycPendingScreen(),),
      GoRoute(path: Routes.home, builder: (_, __) => const HomeShell()),
      GoRoute(
          path: Routes.tripTracking,
          builder: (_, __) => const TripTrackingScreen(),),
      GoRoute(
          path: Routes.listingIntro,
          builder: (_, __) => const ListingIntroScreen(),),
      GoRoute(
          path: Routes.listingBasics,
          builder: (_, __) => const ListingStep1BasicsScreen(),),
      GoRoute(
          path: Routes.listingSpecs,
          builder: (_, __) => const ListingStep2SpecsScreen(),),
      GoRoute(
          path: Routes.listingEquipment,
          builder: (_, __) => const ListingStep3EquipmentScreen(),),
      GoRoute(
          path: Routes.listingPhotos,
          builder: (_, __) => const ListingStep4PhotosScreen(),),
      GoRoute(
          path: Routes.listingPhotosCapture,
          builder: (_, __) => const ListingStep4CameraScreen(),),
      GoRoute(
          path: Routes.listingPricing,
          builder: (_, __) => const ListingStep5PricingScreen(),),
      GoRoute(
          path: Routes.listingAvailability,
          builder: (_, __) => const ListingStep6AvailabilityScreen(),),
      GoRoute(
          path: Routes.listingReview,
          builder: (_, __) => const ListingReviewScreen(),),
      GoRoute(
          path: Routes.listingPending,
          builder: (_, __) => const ListingPendingScreen(),),
      GoRoute(
        path: Routes.listingDetail,
        builder: (context, state) {
          final vehicle = state.extra as VehicleSummary?;
          return VehicleDetailScreen(
            vehicleId: state.pathParameters['id']!,
            initial: vehicle,
          );
        },
      ),
      GoRoute(
        path: Routes.vehiclePublicDetail,
        builder: (context, state) {
          final id = state.pathParameters['id']!;
          return PublicVehicleDetailScreen(vehicleId: id);
        },
      ),
    ],
  );
});

class _Splash extends StatelessWidget {
  const _Splash();
  @override
  Widget build(BuildContext context) =>
      const Scaffold(body: Center(child: CircularProgressIndicator()));
}
