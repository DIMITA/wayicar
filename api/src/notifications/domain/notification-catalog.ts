import { NotificationTemplate as T } from '../templates';

/** MFC-09B §4 et MFC-09D §4, plus les annonces (D-059), les messages de service (D-062) et les avis (D-074). */
export enum NotificationCategory {
  Bookings = 'BOOKINGS',
  Payments = 'PAYMENTS',
  Kyc = 'KYC',
  Contracts = 'CONTRACTS',
  Inspections = 'INSPECTIONS',
  Disputes = 'DISPUTES',
  Messages = 'MESSAGES',
  Vehicles = 'VEHICLES',
  Reviews = 'REVIEWS',
  Security = 'SECURITY',
  Marketing = 'MARKETING',
  Service = 'SERVICE',
}

/** MFC-09A §7. */
export enum NotificationPriority {
  Critical = 'CRITICAL',
  High = 'HIGH',
  Normal = 'NORMAL',
  Low = 'LOW',
}

export enum NotificationChannel {
  InApp = 'IN_APP',
  Push = 'PUSH',
  Email = 'EMAIL',
  Sms = 'SMS',
}

export const EXTERNAL_CHANNELS = [
  NotificationChannel.Push,
  NotificationChannel.Email,
  NotificationChannel.Sms,
] as const;
export type ExternalChannel = (typeof EXTERNAL_CHANNELS)[number];

/** MFC-09B §2 : sécurité, contrats et transactions ne se désactivent pas. */
const MANDATORY = new Set([
  NotificationCategory.Security,
  NotificationCategory.Contracts,
  NotificationCategory.Payments,
  NotificationCategory.Service,
]);

export const isMandatory = (category: NotificationCategory) => MANDATORY.has(category);

/** Catégories affichées dans les préférences. */
export const USER_CATEGORIES = Object.values(NotificationCategory).filter(
  (category) => category !== NotificationCategory.Service,
);

export interface TemplateRule {
  category: NotificationCategory;
  priority: NotificationPriority;
}

const C = NotificationCategory;
const P = NotificationPriority;
const rule = (category: NotificationCategory, priority: NotificationPriority) => ({
  category,
  priority,
});

const security = rule(C.Security, P.Critical);
const kyc = rule(C.Kyc, P.High);
const vehicle = rule(C.Vehicles, P.Normal);
const vehicleAlert = rule(C.Vehicles, P.High);
const booking = rule(C.Bookings, P.High);
const payment = rule(C.Payments, P.Critical);
const dispute = rule(C.Disputes, P.Critical);
const contract = rule(C.Contracts, P.High);
const inspection = rule(C.Inspections, P.High);

const RULES: Record<T, TemplateRule> = {
  [T.Welcome]: rule(C.Service, P.Normal),
  [T.PasswordChanged]: security,
  [T.PasswordReset]: security,
  [T.AccountLocked]: security,
  [T.EmailChanged]: security,
  [T.SessionsRevoked]: security,
  [T.AccountSuspended]: security,
  [T.AccountReactivated]: rule(C.Security, P.High),
  [T.AccountDeactivated]: rule(C.Security, P.High),
  [T.KycSubmitted]: kyc,
  [T.KycInfoRequired]: kyc,
  [T.KycVerified]: kyc,
  [T.KycDocumentAccepted]: kyc,
  [T.KycDocumentRejected]: kyc,
  [T.KycRejected]: kyc,
  [T.KycRejectedFinal]: kyc,
  [T.KycAppealReceived]: kyc,
  [T.KycAppealAccepted]: kyc,
  [T.KycAppealRejected]: kyc,
  [T.KycSuspended]: kyc,
  [T.KycReactivated]: kyc,
  [T.KycRevoked]: kyc,
  [T.KycExpired]: kyc,
  [T.KycExpiryReminder]: rule(C.Kyc, P.Normal),
  [T.VehicleSubmitted]: vehicle,
  [T.VehiclePublished]: vehicle,
  [T.VehicleChangesRequested]: vehicleAlert,
  [T.VehicleRejected]: vehicleAlert,
  [T.VehicleSuspended]: vehicleAlert,
  [T.VehicleReinstated]: vehicle,
  [T.VehicleUnpublished]: vehicle,
  [T.VehiclePaused]: vehicle,
  [T.VehicleResumed]: vehicle,
  [T.VehicleRevalidation]: vehicleAlert,
  [T.VehicleArchived]: vehicle,
  [T.VehicleRestored]: vehicle,
  [T.VehicleDeleted]: vehicle,
  [T.VehiclePurged]: vehicle,
  [T.VehicleDocumentReceived]: vehicle,
  [T.VehicleDocumentAccepted]: vehicle,
  [T.VehicleDocumentRejected]: vehicleAlert,
  [T.VehicleDocumentReplacementRequested]: vehicleAlert,
  [T.VehicleDocumentExpiring]: vehicle,
  [T.VehiclePhotoRejected]: vehicle,
  [T.VehicleIncidentDeclared]: vehicleAlert,
  [T.VehicleAvailableAgain]: vehicle,
  [T.BookingImpactedByMaintenance]: booking,
  [T.BookingRequested]: booking,
  [T.BookingRequestSent]: booking,
  [T.BookingPaymentRequired]: payment,
  [T.BookingAccepted]: booking,
  [T.BookingRefused]: booking,
  [T.BookingRequestExpired]: booking,
  [T.BookingRequestExpiredOwner]: booking,
  [T.BookingPaymentExpired]: payment,
  [T.BookingPaymentExpiredOwner]: booking,
  [T.BookingPaymentFailed]: payment,
  [T.BookingConfirmed]: booking,
  [T.BookingConfirmedOwner]: booking,
  [T.BookingCancelled]: booking,
  [T.BookingCancellationConfirmed]: booking,
  [T.BookingRefundInitiated]: payment,
  [T.BookingRefundCompleted]: payment,
  [T.BookingChangeRequested]: booking,
  [T.BookingChangeAccepted]: booking,
  [T.BookingChangeRefused]: booking,
  [T.BookingChangeExpired]: booking,
  [T.BookingChangeWithdrawn]: booking,
  [T.BookingChangePaymentRequired]: payment,
  [T.BookingChangeApplied]: booking,
  [T.BookingCheckInReminder]: inspection,
  [T.BookingStarted]: booking,
  [T.BookingLateReturn]: booking,
  [T.BookingCompleted]: booking,
  [T.BookingDisputeOpened]: dispute,
  [T.BookingDisputeResolved]: dispute,
  [T.BookingDepositReleased]: payment,
  [T.PaymentPending]: payment,
  [T.RefundFailed]: payment,
  [T.PayoutPaid]: payment,
  [T.PayoutFailed]: payment,
  [T.PayoutBlocked]: payment,
  [T.PayoutHeld]: payment,
  [T.PayoutAccountChanged]: security,
  [T.WalletCredited]: payment,
  [T.WalletDebited]: payment,
  [T.WalletCreditGranted]: payment,
  [T.BookingDeliveryArrived]: booking,
  [T.BookingDeliveryReceived]: booking,
  [T.ComplianceOnHold]: security,
  [T.ComplianceDocumentsRequired]: security,
  [T.ComplianceCleared]: security,
  [T.WalletCreditExpired]: payment,
  [T.WalletWithdrawalPaid]: payment,
  [T.WalletWithdrawalRefused]: payment,
  [T.WalletSuspended]: security,
  [T.WalletUnderReview]: security,
  [T.WalletReactivated]: security,
  [T.WalletClosed]: security,
  [T.ContractToSign]: contract,
  [T.ContractNewVersion]: contract,
  [T.ContractAmendmentToSign]: contract,
  [T.ContractSignedByParty]: contract,
  [T.ContractFullySigned]: contract,
  [T.ContractRefused]: contract,
  [T.ContractExpired]: contract,
  [T.ContractSignatureReminder]: contract,
  [T.ContractCancelled]: contract,
  [T.ContractShared]: rule(C.Contracts, P.Normal),
  [T.InspectionOpened]: inspection,
  [T.InspectionToValidate]: inspection,
  [T.InspectionValidated]: inspection,
  [T.InspectionRefused]: inspection,
  [T.InspectionDamageDeclared]: inspection,
  [T.ReturnFeesToReview]: payment,
  [T.ReturnFeesAccepted]: payment,
  [T.ReturnFeesContested]: dispute,
  [T.ReturnFeesApplied]: payment,
  [T.CampaignApprovalRequired]: rule(C.Service, P.Normal),
  [T.CampaignCompleted]: rule(C.Service, P.Normal),
  [T.CampaignFailureAlert]: rule(C.Service, P.High),
  [T.DisputeAssigned]: rule(C.Disputes, P.High),
  [T.DisputeInfoRequested]: rule(C.Disputes, P.High),
  [T.VehicleServiceDue]: vehicle,
  [T.FleetInvitation]: rule(C.Service, P.High),
  [T.FleetInvitationAccepted]: rule(C.Service, P.High),
  [T.FleetAccessRemoved]: rule(C.Service, P.High),
  [T.CompanyInvitation]: rule(C.Service, P.High),
  [T.CompanyInvoiceIssued]: rule(C.Service, P.High),
  [T.CompanyInvoiceOverdue]: rule(C.Service, P.High),
  [T.CompanyDecision]: rule(C.Service, P.High),
  [T.AdminApprovalRequested]: rule(C.Service, P.High),
  [T.StaffRoleChanged]: rule(C.Security, P.High),
  [T.StaffMfaReset]: rule(C.Security, P.Critical),
  [T.PlatformAlertOpened]: rule(C.Service, P.High),
  [T.PlatformReportReady]: rule(C.Service, P.Normal),
  [T.TrackerInstalled]: vehicle,
  [T.TrackerConsulted]: booking,
  [T.OwnerReportReady]: rule(C.Service, P.Normal),
  [T.MessageReceived]: rule(C.Messages, P.Normal),
  [T.MessageHidden]: rule(C.Messages, P.High),
  [T.DisputeMessage]: rule(C.Disputes, P.Normal),
  [T.DisputeMediation]: rule(C.Disputes, P.High),
  [T.DisputeDecided]: dispute,
  [T.DisputeAppealDecided]: dispute,
  [T.DisputeAgreementLapsed]: rule(C.Disputes, P.High),
  [T.DisputeEscalated]: rule(C.Disputes, P.High),
  [T.DisputeOutstanding]: rule(C.Disputes, P.High),
  [T.ReviewInvitation]: rule(C.Reviews, P.Normal),
  [T.ReviewReminder]: rule(C.Reviews, P.Low),
  [T.ReviewPublished]: rule(C.Reviews, P.Normal),
  [T.ReviewResponded]: rule(C.Reviews, P.Normal),
  [T.ReviewReported]: rule(C.Reviews, P.Normal),
  [T.ReviewInfoRequested]: rule(C.Reviews, P.High),
  [T.ReviewModerated]: rule(C.Reviews, P.High),
  [T.ReviewAppealDecided]: rule(C.Reviews, P.High),
  [T.ReviewSanctioned]: rule(C.Service, P.High),
  [T.BadgeAwarded]: rule(C.Reviews, P.Normal),
  [T.BadgeRemoved]: rule(C.Reviews, P.Normal),
};

export const ruleOf = (template: T): TemplateRule => RULES[template];
