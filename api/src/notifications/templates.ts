export enum NotificationTemplate {
  VehicleServiceDue = 'VEHICLE_SERVICE_DUE',
  FleetInvitation = 'FLEET_INVITATION',
  FleetInvitationAccepted = 'FLEET_INVITATION_ACCEPTED',
  FleetAccessRemoved = 'FLEET_ACCESS_REMOVED',
  CompanyInvitation = 'COMPANY_INVITATION',
  CompanyDecision = 'COMPANY_DECISION',
  CompanyInvoiceIssued = 'COMPANY_INVOICE_ISSUED',
  CompanyInvoiceOverdue = 'COMPANY_INVOICE_OVERDUE',
  AdminApprovalRequested = 'ADMIN_APPROVAL_REQUESTED',
  StaffRoleChanged = 'STAFF_ROLE_CHANGED',
  StaffMfaReset = 'STAFF_MFA_RESET',
  PlatformAlertOpened = 'PLATFORM_ALERT_OPENED',
  PlatformReportReady = 'PLATFORM_REPORT_READY',
  TrackerInstalled = 'TRACKER_INSTALLED',
  TrackerConsulted = 'TRACKER_CONSULTED',
  OwnerReportReady = 'OWNER_REPORT_READY',
  MessageReceived = 'MESSAGE_RECEIVED',
  MessageHidden = 'MESSAGE_HIDDEN',
  Welcome = 'WELCOME',
  PasswordChanged = 'PASSWORD_CHANGED',
  PasswordReset = 'PASSWORD_RESET',
  AccountLocked = 'ACCOUNT_LOCKED',
  EmailChanged = 'EMAIL_CHANGED',
  SessionsRevoked = 'SESSIONS_REVOKED',
  AccountSuspended = 'ACCOUNT_SUSPENDED',
  AccountReactivated = 'ACCOUNT_REACTIVATED',
  AccountDeactivated = 'ACCOUNT_DEACTIVATED',
  KycSubmitted = 'KYC_SUBMITTED',
  KycInfoRequired = 'KYC_INFO_REQUIRED',
  KycVerified = 'KYC_VERIFIED',
  KycRejected = 'KYC_REJECTED',
  KycRejectedFinal = 'KYC_REJECTED_FINAL',
  KycAppealReceived = 'KYC_APPEAL_RECEIVED',
  KycAppealAccepted = 'KYC_APPEAL_ACCEPTED',
  KycAppealRejected = 'KYC_APPEAL_REJECTED',
  KycSuspended = 'KYC_SUSPENDED',
  KycReactivated = 'KYC_REACTIVATED',
  KycRevoked = 'KYC_REVOKED',
  KycExpired = 'KYC_EXPIRED',
  KycExpiryReminder = 'KYC_EXPIRY_REMINDER',
  KycDocumentAccepted = 'KYC_DOCUMENT_ACCEPTED',
  KycDocumentRejected = 'KYC_DOCUMENT_REJECTED',
  VehicleSubmitted = 'VEHICLE_SUBMITTED',
  VehiclePublished = 'VEHICLE_PUBLISHED',
  VehicleChangesRequested = 'VEHICLE_CHANGES_REQUESTED',
  VehicleRejected = 'VEHICLE_REJECTED',
  VehicleSuspended = 'VEHICLE_SUSPENDED',
  VehicleReinstated = 'VEHICLE_REINSTATED',
  VehicleUnpublished = 'VEHICLE_UNPUBLISHED',
  VehiclePaused = 'VEHICLE_PAUSED',
  VehicleResumed = 'VEHICLE_RESUMED',
  VehicleRevalidation = 'VEHICLE_REVALIDATION',
  VehicleArchived = 'VEHICLE_ARCHIVED',
  VehicleRestored = 'VEHICLE_RESTORED',
  VehicleDeleted = 'VEHICLE_DELETED',
  VehiclePurged = 'VEHICLE_PURGED',
  VehicleDocumentReceived = 'VEHICLE_DOCUMENT_RECEIVED',
  VehicleDocumentAccepted = 'VEHICLE_DOCUMENT_ACCEPTED',
  VehicleDocumentRejected = 'VEHICLE_DOCUMENT_REJECTED',
  VehicleDocumentReplacementRequested = 'VEHICLE_DOCUMENT_REPLACEMENT_REQUESTED',
  VehicleDocumentExpiring = 'VEHICLE_DOCUMENT_EXPIRING',
  VehiclePhotoRejected = 'VEHICLE_PHOTO_REJECTED',
  VehicleIncidentDeclared = 'VEHICLE_INCIDENT_DECLARED',
  VehicleAvailableAgain = 'VEHICLE_AVAILABLE_AGAIN',
  BookingImpactedByMaintenance = 'BOOKING_IMPACTED_BY_MAINTENANCE',
  BookingRequested = 'BOOKING_REQUESTED',
  BookingRequestSent = 'BOOKING_REQUEST_SENT',
  BookingPaymentRequired = 'BOOKING_PAYMENT_REQUIRED',
  BookingAccepted = 'BOOKING_ACCEPTED',
  BookingRefused = 'BOOKING_REFUSED',
  BookingRequestExpired = 'BOOKING_REQUEST_EXPIRED',
  BookingRequestExpiredOwner = 'BOOKING_REQUEST_EXPIRED_OWNER',
  BookingPaymentExpired = 'BOOKING_PAYMENT_EXPIRED',
  BookingPaymentExpiredOwner = 'BOOKING_PAYMENT_EXPIRED_OWNER',
  BookingPaymentFailed = 'BOOKING_PAYMENT_FAILED',
  BookingConfirmed = 'BOOKING_CONFIRMED',
  BookingConfirmedOwner = 'BOOKING_CONFIRMED_OWNER',
  BookingCancelled = 'BOOKING_CANCELLED',
  BookingCancellationConfirmed = 'BOOKING_CANCELLATION_CONFIRMED',
  BookingRefundInitiated = 'BOOKING_REFUND_INITIATED',
  BookingRefundCompleted = 'BOOKING_REFUND_COMPLETED',
  BookingChangeRequested = 'BOOKING_CHANGE_REQUESTED',
  BookingChangeAccepted = 'BOOKING_CHANGE_ACCEPTED',
  BookingChangeRefused = 'BOOKING_CHANGE_REFUSED',
  BookingChangeExpired = 'BOOKING_CHANGE_EXPIRED',
  BookingChangeWithdrawn = 'BOOKING_CHANGE_WITHDRAWN',
  BookingChangePaymentRequired = 'BOOKING_CHANGE_PAYMENT_REQUIRED',
  BookingChangeApplied = 'BOOKING_CHANGE_APPLIED',
  BookingCheckInReminder = 'BOOKING_CHECK_IN_REMINDER',
  BookingStarted = 'BOOKING_STARTED',
  BookingLateReturn = 'BOOKING_LATE_RETURN',
  BookingCompleted = 'BOOKING_COMPLETED',
  BookingDisputeOpened = 'BOOKING_DISPUTE_OPENED',
  BookingDisputeResolved = 'BOOKING_DISPUTE_RESOLVED',
  BookingDepositReleased = 'BOOKING_DEPOSIT_RELEASED',
  PaymentPending = 'PAYMENT_PENDING',
  RefundFailed = 'REFUND_FAILED',
  PayoutPaid = 'PAYOUT_PAID',
  PayoutFailed = 'PAYOUT_FAILED',
  PayoutBlocked = 'PAYOUT_BLOCKED',
  PayoutHeld = 'PAYOUT_HELD',
  PayoutAccountChanged = 'PAYOUT_ACCOUNT_CHANGED',
  WalletCredited = 'WALLET_CREDITED',
  WalletDebited = 'WALLET_DEBITED',
  WalletWithdrawalPaid = 'WALLET_WITHDRAWAL_PAID',
  WalletWithdrawalRefused = 'WALLET_WITHDRAWAL_REFUSED',
  WalletSuspended = 'WALLET_SUSPENDED',
  WalletUnderReview = 'WALLET_UNDER_REVIEW',
  WalletReactivated = 'WALLET_REACTIVATED',
  WalletClosed = 'WALLET_CLOSED',
  WalletCreditGranted = 'WALLET_CREDIT_GRANTED',
  BookingDeliveryArrived = 'BOOKING_DELIVERY_ARRIVED',
  BookingDeliveryReceived = 'BOOKING_DELIVERY_RECEIVED',
  ComplianceOnHold = 'COMPLIANCE_ON_HOLD',
  ComplianceDocumentsRequired = 'COMPLIANCE_DOCUMENTS_REQUIRED',
  ComplianceCleared = 'COMPLIANCE_CLEARED',
  WalletCreditExpired = 'WALLET_CREDIT_EXPIRED',
  ContractToSign = 'CONTRACT_TO_SIGN',
  ContractNewVersion = 'CONTRACT_NEW_VERSION',
  ContractAmendmentToSign = 'CONTRACT_AMENDMENT_TO_SIGN',
  ContractSignedByParty = 'CONTRACT_SIGNED_BY_PARTY',
  ContractFullySigned = 'CONTRACT_FULLY_SIGNED',
  ContractRefused = 'CONTRACT_REFUSED',
  ContractExpired = 'CONTRACT_EXPIRED',
  ContractSignatureReminder = 'CONTRACT_SIGNATURE_REMINDER',
  ContractCancelled = 'CONTRACT_CANCELLED',
  ContractShared = 'CONTRACT_SHARED',
  InspectionOpened = 'INSPECTION_OPENED',
  InspectionToValidate = 'INSPECTION_TO_VALIDATE',
  InspectionValidated = 'INSPECTION_VALIDATED',
  InspectionRefused = 'INSPECTION_REFUSED',
  InspectionDamageDeclared = 'INSPECTION_DAMAGE_DECLARED',
  ReturnFeesToReview = 'RETURN_FEES_TO_REVIEW',
  ReturnFeesAccepted = 'RETURN_FEES_ACCEPTED',
  ReturnFeesContested = 'RETURN_FEES_CONTESTED',
  ReturnFeesApplied = 'RETURN_FEES_APPLIED',
  CampaignApprovalRequired = 'CAMPAIGN_APPROVAL_REQUIRED',
  CampaignCompleted = 'CAMPAIGN_COMPLETED',
  CampaignFailureAlert = 'CAMPAIGN_FAILURE_ALERT',
  DisputeAssigned = 'DISPUTE_ASSIGNED',
  DisputeInfoRequested = 'DISPUTE_INFO_REQUESTED',
  DisputeMessage = 'DISPUTE_MESSAGE',
  DisputeMediation = 'DISPUTE_MEDIATION',
  DisputeDecided = 'DISPUTE_DECIDED',
  DisputeAppealDecided = 'DISPUTE_APPEAL_DECIDED',
  DisputeAgreementLapsed = 'DISPUTE_AGREEMENT_LAPSED',
  DisputeEscalated = 'DISPUTE_ESCALATED',
  DisputeOutstanding = 'DISPUTE_OUTSTANDING',
  ReviewInvitation = 'REVIEW_INVITATION',
  ReviewReminder = 'REVIEW_REMINDER',
  ReviewPublished = 'REVIEW_PUBLISHED',
  ReviewResponded = 'REVIEW_RESPONDED',
  ReviewReported = 'REVIEW_REPORTED',
  ReviewInfoRequested = 'REVIEW_INFO_REQUESTED',
  ReviewModerated = 'REVIEW_MODERATED',
  ReviewAppealDecided = 'REVIEW_APPEAL_DECIDED',
  ReviewSanctioned = 'REVIEW_SANCTIONED',
  BadgeAwarded = 'BADGE_AWARDED',
  BadgeRemoved = 'BADGE_REMOVED',
}

const REPORT_HINT = "Si vous n'êtes pas à l'origine de cette action, contactez le support Wayicar.";

const TEMPLATES: Record<NotificationTemplate, { subject: string; body: string }> = {
  [NotificationTemplate.Welcome]: {
    subject: 'Bienvenue sur Wayicar',
    body: 'Bonjour {firstName}, votre compte Wayicar est créé. Complétez votre profil et votre vérification d’identité pour réserver ou publier un véhicule.',
  },
  [NotificationTemplate.PasswordChanged]: {
    subject: 'Mot de passe modifié',
    body: `Bonjour {firstName}, le mot de passe de votre compte Wayicar a été modifié. ${REPORT_HINT}`,
  },
  [NotificationTemplate.PasswordReset]: {
    subject: 'Mot de passe réinitialisé',
    body: `Bonjour {firstName}, votre mot de passe Wayicar a été réinitialisé et vos appareils ont été déconnectés. ${REPORT_HINT}`,
  },
  [NotificationTemplate.AccountLocked]: {
    subject: 'Compte temporairement verrouillé',
    body: `Bonjour {firstName}, votre compte a été temporairement verrouillé après plusieurs tentatives de connexion infructueuses. ${REPORT_HINT}`,
  },
  [NotificationTemplate.EmailChanged]: {
    subject: 'Adresse e-mail modifiée',
    body: `Bonjour {firstName}, l'adresse e-mail de votre compte Wayicar est désormais {newEmail}. ${REPORT_HINT}`,
  },
  [NotificationTemplate.SessionsRevoked]: {
    subject: 'Appareils déconnectés',
    body: `Bonjour {firstName}, tous les appareils connectés à votre compte ont été déconnectés. ${REPORT_HINT}`,
  },
  [NotificationTemplate.AccountSuspended]: {
    subject: 'Compte suspendu',
    body: 'Bonjour {firstName}, votre compte Wayicar a été suspendu. Contactez le support pour en savoir plus.',
  },
  [NotificationTemplate.AccountReactivated]: {
    subject: 'Compte réactivé',
    body: 'Bonjour {firstName}, votre compte Wayicar a été réactivé.',
  },
  [NotificationTemplate.AccountDeactivated]: {
    subject: 'Compte désactivé',
    body: `Bonjour {firstName}, votre compte Wayicar a été désactivé à votre demande. ${REPORT_HINT}`,
  },
  [NotificationTemplate.KycSubmitted]: {
    subject: 'Dossier de vérification reçu',
    body: 'Bonjour {firstName}, nous avons bien reçu votre dossier de vérification d’identité. Il est en cours d’analyse : nous vous informerons de la décision.',
  },
  [NotificationTemplate.KycInfoRequired]: {
    subject: 'Compléments requis pour votre vérification',
    body: 'Bonjour {firstName}, des compléments sont nécessaires pour vérifier votre identité : {message} Ouvrez l’application Wayicar pour envoyer les documents demandés.',
  },
  [NotificationTemplate.KycVerified]: {
    subject: 'Identité vérifiée',
    body: 'Bonjour {firstName}, votre identité est vérifiée. Vous pouvez maintenant réserver ou publier un véhicule sur Wayicar.',
  },
  [NotificationTemplate.KycRejected]: {
    subject: 'Vérification d’identité refusée',
    body: 'Bonjour {firstName}, votre vérification d’identité n’a pas pu aboutir. {reason} Vous pouvez envoyer de nouveaux documents ou contester la décision depuis l’application.',
  },
  [NotificationTemplate.KycRejectedFinal]: {
    subject: 'Vérification d’identité refusée',
    body: 'Bonjour {firstName}, votre vérification d’identité est définitivement refusée. {reason}',
  },
  [NotificationTemplate.KycAppealReceived]: {
    subject: 'Recours reçu',
    body: 'Bonjour {firstName}, nous avons bien reçu votre recours. Votre dossier va être réexaminé.',
  },
  [NotificationTemplate.KycAppealAccepted]: {
    subject: 'Recours accepté',
    body: 'Bonjour {firstName}, votre recours est accepté : votre identité est vérifiée. Vous pouvez maintenant réserver ou publier un véhicule.',
  },
  [NotificationTemplate.KycAppealRejected]: {
    subject: 'Recours rejeté',
    body: 'Bonjour {firstName}, après réexamen, votre recours est rejeté. {reason}',
  },
  [NotificationTemplate.KycSuspended]: {
    subject: 'Vérification d’identité suspendue',
    body: 'Bonjour {firstName}, la validation de votre identité est suspendue : vous ne pouvez plus réserver ni publier de véhicule pour le moment. Contactez le support Wayicar pour en savoir plus.',
  },
  [NotificationTemplate.KycReactivated]: {
    subject: 'Vérification d’identité réactivée',
    body: 'Bonjour {firstName}, la validation de votre identité est rétablie.',
  },
  [NotificationTemplate.KycRevoked]: {
    subject: 'Vérification d’identité retirée',
    body: 'Bonjour {firstName}, la validation de votre identité a été retirée. Recommencez la vérification depuis l’application pour réserver ou publier un véhicule.',
  },
  [NotificationTemplate.KycExpired]: {
    subject: 'Documents expirés',
    body: 'Bonjour {firstName}, un de vos documents d’identité a expiré. Envoyez un document en cours de validité depuis l’application pour continuer à réserver ou publier un véhicule.',
  },
  [NotificationTemplate.KycDocumentAccepted]: {
    subject: 'Document validé',
    body: 'Bonjour {firstName}, le document que vous avez ajouté est validé. Votre dossier est à jour.',
  },
  [NotificationTemplate.KycDocumentRejected]: {
    subject: 'Document refusé',
    body: 'Bonjour {firstName}, le document que vous avez ajouté n’a pas pu être validé. {reason} Votre identité reste vérifiée : envoyez un nouveau document depuis l’application.',
  },
  [NotificationTemplate.KycExpiryReminder]: {
    subject: 'Document bientôt expiré',
    body: 'Bonjour {firstName}, un de vos documents d’identité expire le {expiresOn}. Pensez à le renouveler pour continuer à utiliser Wayicar.',
  },
  [NotificationTemplate.VehicleSubmitted]: {
    subject: 'Annonce soumise',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est en cours de validation. Nous vous informerons de la décision.',
  },
  [NotificationTemplate.VehiclePublished]: {
    subject: 'Annonce publiée',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est en ligne : elle peut désormais être réservée.',
  },
  [NotificationTemplate.VehicleChangesRequested]: {
    subject: 'Corrections demandées sur votre annonce',
    body: 'Bonjour {firstName}, des corrections sont nécessaires sur votre annonce {vehicle}. {reason} {message} Corrigez-la depuis l’application puis soumettez-la de nouveau.',
  },
  [NotificationTemplate.VehicleRejected]: {
    subject: 'Annonce refusée',
    body: 'Bonjour {firstName}, votre annonce {vehicle} a été refusée. {reason} {message}',
  },
  [NotificationTemplate.VehicleSuspended]: {
    subject: 'Annonce suspendue',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est suspendue et ne peut plus être réservée. {reason} {message}',
  },
  [NotificationTemplate.VehicleReinstated]: {
    subject: 'Annonce rétablie',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est de nouveau en ligne.',
  },
  [NotificationTemplate.VehicleUnpublished]: {
    subject: 'Annonce dépubliée',
    body: 'Bonjour {firstName}, votre annonce {vehicle} a été retirée du catalogue. {reason} {message} Vous pouvez la corriger puis la soumettre de nouveau.',
  },
  [NotificationTemplate.VehiclePaused]: {
    subject: 'Annonce en pause',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est en pause : elle n’apparaît plus dans les recherches. Vos réservations en cours ne changent pas.',
  },
  [NotificationTemplate.VehicleResumed]: {
    subject: 'Annonce remise en ligne',
    body: 'Bonjour {firstName}, votre annonce {vehicle} est de nouveau visible dans les recherches.',
  },
  [NotificationTemplate.VehicleRevalidation]: {
    subject: 'Annonce en cours de revalidation',
    body: 'Bonjour {firstName}, vous avez modifié une information importante de {vehicle}. L’annonce est retirée le temps d’une nouvelle validation.',
  },
  [NotificationTemplate.VehicleArchived]: {
    subject: 'Véhicule archivé',
    body: 'Bonjour {firstName}, votre véhicule {vehicle} est archivé et n’apparaît plus dans les recherches.',
  },
  [NotificationTemplate.VehicleRestored]: {
    subject: 'Véhicule restauré',
    body: 'Bonjour {firstName}, votre véhicule {vehicle} est restauré en brouillon. Soumettez-le de nouveau pour le remettre en ligne.',
  },
  [NotificationTemplate.VehicleDeleted]: {
    subject: 'Demande de suppression enregistrée',
    body: 'Bonjour {firstName}, votre véhicule {vehicle} est supprimé de votre espace. Ses données sont conservées le temps légal.',
  },
  [NotificationTemplate.VehiclePurged]: {
    subject: 'Suppression effectuée',
    body: 'Bonjour {firstName}, les données de votre véhicule {vehicle} ont été définitivement supprimées.',
  },
  [NotificationTemplate.VehicleDocumentReceived]: {
    subject: 'Document reçu',
    body: 'Bonjour {firstName}, nous avons bien reçu le document « {documentType} » de {vehicle}. Il est en cours d’analyse.',
  },
  [NotificationTemplate.VehicleDocumentAccepted]: {
    subject: 'Document validé',
    body: 'Bonjour {firstName}, le document « {documentType} » de {vehicle} est validé.',
  },
  [NotificationTemplate.VehicleDocumentRejected]: {
    subject: 'Document refusé',
    body: 'Bonjour {firstName}, le document « {documentType} » de {vehicle} a été refusé. {reason} {message} Envoyez un nouveau document depuis l’application.',
  },
  [NotificationTemplate.VehicleDocumentReplacementRequested]: {
    subject: 'Document à remplacer',
    body: 'Bonjour {firstName}, merci de remplacer le document « {documentType} » de {vehicle}. {message}',
  },
  [NotificationTemplate.VehicleDocumentExpiring]: {
    subject: 'Document bientôt expiré',
    body: 'Bonjour {firstName}, le document « {documentType} » de {vehicle} expire le {expiresOn}. Envoyez le nouveau document pour que votre annonce reste en ligne.',
  },
  [NotificationTemplate.VehiclePhotoRejected]: {
    subject: 'Photo refusée',
    body: 'Bonjour {firstName}, une photo de {vehicle} a été refusée : {message} Remplacez-la depuis l’application.',
  },
  [NotificationTemplate.VehicleIncidentDeclared]: {
    subject: 'Incident déclaré sur votre véhicule',
    body: 'Bonjour {firstName}, un incident a été enregistré sur {vehicle} par l’équipe Wayicar. Le véhicule est indisponible jusqu’à sa clôture.',
  },
  [NotificationTemplate.VehicleAvailableAgain]: {
    subject: 'Véhicule de nouveau disponible',
    body: 'Bonjour {firstName}, l’intervention sur {vehicle} est close : le véhicule est de nouveau réservable.',
  },
  [NotificationTemplate.BookingImpactedByMaintenance]: {
    subject: 'Votre réservation est impactée',
    body: 'Bonjour {firstName}, le véhicule {vehicle} que vous avez réservé est indisponible ({period}). Le support Wayicar va vous contacter pour trouver une solution.',
  },
  [NotificationTemplate.BookingRequested]: {
    subject: 'Nouvelle demande de réservation',
    body: 'Bonjour {firstName}, {renter} souhaite louer {vehicle} du {period}. Acceptez ou refusez la demande {reference} avant le {deadline}, sinon elle expirera. {message}',
  },
  [NotificationTemplate.BookingRequestSent]: {
    subject: 'Demande de réservation envoyée',
    body: 'Bonjour {firstName}, votre demande {reference} pour {vehicle} du {period} est transmise au propriétaire. Il a jusqu’au {deadline} pour répondre. Vous ne payez qu’après son accord.',
  },
  [NotificationTemplate.BookingPaymentRequired]: {
    subject: 'Réservation instantanée : finalisez le paiement',
    body: 'Bonjour {firstName}, {vehicle} vous est réservé du {period}. Payez {amount} avant le {deadline} pour confirmer la réservation {reference}.',
  },
  [NotificationTemplate.BookingAccepted]: {
    subject: 'Demande acceptée',
    body: 'Bonjour {firstName}, le propriétaire a accepté votre demande {reference} pour {vehicle}. Payez {amount} avant le {deadline} pour confirmer la réservation. {message}',
  },
  [NotificationTemplate.BookingRefused]: {
    subject: 'Demande refusée',
    body: 'Bonjour {firstName}, votre demande {reference} pour {vehicle} n’a pas été acceptée. Aucun montant n’a été prélevé. Recherchez un autre véhicule disponible sur ces dates. {message}',
  },
  [NotificationTemplate.BookingRequestExpired]: {
    subject: 'Demande expirée',
    body: 'Bonjour {firstName}, le propriétaire n’a pas répondu à temps à votre demande {reference} pour {vehicle}. Aucun montant n’a été prélevé. Recherchez un autre véhicule disponible sur ces dates.',
  },
  [NotificationTemplate.BookingRequestExpiredOwner]: {
    subject: 'Demande expirée',
    body: 'Bonjour {firstName}, la demande {reference} pour {vehicle} a expiré faute de réponse dans le délai. Les dates sont de nouveau disponibles.',
  },
  [NotificationTemplate.BookingPaymentExpired]: {
    subject: 'Réservation expirée',
    body: 'Bonjour {firstName}, le paiement de la réservation {reference} pour {vehicle} n’a pas été reçu à temps : elle est annulée et les dates sont libérées.',
  },
  [NotificationTemplate.BookingPaymentExpiredOwner]: {
    subject: 'Réservation expirée',
    body: 'Bonjour {firstName}, le locataire n’a pas payé la réservation {reference} pour {vehicle} dans le délai : les dates sont de nouveau disponibles.',
  },
  [NotificationTemplate.BookingPaymentFailed]: {
    subject: 'Paiement refusé',
    body: 'Bonjour {firstName}, le paiement de la réservation {reference} n’a pas abouti. Vous pouvez réessayer jusqu’au {deadline}.',
  },
  [NotificationTemplate.BookingConfirmed]: {
    subject: 'Réservation confirmée',
    body: 'Bonjour {firstName}, votre réservation {reference} est confirmée : {vehicle} du {period}. Lieu de remise : {address}. Pensez au check-in avec le propriétaire le jour du départ.',
  },
  [NotificationTemplate.BookingConfirmedOwner]: {
    subject: 'Réservation confirmée',
    body: 'Bonjour {firstName}, la réservation {reference} de {vehicle} du {period} est payée et confirmée. Votre revenu prévu : {amount}.',
  },
  [NotificationTemplate.BookingCancelled]: {
    subject: 'Réservation annulée',
    body: 'Bonjour {firstName}, la réservation {reference} de {vehicle} du {period} a été annulée par {cancelledBy}. {refund}',
  },
  [NotificationTemplate.BookingCancellationConfirmed]: {
    subject: 'Annulation confirmée',
    body: 'Bonjour {firstName}, votre annulation de la réservation {reference} est enregistrée. {refund}',
  },
  [NotificationTemplate.BookingRefundInitiated]: {
    subject: 'Remboursement en cours',
    body: 'Bonjour {firstName}, un remboursement de {amount} pour la réservation {reference} est en cours de traitement.',
  },
  [NotificationTemplate.BookingRefundCompleted]: {
    subject: 'Remboursement effectué',
    body: 'Bonjour {firstName}, le remboursement de {amount} pour la réservation {reference} est effectué.',
  },
  [NotificationTemplate.BookingChangeRequested]: {
    subject: 'Demande de modification',
    body: 'Bonjour {firstName}, une modification de la réservation {reference} est demandée : {period}. Répondez avant le {deadline}. {message}',
  },
  [NotificationTemplate.BookingChangeAccepted]: {
    subject: 'Modification acceptée',
    body: 'Bonjour {firstName}, la modification de la réservation {reference} est acceptée : {period}.',
  },
  [NotificationTemplate.BookingChangeRefused]: {
    subject: 'Modification refusée',
    body: 'Bonjour {firstName}, la modification de la réservation {reference} n’a pas été acceptée : la réservation reste inchangée.',
  },
  [NotificationTemplate.BookingChangeExpired]: {
    subject: 'Modification expirée',
    body: 'Bonjour {firstName}, la demande de modification de la réservation {reference} a expiré : la réservation reste inchangée.',
  },
  [NotificationTemplate.BookingChangeWithdrawn]: {
    subject: 'Demande de modification retirée',
    body: 'Bonjour {firstName}, la demande de modification de la réservation {reference} a été retirée par son auteur : la réservation reste inchangée.',
  },
  [NotificationTemplate.BookingChangePaymentRequired]: {
    subject: 'Paiement complémentaire requis',
    body: 'Bonjour {firstName}, la modification de la réservation {reference} est acceptée. Payez le complément de {amount} avant le {deadline} pour la valider.',
  },
  [NotificationTemplate.BookingChangeApplied]: {
    subject: 'Réservation mise à jour',
    body: 'Bonjour {firstName}, la réservation {reference} est mise à jour : {vehicle} du {period}.',
  },
  [NotificationTemplate.BookingCheckInReminder]: {
    subject: 'Check-in à réaliser',
    body: 'Bonjour {firstName}, la location {reference} de {vehicle} commence le {start}. Réalisez le check-in ensemble dans l’application au moment de la remise des clés.',
  },
  [NotificationTemplate.BookingStarted]: {
    subject: 'Location démarrée',
    body: 'Bonjour {firstName}, la location {reference} de {vehicle} a démarré. Restitution prévue le {end}.',
  },
  [NotificationTemplate.BookingLateReturn]: {
    subject: 'Retard de restitution',
    body: 'Bonjour {firstName}, la restitution de {vehicle} (réservation {reference}) était prévue le {end}. Réalisez le check-out dès que possible ou demandez une prolongation.',
  },
  [NotificationTemplate.BookingCompleted]: {
    subject: 'Location terminée',
    body: 'Bonjour {firstName}, la location {reference} de {vehicle} est terminée. Merci d’avoir utilisé Wayicar. {deposit}',
  },
  [NotificationTemplate.BookingDisputeOpened]: {
    subject: 'Litige ouvert',
    body: 'Bonjour {firstName}, le litige {case} est ouvert sur la réservation {reference}. La caution reste en séquestre le temps de l’instruction ; suivez le dossier et ajoutez vos preuves dans l’application.',
  },
  [NotificationTemplate.BookingDisputeResolved]: {
    subject: 'Litige résolu',
    body: 'Bonjour {firstName}, le litige de la réservation {reference} est résolu. Retenue sur la caution : {amount}. {message}',
  },
  [NotificationTemplate.BookingDepositReleased]: {
    subject: 'Caution restituée',
    body: 'Bonjour {firstName}, la restitution de votre caution ({amount}) pour la réservation {reference} est lancée.{retained}',
  },
  [NotificationTemplate.InspectionOpened]: {
    subject: 'État des lieux à compléter',
    body: 'Bonjour {firstName}, l’état des lieux {step} de {vehicle} (réservation {reference}) est ouvert. Faites le tour du véhicule avec l’autre partie et ajoutez vos photos.',
  },
  [NotificationTemplate.InspectionToValidate]: {
    subject: 'État des lieux à valider',
    body: 'Bonjour {firstName}, {author} a validé l’état des lieux {step} de la réservation {reference} : {mileage} km, carburant {fuel}. Vérifiez-le puis validez-le à votre tour.',
  },
  [NotificationTemplate.InspectionValidated]: {
    subject: 'État des lieux validé',
    body: 'Bonjour {firstName}, l’état des lieux {step} de la réservation {reference} est validé par les deux parties et archivé.',
  },
  [NotificationTemplate.InspectionRefused]: {
    subject: 'État des lieux refusé',
    body: 'Bonjour {firstName}, {author} n’a pas validé l’état des lieux {step} de la réservation {reference} : « {reason} ». Corrigez-le ensemble avant de le valider.',
  },
  [NotificationTemplate.InspectionDamageDeclared]: {
    subject: 'Dommage signalé',
    body: 'Bonjour {firstName}, {author} a signalé un dommage ({zone}) sur l’état des lieux {step} de la réservation {reference}.',
  },
  [NotificationTemplate.ReturnFeesToReview]: {
    subject: 'Frais du retour à vérifier',
    body: 'Bonjour {firstName}, le retour de {vehicle} (réservation {reference}) comporte {total} de frais. Acceptez-les ou contestez-les avant le {deadline} ; sans réponse, la retenue sera appliquée sur votre caution.{outstanding}',
  },
  [NotificationTemplate.ReturnFeesAccepted]: {
    subject: 'Frais du retour acceptés',
    body: 'Bonjour {firstName}, les frais du retour de la réservation {reference} ({total}) sont acceptés. Retenue sur la caution : {retained}.',
  },
  [NotificationTemplate.ReturnFeesContested]: {
    subject: 'Frais du retour contestés',
    body: 'Bonjour {firstName}, les frais du retour de la réservation {reference} sont contestés. La caution reste bloquée pendant la médiation Wayicar.',
  },
  [NotificationTemplate.ReturnFeesApplied]: {
    subject: 'Frais du retour appliqués',
    body: 'Bonjour {firstName}, sans réponse dans le délai, les frais du retour de la réservation {reference} sont appliqués. Retenue sur la caution : {retained}.{outstanding}',
  },
  [NotificationTemplate.PaymentPending]: {
    subject: 'Paiement en attente',
    body: 'Bonjour {firstName}, validez le paiement de {amount} pour la réservation {reference} sur votre téléphone ({operator}, {phone}). Sans validation à temps, la demande expire.',
  },
  [NotificationTemplate.RefundFailed]: {
    subject: 'Remboursement retardé',
    body: 'Bonjour {firstName}, le remboursement de {amount} pour la réservation {reference} a rencontré un problème technique. Notre équipe le traite : vous n’avez rien à faire.',
  },
  [NotificationTemplate.PayoutPaid]: {
    subject: 'Versement effectué',
    body: 'Bonjour {firstName}, {amount} ont été versés sur votre compte {operator} ({phone}). Justificatif : {number}.',
  },
  [NotificationTemplate.PayoutFailed]: {
    subject: 'Versement échoué',
    body: 'Bonjour {firstName}, le versement de {amount} sur votre compte {operator} ({phone}) n’a pas abouti. Nous réessayons automatiquement. Vérifiez vos coordonnées de versement et mettez-les à jour si besoin.',
  },
  [NotificationTemplate.PayoutBlocked]: {
    subject: 'Versement en attente',
    body: 'Bonjour {firstName}, {amount} vous attendent. {action}',
  },
  [NotificationTemplate.PayoutHeld]: {
    subject: 'Retenue appliquée',
    body: 'Bonjour {firstName}, les revenus de la réservation {reference} sont retenus le temps d’une vérification par l’équipe Wayicar. Motif : {reason}',
  },
  [NotificationTemplate.PayoutAccountChanged]: {
    subject: 'Coordonnées de versement modifiées',
    body: `Bonjour {firstName}, vos versements seront désormais envoyés sur le compte {operator} ({phone}). ${REPORT_HINT}`,
  },
  [NotificationTemplate.WalletCredited]: {
    subject: 'Wallet crédité',
    body: 'Bonjour {firstName}, votre wallet a reçu {amount} ({operation}). Nouveau solde : {balance}.',
  },
  [NotificationTemplate.WalletDebited]: {
    subject: 'Wallet débité',
    body: 'Bonjour {firstName}, {amount} ont été débités de votre wallet ({operation}). Nouveau solde : {balance}.',
  },
  [NotificationTemplate.ComplianceOnHold]: {
    subject: 'Opération en attente',
    body: 'Bonjour {firstName}, votre opération de {amount} demande une vérification par notre équipe. Contactez le support pour la débloquer.',
  },
  [NotificationTemplate.ComplianceDocumentsRequired]: {
    subject: 'Documents demandés',
    body: 'Bonjour {firstName}, notre équipe a besoin d’informations pour débloquer vos opérations : {request}. Répondez au support Wayicar.',
  },
  [NotificationTemplate.ComplianceCleared]: {
    subject: 'Vérification terminée',
    body: 'Bonjour {firstName}, la vérification est terminée. Vous pouvez refaire votre opération.',
  },
  [NotificationTemplate.BookingDeliveryArrived]: {
    subject: 'Votre véhicule est arrivé',
    body: 'Bonjour {firstName}, {vehicle} vous attend : {place}. Confirmez la livraison dans Wayicar, puis faites l’état des lieux.',
  },
  [NotificationTemplate.BookingDeliveryReceived]: {
    subject: 'Livraison confirmée',
    body: 'Bonjour {firstName}, le locataire confirme la livraison de {vehicle} (réservation {reference}).',
  },
  [NotificationTemplate.WalletCreditGranted]: {
    subject: 'Vous avez un avoir',
    body: 'Bonjour {firstName}, vous recevez un avoir de {amount}. Motif : {reason}. Il est utilisable sur Wayicar, {validity}.',
  },
  [NotificationTemplate.WalletCreditExpired]: {
    subject: 'Avoir expiré',
    body: 'Bonjour {firstName}, {amount} d’avoir non utilisés ont expiré et ont été retirés de votre wallet.',
  },
  [NotificationTemplate.WalletWithdrawalPaid]: {
    subject: 'Retrait effectué',
    body: 'Bonjour {firstName}, {amount} ont été envoyés de votre wallet vers votre compte {operator} ({phone}).',
  },
  [NotificationTemplate.WalletWithdrawalRefused]: {
    subject: 'Retrait refusé',
    body: 'Bonjour {firstName}, le retrait de {amount} vers votre compte {operator} ({phone}) n’a pas abouti. Le montant est revenu sur votre wallet.',
  },
  [NotificationTemplate.WalletSuspended]: {
    subject: 'Wallet suspendu',
    body: 'Bonjour {firstName}, votre wallet est suspendu. Motif : {reason}. Votre solde est conservé.',
  },
  [NotificationTemplate.WalletUnderReview]: {
    subject: 'Wallet en vérification',
    body: 'Bonjour {firstName}, votre wallet est en cours de vérification. Motif : {reason}. Votre solde est conservé.',
  },
  [NotificationTemplate.WalletReactivated]: {
    subject: 'Wallet réactivé',
    body: 'Bonjour {firstName}, votre wallet est de nouveau utilisable. Motif : {reason}',
  },
  [NotificationTemplate.WalletClosed]: {
    subject: 'Wallet fermé',
    body: 'Bonjour {firstName}, votre wallet est fermé. Motif : {reason}',
  },
  [NotificationTemplate.ContractToSign]: {
    subject: 'Contrat à signer',
    body: 'Bonjour {firstName}, le contrat {number} de la réservation {reference} ({vehicle}) est prêt. Relisez-le et signez-le dans l’application avant le {deadline}.',
  },
  [NotificationTemplate.ContractNewVersion]: {
    subject: 'Nouvelle version du contrat',
    body: 'Bonjour {firstName}, une nouvelle version du {document} {number} (réservation {reference}) remplace la précédente : {reason}. Relisez-la et signez-la avant le {deadline}.',
  },
  [NotificationTemplate.ContractAmendmentToSign]: {
    subject: 'Avenant à signer',
    body: 'Bonjour {firstName}, l’avenant {number} au contrat de la réservation {reference} reprend les modifications acceptées. Relisez-le et signez-le dans l’application avant le {deadline}.',
  },
  [NotificationTemplate.ContractSignedByParty]: {
    subject: '{Document} signé par {signer}',
    body: 'Bonjour {firstName}, {signer} a signé le {document} {number} (réservation {reference}). Signez-le à votre tour avant le {deadline}.',
  },
  [NotificationTemplate.ContractFullySigned]: {
    subject: '{Document} signé',
    body: 'Bonjour {firstName}, le {document} {number} de la réservation {reference} est signé par les deux parties. Votre copie est disponible dans l’application.',
  },
  [NotificationTemplate.ContractRefused]: {
    subject: 'Signature refusée',
    body: 'Bonjour {firstName}, {refuser} a refusé de signer le {document} {number} (réservation {reference}). Le départ ne peut pas avoir lieu sans contrat signé : le support Wayicar va vous contacter.',
  },
  [NotificationTemplate.ContractExpired]: {
    subject: 'Délai de signature dépassé',
    body: 'Bonjour {firstName}, le délai de signature du {document} {number} (réservation {reference}) est dépassé. Contactez le support Wayicar pour recevoir une nouvelle invitation.',
  },
  [NotificationTemplate.ContractSignatureReminder]: {
    subject: 'Rappel : {document} à signer',
    body: 'Bonjour {firstName}, le {document} {number} de la réservation {reference} attend votre signature avant le {deadline}.',
  },
  [NotificationTemplate.ContractShared]: {
    subject: '{Document} {number} partagé',
    body: 'Bonjour {firstName}, un lien temporaire vers le {document} {number} ({vehicle}) a été créé. Il est valable jusqu’au {expiresAt}.',
  },
  [NotificationTemplate.ContractCancelled]: {
    subject: 'Signature annulée',
    body: 'Bonjour {firstName}, la signature du {document} {number} (réservation {reference}) est annulée. {reason}',
  },
  [NotificationTemplate.CampaignApprovalRequired]: {
    subject: 'Campagne à valider',
    body: 'Bonjour {firstName}, la campagne « {title} » de {author} vise {recipients} destinataires. Relisez-la et validez-la avant son envoi.',
  },
  [NotificationTemplate.CampaignCompleted]: {
    subject: 'Campagne terminée',
    body: 'Bonjour {firstName}, la campagne « {title} » est terminée : {recipients} destinataires, {failed} envois en échec. Le rapport est disponible.',
  },
  [NotificationTemplate.CampaignFailureAlert]: {
    subject: 'Campagne suspendue',
    body: 'Bonjour {firstName}, la campagne « {title} » est suspendue : {failed} envois sur {sent} ont échoué. Vérifiez les canaux avant de la reprendre.',
  },
  [NotificationTemplate.DisputeAssigned]: {
    subject: 'Dossier {case} pris en charge',
    body: 'Bonjour {firstName}, l’équipe Wayicar instruit le litige {case} (réservation {reference}). Décision attendue avant le {deadline}.',
  },
  [NotificationTemplate.DisputeInfoRequested]: {
    subject: 'Dossier {case} : information demandée',
    body: 'Bonjour {firstName}, l’équipe Wayicar a besoin d’un complément pour le litige {case} : {message} Répondez avant le {deadline} dans l’application.',
  },
  [NotificationTemplate.VehicleServiceDue]: {
    subject: 'Entretien à prévoir : {service}',
    body: 'Bonjour {firstName}, l’entretien « {service} » de votre {vehicle} arrive à échéance {due}. Bloquez une date dans le calendrier.',
  },
  [NotificationTemplate.FleetInvitation]: {
    subject: '{owner} vous confie la gestion de son parc',
    body: 'Bonjour {firstName}, {owner} vous invite à gérer ses véhicules sur Wayicar. Acceptez ou refusez dans l’application.',
  },
  [NotificationTemplate.FleetInvitationAccepted]: {
    subject: '{manager} gère maintenant votre parc',
    body: 'Bonjour {firstName}, {manager} a accepté votre invitation. Vous pouvez changer ses droits à tout moment.',
  },
  [NotificationTemplate.FleetAccessRemoved]: {
    subject: 'Accès au parc retiré',
    body: 'Bonjour {firstName}, {owner} a mis fin à votre accès à la gestion de son parc.',
  },
  [NotificationTemplate.CompanyInvitation]: {
    subject: 'Invitation de {company}',
    body: 'Bonjour {firstName}, {company} vous invite à réserver en son nom sur Wayicar. Acceptez ou refusez dans l’application.',
  },
  [NotificationTemplate.CompanyInvoiceIssued]: {
    subject: 'Facture {number}',
    body: 'Bonjour {firstName}, la facture {number} de {company} est disponible : {amount}, à payer avant le {due}. Ouvrez votre compte entreprise pour la régler.',
  },
  [NotificationTemplate.CompanyInvoiceOverdue]: {
    subject: 'Facture {number} en retard',
    body: 'Bonjour {firstName}, la facture {number} de {company}, {amount}, devait être payée avant le {due}. Les nouvelles locations facturées sont bloquées jusqu’au règlement.',
  },
  [NotificationTemplate.CompanyDecision]: {
    subject: 'Compte entreprise {company}',
    body: 'Bonjour {firstName}, le compte entreprise {company} est maintenant {decision}. {reason}',
  },
  [NotificationTemplate.AdminApprovalRequested]: {
    subject: 'Une demande attend votre accord',
    body: 'Bonjour {firstName}, un administrateur demande à {operation}. Motif : {reason}. Validez ou refusez dans l’administration.',
  },
  [NotificationTemplate.StaffRoleChanged]: {
    subject: 'Vos droits ont changé',
    body: 'Bonjour {firstName}, le rôle {role} vous a été {change}. Reconnectez-vous pour continuer.',
  },
  [NotificationTemplate.StaffMfaReset]: {
    subject: 'Double authentification remise à zéro',
    body: 'Bonjour {firstName}, un administrateur a remis à zéro votre double authentification. Si vous ne l’avez pas demandé, prévenez l’équipe tout de suite.',
  },
  [NotificationTemplate.PlatformAlertOpened]: {
    subject: 'Alerte : {indicator}',
    body: 'Bonjour {firstName}, un seuil est dépassé. {indicator} : {value}.',
  },
  [NotificationTemplate.PlatformReportReady]: {
    subject: 'Rapport prêt : {report}',
    body: 'Bonjour {firstName}, le rapport {report} du {from} au {to} est disponible dans l’administration.',
  },
  [NotificationTemplate.TrackerInstalled]: {
    subject: 'Traceur posé',
    body: 'Bonjour {firstName}, le traceur de votre {vehicle} est posé. Activez-le quand vous le souhaitez.',
  },
  [NotificationTemplate.TrackerConsulted]: {
    subject: 'Position du véhicule consultée',
    body: 'Bonjour {firstName}, la position de votre {vehicle} (réservation {reference}) vient d’être consultée. Le motif est visible dans la réservation.',
  },
  [NotificationTemplate.OwnerReportReady]: {
    subject: 'Votre rapport « {report} » est prêt',
    body: 'Bonjour {firstName}, le rapport « {report} » du {from} au {to} est disponible dans votre tableau de bord.',
  },
  [NotificationTemplate.MessageReceived]: {
    subject: 'Nouveau message de {author}',
    body: '{author} vous a écrit au sujet de la réservation {reference} : « {excerpt} »',
  },
  [NotificationTemplate.MessageHidden]: {
    subject: 'Un de vos messages a été retiré',
    body: 'Bonjour {firstName}, un message de la réservation {reference} a été retiré après un signalement. Motif : {reason}',
  },
  [NotificationTemplate.DisputeMessage]: {
    subject: 'Nouveau message sur le dossier {case}',
    body: 'Bonjour {firstName}, {author} a écrit sur le litige {case} : « {excerpt} »',
  },
  [NotificationTemplate.DisputeMediation]: {
    subject: 'Médiation ouverte sur le dossier {case}',
    body: 'Bonjour {firstName}, l’équipe Wayicar ouvre une médiation sur le litige {case} : échangez avec l’autre partie dans le dossier pour trouver un accord.',
  },
  [NotificationTemplate.DisputeDecided]: {
    subject: 'Dossier {case} : décision rendue',
    body: 'Bonjour {firstName}, décision sur le litige {case} : {decision}. Motif : {reason}. Vous pouvez l’accepter ou la contester jusqu’au {deadline}.',
  },
  [NotificationTemplate.DisputeAppealDecided]: {
    subject: 'Dossier {case} : recours examiné',
    body: 'Bonjour {firstName}, le recours sur le litige {case} a été examiné : {decision}. Motif : {reason}. Cette décision est définitive.',
  },
  [NotificationTemplate.DisputeAgreementLapsed]: {
    subject: 'Dossier {case} : accord non confirmé',
    body: 'Bonjour {firstName}, l’accord amiable du litige {case} n’a pas été accepté par les deux parties à temps : la médiation reprend.',
  },
  [NotificationTemplate.DisputeEscalated]: {
    subject: 'Dossier {case} en retard',
    body: 'Bonjour {firstName}, le litige {case} (priorité {priority}) a dépassé son délai de traitement. Niveau d’escalade : {level}.',
  },
  [NotificationTemplate.DisputeOutstanding]: {
    subject: 'Reste dû sur le dossier {case}',
    body: 'Bonjour {firstName}, après retenue de la caution, {amount} restent dus par le locataire (litige {case}, réservation {reference}). À recouvrer hors application.',
  },
  [NotificationTemplate.ReviewInvitation]: {
    subject: 'Comment s’est passée la location ?',
    body: 'Bonjour {firstName}, donnez votre avis sur {other} (réservation {reference}, {vehicle}) avant le {deadline}. Il restera masqué jusqu’à ce que {other} donne le sien.',
  },
  [NotificationTemplate.ReviewReminder]: {
    subject: 'Plus que quelques jours pour votre avis',
    body: 'Bonjour {firstName}, votre avis sur {other} (réservation {reference}) est attendu avant le {deadline}.',
  },
  [NotificationTemplate.ReviewPublished]: {
    subject: 'Nouvel avis sur votre profil',
    body: 'Bonjour {firstName}, {author} a publié un avis sur vous : {rating}/5 (réservation {reference}). Vous pouvez y répondre dans l’application.',
  },
  [NotificationTemplate.ReviewResponded]: {
    subject: '{author} a répondu à votre avis',
    body: 'Bonjour {firstName}, {author} a répondu à votre avis sur la réservation {reference}.',
  },
  [NotificationTemplate.ReviewReported]: {
    subject: 'Votre {content} a été signalé',
    body: 'Bonjour {firstName}, votre {content} sur la réservation {reference} a été signalé (dossier {case}). Il reste visible pendant son examen par l’équipe Wayicar.',
  },
  [NotificationTemplate.ReviewInfoRequested]: {
    subject: 'Dossier {case} : information demandée',
    body: 'Bonjour {firstName}, l’équipe Wayicar a besoin d’un complément pour le dossier {case} : {message}',
  },
  [NotificationTemplate.ReviewModerated]: {
    subject: 'Dossier {case} : décision rendue',
    body: 'Bonjour {firstName}, décision sur le {content} de la réservation {reference} : {decision}. Motif : {reason}. {appeal}',
  },
  [NotificationTemplate.ReviewAppealDecided]: {
    subject: 'Dossier {case} : recours examiné',
    body: 'Bonjour {firstName}, votre recours sur le dossier {case} a été examiné : {decision}. Motif : {reason}. Cette décision est définitive.',
  },
  [NotificationTemplate.ReviewSanctioned]: {
    subject: 'Avertissement de modération',
    body: 'Bonjour {firstName}, suite au dossier {case}, {sanction} Motif : {reason}',
  },
  [NotificationTemplate.BadgeAwarded]: {
    subject: 'Nouveau badge : {badge}',
    body: 'Bonjour {firstName}, félicitations : vous obtenez le badge « {badge} ». Il apparaît sur votre profil et vos annonces.',
  },
  [NotificationTemplate.BadgeRemoved]: {
    subject: 'Badge retiré : {badge}',
    body: 'Bonjour {firstName}, le badge « {badge} » n’apparaît plus sur votre profil : {criteria}',
  },
};

/** Texte par défaut d'un modèle : version 1, base des versions personnalisées. */
export const defaultTemplate = (template: NotificationTemplate) => TEMPLATES[template];

export function fillTemplate(text: string, params: Record<string, string>): string {
  return text
    .replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export function renderTemplate(template: NotificationTemplate, params: Record<string, string>) {
  const { subject, body } = TEMPLATES[template];
  return { subject: fillTemplate(subject, params), text: fillTemplate(body, params) };
}
