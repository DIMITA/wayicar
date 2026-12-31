import { EVENT_LABELS } from './event-labels';

/** Libellés des codes de l'API. Un sens propre à un écran se précise dans sa colonne. */
export const LABELS: Record<string, string> = {
  ...EVENT_LABELS,
  // Rôles et comptes
  ADMIN: 'Administrateur', SUPPORT: 'Support', DRIVER: 'Conducteur', OWNER: 'Propriétaire', RENTER: 'Locataire',
  USER: 'Utilisateur', SYSTEM: 'Système', STAFF: 'Équipe', AUTHOR: 'L’auteur', REPORTERS: 'Les personnes qui signalent', BOTH: 'Les deux parties',
  ACTIVE: 'Actif', INACTIVE: 'Inactif', DEACTIVATED: 'Désactivé', SUSPENDED: 'Suspendu', DELETED: 'Supprimé', DISABLED: 'Désactivé',
  // KYC
  NOT_STARTED: 'Non commencé', IN_PROGRESS: 'En cours', INFO_REQUIRED: 'Compléments demandés', MANUAL_REVIEW: 'À examiner',
  VERIFIED: 'Vérifié', EXPIRED: 'Expiré', REJECTED: 'Refusé', REVOKED: 'Retiré', APPEAL_PENDING: 'Recours à examiner', REJECTED_FINAL: 'Refus définitif',
  IDENTITY: 'Pièce d’identité', DRIVING_LICENCE: 'Permis de conduire', SELFIE: 'Selfie', NATIONAL_ID: 'Carte nationale d’identité', PASSPORT: 'Passeport', RESIDENCE_PERMIT: 'Titre de séjour',
  DOCUMENT_EXPIRED: 'Document expiré', DOCUMENT_UNREADABLE: 'Document illisible', IDENTITY_MISMATCH: 'Identité différente', SUSPECTED_FORGERY: 'Document probablement falsifié',
  BIOMETRIC_FAILURE: 'Visage non reconnu', LICENCE_INVALID: 'Permis non valable', INSUFFICIENT_PROOF: 'Justificatifs insuffisants', SUSPECTED_FRAUD: 'Fraude probable',
  DUPLICATE_DOCUMENT: 'Document déjà utilisé par un autre compte', NAME_MISMATCH: 'Nom différent du profil', UNDERAGE: 'Âge minimum non atteint',
  FRONT: 'Recto', BACK: 'Verso',
  // Véhicules
  DRAFT: 'Brouillon', PENDING_REVIEW: 'À valider', CHANGES_REQUESTED: 'Corrections demandées', PUBLISHED: 'Publié', PAUSED: 'En pause', ARCHIVED: 'Archivé',
  IN_REVIEW: 'En examen', ACCEPTED: 'Accepté', REPLACED: 'Remplacé', VALID: 'Valable', TO_RENEW: 'À renouveler', ABSENT: 'Absent',
  REGISTRATION: 'Carte grise', INSURANCE: 'Assurance', TECHNICAL_INSPECTION: 'Contrôle technique', MANDATE: 'Mandat du propriétaire',
  UNREADABLE: 'Illisible', INCONSISTENT: 'Informations incohérentes', HOLDER_MISMATCH: 'Titulaire différent', FORGED: 'Falsifié', WRONG_DOCUMENT: 'Mauvais document',
  DOCUMENTS_INVALID: 'Documents non valables', DOCUMENTS_EXPIRED: 'Documents expirés', PHOTOS_NON_COMPLIANT: 'Photos non conformes', MISLEADING_INFORMATION: 'Informations trompeuses',
  OWNER_KYC_SUSPENDED: 'KYC du propriétaire suspendu', CONFIRMED_REPORT: 'Signalement confirmé', TERMS_VIOLATION: 'Conditions non respectées',
  PREVENTIVE_MAINTENANCE: 'Entretien prévu', CORRECTIVE_MAINTENANCE: 'Réparation', BREAKDOWN: 'Panne', ACCIDENT: 'Accident', ADMINISTRATIVE_IMMOBILISATION: 'Immobilisation administrative',
  EXCEPTIONAL_CLEANING: 'Nettoyage exceptionnel', MANUFACTURER_RECALL: 'Rappel du constructeur',
  PETROL: 'Essence', DIESEL: 'Diesel', HYBRID: 'Hybride', ELECTRIC: 'Électrique', LPG: 'GPL', AUTOMATIC: 'Automatique', MANUAL: 'Manuelle',
  FLEXIBLE: 'Souple', MODERATE: 'Modérée', STRICT: 'Stricte', CREATED: 'Créé', UPDATED: 'Modifié', INSTALLED: 'Posé', REMOVED: 'Retiré',
  REAR: 'Arrière', LEFT: 'Côté gauche', RIGHT: 'Côté droit', INTERIOR_FRONT: 'Habitacle avant', INTERIOR_REAR: 'Habitacle arrière', DASHBOARD: 'Tableau de bord', TRUNK: 'Coffre',
  // Réservations
  PENDING_OWNER: 'Réponse attendue', PENDING_PAYMENT: 'Paiement attendu', CONFIRMED: 'Confirmé', COMPLETED: 'Terminé', DISPUTED: 'En litige', REFUSED: 'Refusé', CANCELLED: 'Annulé',
  VEHICLE_UNAVAILABLE: 'Véhicule indisponible', DATES_NOT_SUITABLE: 'Dates non adaptées', RENTER_PROFILE: 'Profil du locataire', OTHER: 'Autre',
  CHANGE_OF_PLANS: 'Changement de projet', FOUND_ANOTHER_VEHICLE: 'Autre véhicule trouvé', VEHICLE_DAMAGED: 'Véhicule endommagé', RENTER_UNREACHABLE: 'Locataire injoignable', FORCE_MAJEURE: 'Force majeure',
  RENTAL: 'Location', SERVICE_FEE: 'Frais de service', DEPOSIT: 'Caution', OPTIONS: 'Options', DELIVERY: 'Livraison', BOOKING: 'Réservation', EXTENSION: 'Prolongation', MODIFICATION: 'Modification',
  HELD: 'Retenu', RELEASED: 'Rendu', PLANNED: 'Prévu', APPLIED: 'Appliqué',
  // Contrats
  CONTRACT: 'Contrat', AMENDMENT: 'Avenant', TO_SIGN: 'À signer', PARTIALLY_SIGNED: 'Signé en partie', SIGNED: 'Signé', SUPERSEDED: 'Remplacé', RETIRED: 'Retiré', BOOKING_CONFIRMED: 'Réservation confirmée',
  // États des lieux
  CHECK_IN: 'Départ', CHECK_OUT: 'Retour', PENDING_SIGNATURES: 'Signatures attendues', VALIDATED: 'Validé', EMPTY: 'Vide', QUARTER: '1/4', HALF: '1/2', THREE_QUARTERS: '3/4', FULL: 'Plein',
  PHOTO: 'Photo', VIDEO: 'Vidéo', MINOR: 'Mineur', MAJOR: 'Majeur', KEYS: 'Clés',
  // Paiements
  TODO: 'À faire', DECLARED: 'Déclaré', FAILED: 'Échoué', INITIATED: 'Commencé', PENDING: 'En attente', SUCCEEDED: 'Réussi', TIMEOUT: 'Délai dépassé', PARTIALLY_REFUNDED: 'Remboursé en partie', REFUNDED: 'Remboursé',
  READY: 'Prêt', PAID: 'Payé', REQUESTED: 'Demandé', SUBMITTED: 'Envoyé', APPROVED: 'Validé', CHARGE: 'Paiement', REFUND: 'Remboursement', PAYOUT: 'Versement', DEPOSIT_SETTLEMENT: 'Règlement de caution',
  DURING_RENTAL: 'Pendant la location', DISPUTE_DECISION: 'Décision d’un litige', SERVICE_ISSUE: 'Problème de service', GOODWILL: 'Geste commercial', MOBILE_MONEY: 'Mobile Money', SETTLED: 'Réglé', BANK_TRANSFER: 'Virement bancaire', BANK: 'Virement bancaire', CARD: 'Carte bancaire',
  PAYOUT_ACCOUNT_MISSING: 'Compte de versement absent', KYC_NOT_VERIFIED: 'KYC non vérifié', RISK_REFUSED: 'Risque à lever par la conformité', OWNER_PAYOUT: 'Versement au propriétaire', CORRECTION: 'Correction', CREDIT: 'Avoir', UNDER_REVIEW: 'En vérification', CLOSED: 'Clos',
  WALLET_TOP_UP: 'Rechargement du wallet', WALLET_WITHDRAWAL: 'Retrait du wallet', WALLET: 'Wallet', AVAILABLE: 'Disponible',
  PAYMENT_RECEIPT: 'Reçu de paiement', REFUND_RECEIPT: 'Reçu de remboursement', PAYOUT_STATEMENT: 'Justificatif de versement', TOP_UP_RECEIPT: 'Reçu de rechargement', WITHDRAWAL_RECEIPT: 'Justificatif de retrait',
  CLIENT_INVOICE: 'Facture client', CLIENT_CREDIT_NOTE: 'Avoir client', COMMISSION_INVOICE: 'Facture de commission', COMMISSION_CREDIT_NOTE: 'Avoir de commission',
  // Parrainage, entreprises
  REVIEW: 'À vérifier', REWARDED: 'Récompensé', ISSUED: 'À payer', OVERDUE: 'En retard',
  // Conformité
  UNDER_WATCH: 'Sous surveillance', ACTION_REQUIRED: 'Action requise', ACCOUNT_SUSPENDED: 'Compte suspendu', CLEARED: 'Doute levé', CONFIRMED_FRAUD: 'Fraude confirmée', REPORTED: 'Déclaré aux autorités',
  LOW: 'Faible', NORMAL: 'Normale', MEDIUM: 'Moyenne', HIGH: 'Élevée', URGENT: 'Urgente', CRITICAL: 'Critique', INFO: 'Information', WARNING: 'Avertissement',
  UNUSUAL_AMOUNT: 'Montant inhabituel', NEW_ACCOUNT: 'Compte récent', SHARED_DEVICE: 'Téléphone partagé', SHARED_IP: 'Adresse partagée', FAST_WITHDRAWAL: 'Retrait très rapide', REPEATED_FAILURES: 'Échecs répétés', ACCOUNT_REVIEW: 'Compte en vérification', DAILY_AMOUNT: 'Montant du jour élevé',
  BOOKING_PAYMENT: 'Paiement d’une réservation', UPHELD: 'Confirmé', DISMISSED: 'Classé sans suite',
  // Avis
  FLAGGED: 'Signalé', HIDDEN: 'Masqué', KEEP: 'Conserver', HIDE: 'Masquer', DELETE: 'Supprimer', RESTORE: 'Rétablir', CONTESTED: 'Contesté', RESOLVED: 'Traité', RESPONSE: 'Réponse', REVIEW_BAN: 'Interdiction de publier',
  FAKE_REVIEW: 'Faux avis', OFFENSIVE: 'Propos offensants', HARASSMENT: 'Harcèlement', DEFAMATION: 'Diffamation', PERSONAL_DATA: 'Données personnelles', SPAM: 'Publicité', ILLEGAL: 'Contenu illégal', CONFLICT_OF_INTEREST: 'Conflit d’intérêts',
  COMMUNICATION: 'Communication', LISTING_ACCURACY: 'Conformité de l’annonce', VEHICLE_CONDITION: 'État du véhicule', PUNCTUALITY: 'Ponctualité', CONDITIONS_RESPECT: 'Respect des conditions', CLEANLINESS: 'Propreté',
  // Litiges
  OPEN: 'Ouvert', TO_QUALIFY: 'À qualifier', INVESTIGATING: 'En instruction', AWAITING_INFO: 'Complément attendu', MEDIATION: 'En médiation', RECOMMENDED: 'Décision à valider', DECISION_VALIDATED: 'Décision rendue',
  APPEALED: 'Recours', PAYMENT_IN_PROGRESS: 'Règlement en cours', AMICABLE: 'Accord amiable', PARTIAL_RETENTION: 'Retenue d’une partie de la caution', FULL_RETENTION: 'Retenue de toute la caution', COMPENSATION: 'Indemnisation du propriétaire',
  CONFIRM: 'Confirmer la décision', AMEND: 'Modifier la décision', REOPEN: 'Reprendre l’instruction', LINKED: 'Pièce de la plateforme', UPLOADED: 'Pièce déposée',
  DAMAGE: 'Dommages', LATE_RETURN: 'Retard de restitution', NO_SHOW: 'Absence au rendez-vous', PAYMENT: 'Paiement', FRAUD: 'Fraude', NOT_AS_DESCRIBED: 'Véhicule non conforme', BEHAVIOUR: 'Comportement',
  // Notifications
  PUSH: 'Notification', EMAIL: 'E-mail', SMS: 'SMS', IN_APP: 'Dans l’application', SENT: 'Envoyé', DELIVERED: 'Reçu', READ: 'Lu', UNREAD: 'Non lu', PENDING_APPROVAL: 'Validation attendue', SCHEDULED: 'Programmé', RUNNING: 'En cours d’envoi',
  BOOKINGS: 'Réservations', PAYMENTS: 'Paiements', KYC: 'Vérification d’identité', CONTRACTS: 'Contrats', INSPECTIONS: 'États des lieux', DISPUTES: 'Litiges', MESSAGES: 'Messages', VEHICLES: 'Véhicules', REVIEWS: 'Avis', SECURITY: 'Sécurité', MARKETING: 'Offres et nouveautés', SERVICE: 'Informations du service', ADMINISTRATIVE: 'Information du service',
  // Administration
  GRANT_STAFF_ROLE: 'Ajout d’un membre de l’équipe', REVOKE_ADMIN_ROLE: 'Retrait d’un administrateur', CHANGE_SETTING: 'Changement de réglage', DELETE_ACCOUNT: 'Suppression d’un compte', LIFT_HOLD: 'Levée d’un gel de preuves',
  VEHICLE: 'Véhicule', DISPUTE: 'Litige', COMPLIANCE: 'Conformité', DIRECTION: 'Direction', FINANCE: 'Finances', TECHNICAL: 'Technique',
  // Rapports
  USERS: 'Utilisateurs', NOTIFICATIONS: 'Notifications', REVENUE: 'Chiffre d’affaires', COMMISSIONS: 'Commissions', PAYOUTS: 'Versements', REFUNDS: 'Remboursements', DEPOSITS: 'Cautions', TAXES: 'Pièces fiscales',
  WEEKLY: 'Chaque semaine', MONTHLY: 'Chaque mois', CSV: 'CSV', XLSX: 'Excel', PDF: 'PDF', JSON: 'JSON', SANCTIONED: 'Sur une liste de sanctions',
  fr: 'Français', en: 'Anglais', true: 'Oui', false: 'Non',
};

export type Tone = 'good' | 'warning' | 'danger' | 'neutral' | 'info';

const TONES: Record<Exclude<Tone, 'neutral'>, string[]> = {
  good: ['ACTIVE', 'VERIFIED', 'PUBLISHED', 'CONFIRMED', 'COMPLETED', 'SIGNED', 'SUCCEEDED', 'PAID', 'REFUNDED', 'APPROVED', 'ACCEPTED', 'VALIDATED', 'DELIVERED', 'READ', 'REWARDED', 'CLEARED', 'RESOLVED', 'VALID', 'APPLIED'],
  warning: ['MANUAL_REVIEW', 'APPEAL_PENDING', 'PENDING_REVIEW', 'PENDING_OWNER', 'PENDING_PAYMENT', 'TO_SIGN', 'PARTIALLY_SIGNED', 'PENDING', 'TODO', 'HELD', 'REVIEW', 'INFO_REQUIRED', 'CHANGES_REQUESTED', 'TO_QUALIFY', 'RECOMMENDED', 'APPEALED', 'AWAITING_INFO', 'PENDING_APPROVAL', 'FLAGGED', 'CONTESTED', 'UNDER_REVIEW', 'UNDER_WATCH', 'WARNING', 'HIGH', 'DECLARED', 'REQUESTED', 'PENDING_SIGNATURES', 'TO_RENEW', 'ISSUED'],
  danger: ['SUSPENDED', 'REJECTED', 'REJECTED_FINAL', 'REVOKED', 'FAILED', 'DISPUTED', 'ACCOUNT_SUSPENDED', 'ACTION_REQUIRED', 'CRITICAL', 'URGENT', 'DELETED', 'CONFIRMED_FRAUD', 'EXPIRED', 'REFUSED', 'TIMEOUT', 'HIDDEN', 'OVERDUE'],
  info: ['IN_PROGRESS', 'IN_REVIEW', 'INVESTIGATING', 'MEDIATION', 'OPEN', 'RUNNING', 'SCHEDULED', 'READY', 'SENT', 'INFO', 'INSTALLED', 'PLANNED', 'DECISION_VALIDATED', 'PAYMENT_IN_PROGRESS'],
};
const TONE_OF = new Map(
  Object.entries(TONES).flatMap(([tone, codes]) => codes.map((code) => [code, tone as Tone])),
);

export const toneOf = (code: string): Tone => TONE_OF.get(code) ?? 'neutral';

/** Un code inconnu reste lisible, jamais masqué. */
export const labelOf = (code: string, own?: Record<string, string>): string =>
  own?.[code] ?? LABELS[code] ?? code.replaceAll('_', ' ').toLowerCase();
