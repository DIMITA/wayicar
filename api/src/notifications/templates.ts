export enum NotificationTemplate {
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
  [NotificationTemplate.KycExpiryReminder]: {
    subject: 'Document bientôt expiré',
    body: 'Bonjour {firstName}, un de vos documents d’identité expire le {expiresOn}. Pensez à le renouveler pour continuer à utiliser Wayicar.',
  },
};

export function renderTemplate(template: NotificationTemplate, params: Record<string, string>) {
  const { subject, body } = TEMPLATES[template];
  const text = body.replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? '');
  return { subject, text };
}
