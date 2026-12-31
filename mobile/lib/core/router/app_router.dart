import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/disputes/presentation/screens/dispute_case_screen.dart';
import '../../features/disputes/presentation/screens/disputes_screen.dart';
import '../../features/assistant/assistant_screen.dart';
import '../../features/auth/presentation/screens/forgot_password_screen.dart';
import '../../features/auth/presentation/screens/login_screen.dart';
import '../../features/auth/presentation/screens/otp_login_code_screen.dart';
import '../../features/auth/presentation/screens/otp_login_phone_screen.dart';
import '../../features/auth/presentation/screens/registration_code_screen.dart';
import '../../features/auth/presentation/screens/registration_done_screen.dart';
import '../../features/auth/presentation/screens/registration_email_screen.dart';
import '../../features/auth/presentation/screens/registration_identity_screen.dart';
import '../../features/auth/presentation/screens/registration_password_screen.dart';
import '../../features/auth/presentation/screens/registration_phone_screen.dart';
import '../../features/auth/presentation/screens/registration_role_screen.dart';
import '../../features/auth/presentation/screens/registration_terms_screen.dart';
import '../../features/auth/presentation/screens/reset_password_screen.dart';
import '../../features/auth/presentation/screens/welcome_screen.dart';
import '../../features/auth/presentation/session_controller.dart';
import '../../features/bookings/presentation/screens/accident_screen.dart';
import '../../features/bookings/presentation/screens/assistance_screen.dart';
import '../../features/bookings/presentation/screens/booking_change_screen.dart';
import '../../features/bookings/presentation/screens/cancelled_by_owner_screen.dart';
import '../../features/bookings/presentation/screens/current_rental_screen.dart';
import '../../features/bookings/presentation/screens/booking_detail_screen.dart';
import '../../features/bookings/presentation/screens/booking_history_screen.dart';
import '../../features/bookings/presentation/screens/booking_payment_screen.dart';
import '../../features/bookings/presentation/screens/booking_progress_screen.dart';
import '../../features/bookings/presentation/screens/booking_request_screen.dart';
import '../../features/bookings/presentation/screens/bookings_screen.dart';
import '../../features/bookings/presentation/screens/cancel_booking_screen.dart';
import '../../features/bookings/presentation/screens/dispute_screen.dart';
import '../../features/contracts/presentation/screens/contract_document_screen.dart';
import '../../features/contracts/presentation/screens/contract_proof_screen.dart';
import '../../features/contracts/presentation/screens/my_contracts_screen.dart';
import '../../features/home/presentation/home_shell.dart';
import '../../features/messaging/presentation/conversation_screen.dart';
import '../../features/messaging/presentation/messages_screen.dart';
import '../../features/messaging/presentation/quick_replies_screen.dart';
import '../../features/inspections/domain/inspection.dart';
import '../../features/inspections/presentation/screens/fees_payment_screen.dart';
import '../../features/inspections/presentation/screens/inspection_screen.dart';
import '../../features/inspections/presentation/screens/return_summary_screen.dart';
import '../../features/kyc/domain/kyc_document.dart';
import '../../features/kyc/presentation/screens/identity_details_screen.dart';
import '../../features/kyc/presentation/screens/identity_type_screen.dart';
import '../../features/kyc/presentation/screens/kyc_appeal_screen.dart';
import '../../features/kyc/presentation/screens/kyc_hub_screen.dart';
import '../../features/kyc/presentation/screens/kyc_photos_screen.dart';
import '../../features/kyc/presentation/screens/kyc_review_screen.dart';
import '../../features/kyc/presentation/screens/kyc_selfie_screen.dart';
import '../../features/kyc/presentation/screens/licence_details_screen.dart';
import '../../features/notifications/presentation/screens/notification_center_screen.dart';
import '../../features/referral/presentation/referral_screen.dart';
import '../../features/reviews/presentation/screens/my_reviews_screen.dart';
import '../../features/reviews/presentation/screens/review_screen.dart';
import '../../features/notifications/presentation/screens/notification_preferences_screen.dart';
import '../../features/owner_tools/presentation/fleet_calendar_screen.dart';
import '../../features/owner_tools/presentation/fleet_managers_screen.dart';
import '../../features/owner_tools/presentation/fleet_memberships_screen.dart';
import '../../features/owner_tools/presentation/owner_advice_screen.dart';
import '../../features/owner_tools/presentation/owner_reports_screen.dart';
import '../../features/owner_tools/presentation/owner_statistics_screen.dart';
import '../../features/owner_tools/presentation/owner_tools_screen.dart';
import '../../features/owner_tools/presentation/promo_codes_screen.dart';
import '../../features/payments/presentation/screens/booking_financials_screen.dart';
import '../../features/owner/presentation/screens/owner_dashboard_screen.dart';
import '../../features/payments/presentation/screens/earnings_screen.dart';
import '../../features/payments/presentation/screens/payments_hub_screen.dart';
import '../../features/payments/presentation/screens/payout_account_screen.dart';
import '../../features/payments/presentation/screens/payout_detail_screen.dart';
import '../../features/payments/presentation/screens/receipt_screen.dart';
import '../../features/payments/presentation/screens/receipts_screen.dart';
import '../../features/payments/presentation/screens/transaction_detail_screen.dart';
import '../../features/payments/presentation/screens/transactions_screen.dart';
import '../../features/payments/presentation/screens/wallet_screen.dart';
import '../../features/payments/presentation/screens/wallet_transfer_screen.dart';
import '../../features/profile/presentation/screens/edit_profile_screen.dart';
import '../../features/profile/presentation/screens/email_screen.dart';
import '../../features/profile/presentation/screens/profile_screen.dart';
import '../../features/search/presentation/screens/catalog_vehicle_screen.dart';
import '../../features/search/presentation/screens/compare_screen.dart';
import '../../features/search/presentation/screens/explore_screen.dart';
import '../../features/search/presentation/screens/favorites_screen.dart';
import '../../features/search/presentation/screens/search_results_screen.dart';
import '../../features/settings/presentation/screens/change_password_screen.dart';
import '../../features/settings/presentation/screens/deactivate_account_screen.dart';
import '../../features/settings/presentation/screens/security_history_screen.dart';
import '../../features/settings/presentation/screens/settings_screen.dart';
import '../../features/vehicles/domain/vehicle_codes.dart';
import '../../features/vehicles/presentation/screens/my_vehicles_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_calendar_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_detail_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_document_upload_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_history_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_maintenance_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_media_screens.dart';
import '../../features/vehicles/presentation/screens/vehicle_price_rules_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_section_edit_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_wizard_screen.dart';
import 'app_routes.dart';
import '../../features/companies/presentation/companies_screen.dart';
import '../../features/companies/presentation/company_screen.dart';
import '../../features/companies/presentation/invitations_screen.dart';
import '../../features/search/presentation/screens/recommendations_screen.dart';
import '../../features/settings/presentation/screens/data_export_screen.dart';
import '../../features/settings/presentation/screens/delete_account_screen.dart';
import '../../features/vehicles/presentation/screens/service_plans_screen.dart';
import '../../features/vehicles/presentation/screens/calendar_link_screen.dart';
import '../../features/vehicles/presentation/screens/vehicle_tracker_screen.dart';

/// Where the session state sends [location], or null to stay.
String? sessionRedirect(SessionStatus status, String location) => switch (status) {
      SessionStatus.unauthenticated =>
        AppRoutes.isPublic(location) || AppRoutes.isOpenToVisitors(location) ? null : AppRoutes.welcome,
      SessionStatus.authenticated => AppRoutes.redirectWhenSignedIn(location),
    };

GoRoute _route(String path, Widget screen) => GoRoute(path: path, builder: (_, _) => screen);

/// A route of one booking (`:id`).
GoRoute _bookingRoute(String path, Widget Function(String id, GoRouterState state) screen) =>
    GoRoute(path: path, builder: (_, state) => screen(state.pathParameters['id']!, state));

DateTime? _instantParameter(GoRouterState state, String name) =>
    DateTime.tryParse(state.uri.queryParameters[name] ?? '');

/// A route of one vehicle (`:id`).
GoRoute _vehicleRoute(String path, Widget Function(String id, GoRouterState state) screen) =>
    GoRoute(path: path, builder: (_, state) => screen(state.pathParameters['id']!, state));

final routerProvider = Provider<GoRouter>((ref) {
  final session = ValueNotifier(ref.read(sessionControllerProvider));
  ref.listen(sessionControllerProvider, (_, next) => session.value = next);

  final router = GoRouter(
    initialLocation: AppRoutes.initialFor(signedIn: session.value == SessionStatus.authenticated),
    refreshListenable: session,
    redirect: (_, state) => sessionRedirect(session.value, state.matchedLocation),
    routes: [
      _route(AppRoutes.welcome, const WelcomeScreen()),
      _route(AppRoutes.registerPhone, const RegistrationPhoneScreen()),
      _route(AppRoutes.registerCode, const RegistrationCodeScreen()),
      _route(AppRoutes.registerEmail, const RegistrationEmailScreen()),
      _route(AppRoutes.registerPassword, const RegistrationPasswordScreen()),
      _route(AppRoutes.registerIdentity, const RegistrationIdentityScreen()),
      _route(AppRoutes.registerTerms, const RegistrationTermsScreen()),
      _route(AppRoutes.registerRole, const RegistrationRoleScreen()),
      _route(AppRoutes.registerDone, const RegistrationDoneScreen()),
      _route(AppRoutes.login, const LoginScreen()),
      _route(AppRoutes.loginSms, const OtpLoginPhoneScreen()),
      _route(AppRoutes.loginSmsCode, const OtpLoginCodeScreen()),
      _route(AppRoutes.forgotPassword, const ForgotPasswordScreen()),
      _route(AppRoutes.resetPassword, const ResetPasswordScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => HomeShell(navigationShell: shell),
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.explore,
              builder: (_, _) => const ExploreScreen(),
              routes: [
                GoRoute(path: 'results', builder: (_, _) => const SearchResultsScreen()),
                GoRoute(
                  path: 'vehicle/:id',
                  builder: (_, state) => CatalogVehicleScreen(vehicleId: state.pathParameters['id']!),
                ),
                GoRoute(path: 'for-you', builder: (_, _) => const RecommendationsScreen()),
                GoRoute(path: 'compare', builder: (_, _) => const CompareScreen()),
                GoRoute(path: 'favorites', builder: (_, _) => const FavoritesScreen()),
              ],
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.bookings,
              builder: (_, _) => const BookingsScreen(),
              routes: [
                GoRoute(
                  path: ':id',
                  builder: (_, state) => BookingDetailScreen(bookingId: state.pathParameters['id']!),
                ),
              ],
            ),
          ]),
          StatefulShellBranch(routes: [_route(AppRoutes.messages, const MessagesScreen())]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.profile,
              builder: (_, _) => const ProfileScreen(),
              routes: [GoRoute(path: 'owner', builder: (_, _) => const OwnerDashboardScreen())],
            ),
          ]),
          StatefulShellBranch(routes: [_route(AppRoutes.vehicles, const MyVehiclesScreen())]),
        ],
      ),
      GoRoute(
        path: AppRoutes.bookingRequestPattern,
        builder: (_, state) => BookingRequestScreen(
          vehicleId: state.pathParameters['vehicleId']!,
          startAt: _instantParameter(state, 'startAt'),
          endAt: _instantParameter(state, 'endAt'),
        ),
      ),
      _bookingRoute(AppRoutes.bookingRentalPattern, (id, _) => CurrentRentalScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingAssistancePattern, (id, _) => AssistanceScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingAccidentPattern, (id, _) => AccidentScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingCancelledPattern, (id, _) => CancelledByOwnerScreen(bookingId: id)),
      _bookingRoute(AppRoutes.conversationPattern, (id, _) => ConversationScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingProgressPattern, (id, _) => BookingProgressScreen(bookingId: id)),
      _bookingRoute(
        AppRoutes.bookingPaymentPattern,
        (id, state) => BookingPaymentScreen(bookingId: id, changeId: state.uri.queryParameters['changeId']),
      ),
      _bookingRoute(AppRoutes.bookingCancelPattern, (id, _) => CancelBookingScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingChangePattern, (id, _) => BookingChangeScreen(bookingId: id)),
      _bookingRoute(
        AppRoutes.bookingInspectionPattern,
        (id, state) => InspectionScreen(bookingId: id, phase: InspectionPhase.fromPath(state.pathParameters['phase'])),
      ),
      _bookingRoute(AppRoutes.bookingFeesPaymentPattern, (id, _) => FeesPaymentScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingReturnPattern, (id, _) => ReturnSummaryScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingDisputePattern, (id, _) => DisputeScreen(bookingId: id)),
      _bookingRoute(
        AppRoutes.bookingReviewPattern,
        (id, state) => ReviewScreen(bookingId: id, initialRating: int.tryParse(state.uri.queryParameters['rating'] ?? '')),
      ),
      _bookingRoute(AppRoutes.bookingHistoryPattern, (id, _) => BookingHistoryScreen(bookingId: id)),
      _bookingRoute(AppRoutes.bookingFinancesPattern, (id, _) => BookingFinancialsScreen(bookingId: id)),
      _route(AppRoutes.payments, const PaymentsHubScreen()),
      _route(AppRoutes.transactions, const TransactionsScreen()),
      _route(AppRoutes.receipts, const ReceiptsScreen()),
      _route(AppRoutes.invoices, const ReceiptsScreen.invoices()),
      _route(AppRoutes.wallet, const WalletScreen()),
      _route(AppRoutes.archivedMessages, const MessagesScreen(archived: true)),
      _route(AppRoutes.assistant, const AssistantScreen()),
      _route(AppRoutes.quickReplies, const QuickRepliesScreen()),
      _route(AppRoutes.referral, const ReferralScreen()),
      _route(AppRoutes.ownerTools, const OwnerToolsScreen()),
      _route(AppRoutes.ownerStatistics, const OwnerStatisticsScreen()),
      _route(AppRoutes.ownerAdvice, const OwnerAdviceScreen()),
      _route(AppRoutes.fleetCalendar, const FleetCalendarScreen()),
      _route(AppRoutes.promoCodes, const PromoCodesScreen()),
      _route(AppRoutes.ownerReports, const OwnerReportsScreen()),
      _route(AppRoutes.fleetManagers, const FleetManagersScreen()),
      _route(AppRoutes.fleetMemberships, const FleetMembershipsScreen()),
      _route(AppRoutes.companies, const CompaniesScreen()),
      GoRoute(path: AppRoutes.companyPattern, builder: (_, state) => CompanyScreen(companyId: state.pathParameters['id']!)),
      _route(AppRoutes.invitations, const InvitationsScreen()),
      _route(AppRoutes.walletTopUp, const WalletTransferScreen.topUp()),
      _route(AppRoutes.walletWithdrawal, const WalletTransferScreen.withdrawal()),
      GoRoute(
        path: AppRoutes.receiptPattern,
        builder: (_, state) => ReceiptScreen(receiptId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: AppRoutes.transactionPattern,
        builder: (_, state) => TransactionDetailScreen(transactionId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: AppRoutes.payoutPattern,
        builder: (_, state) => PayoutDetailScreen(payoutId: state.pathParameters['id']!),
      ),
      _route(AppRoutes.earnings, const EarningsScreen()),
      _route(AppRoutes.contracts, const MyContractsScreen()),
      GoRoute(
        path: AppRoutes.contractDocumentPattern,
        builder: (_, state) => ContractDocumentScreen(documentId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: AppRoutes.contractProofPattern,
        builder: (_, state) => ContractProofScreen(documentId: state.pathParameters['id']!),
      ),
      _route(AppRoutes.payoutAccount, const PayoutAccountScreen()),
      _route(AppRoutes.vehicleNew, const VehicleWizardScreen()),
      _vehicleRoute(AppRoutes.vehiclePattern, (id, _) => VehicleDetailScreen(vehicleId: id)),
      _vehicleRoute(
        AppRoutes.vehicleSectionPattern,
        (id, state) => VehicleSectionEditScreen(
          vehicleId: id,
          section: VehicleSection.fromName(state.pathParameters['section']) ?? VehicleSection.identity,
        ),
      ),
      _vehicleRoute(AppRoutes.vehiclePhotosPattern, (id, _) => VehiclePhotosScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleDocumentsPattern, (id, _) => VehicleDocumentsScreen(vehicleId: id)),
      _vehicleRoute(
        AppRoutes.vehicleDocumentPattern,
        (id, state) => VehicleDocumentUploadScreen(
          vehicleId: id,
          type: VehicleDocumentType.fromApi(state.pathParameters['type']) ?? VehicleDocumentType.registration,
        ),
      ),
      _vehicleRoute(AppRoutes.vehicleCalendarPattern, (id, _) => VehicleCalendarScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehiclePriceRulesPattern, (id, _) => VehiclePriceRulesScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleMaintenancePattern, (id, _) => VehicleMaintenanceScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleHistoryPattern, (id, _) => VehicleHistoryScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleServicePlansPattern, (id, _) => ServicePlansScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleCalendarLinkPattern, (id, _) => CalendarLinkScreen(vehicleId: id)),
      _vehicleRoute(AppRoutes.vehicleTrackerPattern, (id, _) => VehicleTrackerScreen(vehicleId: id)),
      _route(AppRoutes.profileEdit, const EditProfileScreen()),
      _route(AppRoutes.profileEmail, const EmailScreen()),
      _route(AppRoutes.kyc, const KycHubScreen()),
      _route(AppRoutes.kycIdentity, const IdentityTypeScreen()),
      _route(AppRoutes.kycIdentityPhotos, const KycPhotosScreen(type: KycDocumentType.identity)),
      _route(AppRoutes.kycIdentityDetails, const IdentityDetailsScreen()),
      _route(AppRoutes.kycLicencePhotos, const KycPhotosScreen(type: KycDocumentType.drivingLicence)),
      _route(AppRoutes.kycLicenceDetails, const LicenceDetailsScreen()),
      _route(AppRoutes.kycSelfie, const KycSelfieScreen()),
      _route(AppRoutes.kycReview, const KycReviewScreen()),
      _route(AppRoutes.kycAppeal, const KycAppealScreen()),
      _route(AppRoutes.notifications, const NotificationCenterScreen()),
      _route(AppRoutes.myReviews, const MyReviewsScreen()),
      GoRoute(
        path: AppRoutes.disputes,
        builder: (_, state) => DisputesScreen(bookingId: state.uri.queryParameters['bookingId']),
      ),
      GoRoute(
        path: AppRoutes.disputePattern,
        builder: (_, state) => DisputeCaseScreen(disputeId: state.pathParameters['id']!),
      ),
      _route(AppRoutes.notificationPreferences, const NotificationPreferencesScreen()),
      _route(AppRoutes.settings, const SettingsScreen()),
      _route(AppRoutes.changePassword, const ChangePasswordScreen()),
      _route(AppRoutes.securityHistory, const SecurityHistoryScreen()),
      _route(AppRoutes.deactivate, const DeactivateAccountScreen()),
      _route(AppRoutes.dataExport, const DataExportScreen()),
      _route(AppRoutes.deleteAccount, const DeleteAccountScreen()),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    session.dispose();
  });
  return router;
});
