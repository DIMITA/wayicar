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
};

export function renderTemplate(template: NotificationTemplate, params: Record<string, string>) {
  const { subject, body } = TEMPLATES[template];
  const text = body.replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? '');
  return { subject, text };
}
