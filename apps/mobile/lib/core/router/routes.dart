class Routes {
  static const splash = '/';
  static const authPhone = '/auth/phone';
  static const authOtp = '/auth/otp';
  static const onboardingProfile = '/onboarding/profile'; // legacy parent path
  static const onboardingProfileIdentity = '/onboarding/profile/identity';
  static const onboardingProfilePhoto = '/onboarding/profile/photo';
  static const onboardingProfileLocationRole = '/onboarding/profile/location-role';
  static const onboardingKycIntro = '/onboarding/kyc';
  static const onboardingKycDocFront = '/onboarding/kyc/doc-front';
  static const onboardingKycDocBack = '/onboarding/kyc/doc-back';
  static const onboardingKycSelfie = '/onboarding/kyc/selfie';
  static const onboardingKycReview = '/onboarding/kyc/review';
  static const onboardingKycPending = '/onboarding/kyc/pending';
  static const home = '/home';

  static const listingIntro            = '/listing';
  static const listingBasics           = '/listing/basics';
  static const listingSpecs            = '/listing/specs';
  static const listingEquipment        = '/listing/equipment';
  static const listingPhotos           = '/listing/photos';
  static const listingPhotosCapture    = '/listing/photos/capture';
  static const listingPricing          = '/listing/pricing';
  static const listingAvailability     = '/listing/availability';
  static const listingReview           = '/listing/review';
  static const listingPending          = '/listing/pending';
  static const listingDetail           = '/listing/:id/detail';
  static String listingDetailFor(String id) => '/listing/$id/detail';

  static const vehiclePublicDetail = '/vehicles/:id';
  static String vehiclePublicDetailFor(String id) => '/vehicles/$id';
}
