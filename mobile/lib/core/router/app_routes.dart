/// Every path of the app. Screens navigate with these, never with literals.
abstract final class AppRoutes {
  static const welcome = '/welcome';

  static const registerPhone = '/register/phone';
  static const registerCode = '/register/code';
  static const registerEmail = '/register/email';
  static const registerPassword = '/register/password';
  static const registerIdentity = '/register/identity';
  static const registerTerms = '/register/terms';
  static const registerRole = '/register/role';
  static const registerDone = '/register/done';

  static const login = '/login';
  static const loginSms = '/login/sms';
  static const loginSmsCode = '/login/sms/code';
  static const forgotPassword = '/forgot-password';
  static const resetPassword = '/forgot-password/reset';

  static const explore = '/explore';
  static const bookings = '/bookings';
  static const messages = '/messages';
  static const profile = '/profile';
  static const profileEdit = '/profile/edit';
  static const profileEmail = '/profile/email';

  static const kyc = '/kyc';
  static const kycIdentity = '/kyc/identity';
  static const kycIdentityPhotos = '/kyc/identity/photos';
  static const kycIdentityDetails = '/kyc/identity/details';
  static const kycLicencePhotos = '/kyc/licence/photos';
  static const kycLicenceDetails = '/kyc/licence/details';
  static const kycSelfie = '/kyc/selfie';
  static const kycReview = '/kyc/review';
  static const kycAppeal = '/kyc/appeal';

  static const vehicles = '/vehicles';
  static const vehicleNew = '/vehicles/new';
  static const vehiclePattern = '/vehicles/:id';
  static const vehicleSectionPattern = '/vehicles/:id/edit/:section';
  static const vehiclePhotosPattern = '/vehicles/:id/photos';
  static const vehicleDocumentsPattern = '/vehicles/:id/documents';
  static const vehicleDocumentPattern = '/vehicles/:id/documents/:type';
  static const vehicleCalendarPattern = '/vehicles/:id/calendar';
  static const vehiclePriceRulesPattern = '/vehicles/:id/price-rules';
  static const vehicleMaintenancePattern = '/vehicles/:id/maintenance';
  static const vehicleHistoryPattern = '/vehicles/:id/history';

  static String vehicle(String id) => '$vehicles/$id';
  static String vehicleSection(String id, String section) => '${vehicle(id)}/edit/$section';
  static String vehiclePhotos(String id) => '${vehicle(id)}/photos';
  static String vehicleDocuments(String id) => '${vehicle(id)}/documents';
  static String vehicleDocument(String id, String type) => '${vehicle(id)}/documents/$type';
  static String vehicleCalendar(String id) => '${vehicle(id)}/calendar';
  static String vehiclePriceRules(String id) => '${vehicle(id)}/price-rules';
  static String vehicleMaintenance(String id) => '${vehicle(id)}/maintenance';
  static String vehicleHistory(String id) => '${vehicle(id)}/history';

  static const settings = '/settings';
  static const changePassword = '/settings/password';
  static const securityHistory = '/settings/security';
  static const deactivate = '/settings/deactivate';

  static const home = explore;

  static const _publicPrefixes = ['/welcome', '/register', '/login', '/forgot-password'];

  /// Reachable without a session.
  static bool isPublic(String path) => _publicPrefixes.any(path.startsWith);

  /// Where the router sends a signed-in user who lands on [path], or null.
  /// Sign-up ends with a confirmation screen, so `/register/*` leads there.
  static String? redirectWhenSignedIn(String path) {
    if (path == registerDone) return null;
    if (path.startsWith('/register')) return registerDone;
    return isPublic(path) ? home : null;
  }
}
