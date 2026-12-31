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
  static const searchResults = '/explore/results';
  static const catalogVehiclePattern = '/explore/vehicle/:id';
  static const compare = '/explore/compare';
  static const favorites = '/explore/favorites';

  /// Booking (MFC-05). The detail lives in the « Réservations » tab; the
  /// steps that change it are full-screen.
  static const bookingRequestPattern = '/booking/request/:vehicleId';
  static const bookings = '/bookings';
  static const bookingPattern = '/bookings/:id';
  static const bookingProgressPattern = '/booking/:id/progress';
  static const bookingRentalPattern = '/booking/:id/rental';
  static const bookingAssistancePattern = '/booking/:id/assistance';
  static const bookingAccidentPattern = '/booking/:id/accident';
  static const bookingCancelledPattern = '/booking/:id/cancelled';
  static const conversationPattern = '/booking/:id/conversation';
  static const bookingPaymentPattern = '/booking/:id/payment';
  static const bookingCancelPattern = '/booking/:id/cancel';
  static const bookingChangePattern = '/booking/:id/change';
  static const bookingInspectionPattern = '/booking/:id/inspection/:phase';
  static const bookingReturnPattern = '/booking/:id/return';
  static const bookingFeesPaymentPattern = '/booking/:id/return/payment';
  static const bookingDisputePattern = '/booking/:id/dispute';
  static const bookingReviewPattern = '/booking/:id/review';
  static const bookingHistoryPattern = '/booking/:id/history';
  static const bookingFinancesPattern = '/booking/:id/finances';
  static const messages = '/messages';
  static const archivedMessages = '/conversations/archives';
  static const assistant = '/assistant';
  static const quickReplies = '/conversations/reponses-rapides';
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

  static const ownerDashboard = '/profile/owner';

  /// Tools of the owner (MFC-12) and fleets managed for someone (WF-36).
  static const ownerTools = '/owner-tools';
  static const ownerStatistics = '/owner-tools/statistics';
  static const ownerAdvice = '/owner-tools/advice';
  static const fleetCalendar = '/owner-tools/calendar';
  static const promoCodes = '/owner-tools/promo-codes';
  static const ownerReports = '/owner-tools/reports';
  static const fleetManagers = '/owner-tools/managers';
  static const fleetMemberships = '/fleets';

  /// Company accounts (WF-40).
  static const companies = '/companies';
  static const companyPattern = '/companies/:id';
  static String company(String id) => '/companies/$id';

  /// An invitation comes from a fleet or a company.
  static const invitations = '/invitations';

  static const recommendations = '/explore/for-you';
  static const invoices = '/payments/invoices';
  static const dataExport = '/settings/data-export';
  static const deleteAccount = '/settings/delete';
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
  static const vehicleServicePlansPattern = '/vehicles/:id/service-plans';
  static String vehicleServicePlans(String id) => '/vehicles/$id/service-plans';
  static const vehicleCalendarLinkPattern = '/vehicles/:id/calendar-link';
  static String vehicleCalendarLink(String id) => '/vehicles/$id/calendar-link';
  static const vehicleTrackerPattern = '/vehicles/:id/tracker';
  static String vehicleTracker(String id) => '/vehicles/$id/tracker';

  static String vehicle(String id) => '$vehicles/$id';
  static String vehicleSection(String id, String section) => '${vehicle(id)}/edit/$section';
  static String vehiclePhotos(String id) => '${vehicle(id)}/photos';
  static String vehicleDocuments(String id) => '${vehicle(id)}/documents';
  static String vehicleDocument(String id, String type) => '${vehicle(id)}/documents/$type';
  static String vehicleCalendar(String id) => '${vehicle(id)}/calendar';
  static String vehiclePriceRules(String id) => '${vehicle(id)}/price-rules';
  static String vehicleMaintenance(String id) => '${vehicle(id)}/maintenance';
  static String vehicleHistory(String id) => '${vehicle(id)}/history';

  static String catalogVehicle(String id) => '$explore/vehicle/$id';
  /// [startAt] and [endAt]: the dates chosen on the vehicle sheet, if any.
  static String bookingRequest(String vehicleId, {DateTime? startAt, DateTime? endAt}) => Uri(
        path: '/booking/request/$vehicleId',
        queryParameters: startAt == null || endAt == null
            ? null
            : {'startAt': startAt.toUtc().toIso8601String(), 'endAt': endAt.toUtc().toIso8601String()},
      ).toString();

  static String booking(String id) => '$bookings/$id';
  /// Figma 21, 22, 23 and 28.
  static String bookingRental(String id) => '/booking/$id/rental';
  static String bookingAssistance(String id) => '/booking/$id/assistance';
  static String bookingAccident(String id) => '/booking/$id/accident';
  static String bookingCancelled(String id) => '/booking/$id/cancelled';
  static String conversation(String bookingId) => '/booking/$bookingId/conversation';

  /// Figma 08b then 08c: the request sent, then accepted.
  static String bookingProgress(String id) => '/booking/$id/progress';
  static String bookingPayment(String id, {String? changeId}) =>
      Uri(path: '/booking/$id/payment', queryParameters: changeId == null ? null : {'changeId': changeId}).toString();
  static String bookingCancel(String id) => '/booking/$id/cancel';
  static String bookingChange(String id) => '/booking/$id/change';

  /// [step]: `check-in` or `check-out`.
  static String bookingInspection(String id, String phase) => '/booking/$id/inspection/$phase';
  static String bookingReturn(String id) => '/booking/$id/return';
  static String bookingFeesPayment(String id) => '/booking/$id/return/payment';
  static String bookingDispute(String id) => '/booking/$id/dispute';
  static String bookingReview(String id, {int? rating}) =>
      Uri(path: '/booking/$id/review', queryParameters: rating == null ? null : {'rating': '$rating'}).toString();
  static String bookingHistory(String id) => '/booking/$id/history';
  static String bookingFinances(String id) => '/booking/$id/finances';

  /// Payments (MFC-06): history, receipts, and the owner's payouts.
  static const payments = '/payments';
  static const transactions = '/payments/transactions';
  static const receipts = '/payments/receipts';
  static const wallet = '/payments/wallet';
  static const referral = '/payments/referral';
  static const walletTopUp = '/payments/wallet/top-up';
  static const walletWithdrawal = '/payments/wallet/withdrawal';
  static const receiptPattern = '/payments/receipts/:id';
  static const earnings = '/payments/earnings';
  static const payoutAccount = '/payments/payout-account';
  static const transactionPattern = '/payments/transactions/:id';
  static const payoutPattern = '/payments/payouts/:id';

  static String transaction(String id) => '$transactions/$id';
  static String payout(String id) => '$payments/payouts/$id';

  static String receipt(String id) => '$receipts/$id';

  /// Contracts (MFC-07): « Mes contrats », a document to read and sign, its
  /// proof file.
  static const contracts = '/contracts';
  static const contractDocumentPattern = '/contracts/documents/:id';
  static const contractProofPattern = '/contracts/documents/:id/proof';

  static String contractDocument(String id) => '$contracts/documents/$id';
  static String contractProof(String id) => '${contractDocument(id)}/proof';

  /// Disputes (MFC-11, ECR-16): the cases of the user, or of one booking, and one case.
  static const disputes = '/disputes';
  static const disputePattern = '/disputes/:id';

  static String dispute(String id) => '$disputes/$id';
  static String disputesOfBooking(String bookingId) =>
      Uri(path: disputes, queryParameters: {'bookingId': bookingId}).toString();

  /// Notifications (MFC-09): the centre and the preferences.
  static const notifications = '/notifications';
  static const myReviews = '/reviews';
  static const notificationPreferences = '/notifications/preferences';

  static const settings = '/settings';
  static const changePassword = '/settings/password';
  static const securityHistory = '/settings/security';
  static const deactivate = '/settings/deactivate';

  static const home = explore;

  static const _publicPrefixes = ['/welcome', '/register', '/login', '/forgot-password'];

  /// Reachable without a session.
  static bool isPublic(String path) => _publicPrefixes.any(path.startsWith);

  /// The catalogue: visitors search and view without an account (MFC-04).
  static bool isOpenToVisitors(String path) => path == explore || path.startsWith('$explore/');

  /// First screen: the welcome screen for a visitor, Explorer otherwise.
  static String initialFor({required bool signedIn}) => signedIn ? home : welcome;

  /// Where the router sends a signed-in user who lands on [path], or null.
  /// Sign-up ends with a confirmation screen, so `/register/*` leads there.
  static String? redirectWhenSignedIn(String path) {
    if (path == registerDone) return null;
    if (path.startsWith('/register')) return registerDone;
    return isPublic(path) ? home : null;
  }
}
