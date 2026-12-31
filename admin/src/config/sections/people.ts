import { choice, choices, col, flag, integer, money, patch, pick, post, put, reason, remove, search, several, status, text } from '../kit';
import { type Section } from '../types';

const KYC = 'NOT_STARTED IN_PROGRESS INFO_REQUIRED MANUAL_REVIEW VERIFIED SUSPENDED EXPIRED REJECTED REVOKED APPEAL_PENDING REJECTED_FINAL';
const CATEGORIES = 'BOOKINGS PAYMENTS KYC CONTRACTS INSPECTIONS DISPUTES MESSAGES VEHICLES REVIEWS SECURITY MARKETING SERVICE';
const comment = (label = 'Commentaire interne') => reason(3, 1000, 'comment', label);
const toExamine = status('status', 'MANUAL_REVIEW APPEAL_PENDING');

export const users: Section = {
  slug: 'utilisateurs',
  title: 'Utilisateurs',
  group: 'Comptes',
  intro: 'Rechercher un compte, le suspendre ou le réactiver.',
  list: {
    route: '/users',
    detailId: 'id',
    empty: 'Aucun compte ne correspond.',
    filters: [
      search('q', 'Recherche', 'Nom, téléphone, e-mail'),
      choice('status', 'Statut', 'ACTIVE SUSPENDED DEACTIVATED DELETED'),
      choice('role', 'Rôle', 'DRIVER OWNER SUPPORT ADMIN'),
      choice('kycStatus', 'Vérification', KYC),
    ],
    columns: [
      col(['firstName', 'lastName'], 'Nom'),
      col('phone', 'Téléphone'),
      col('email', 'E-mail'),
      col('roles', 'Rôles', 'codes'),
      col('status', 'Compte', 'status'),
      col('kycStatus', 'Vérification', 'status'),
      col('createdAt', 'Inscription', 'date'),
    ],
  },
  detail: {
    route: '/users/{id}',
    title: ['firstName', 'lastName'],
    status: 'status',
    blocks: [
      {
        kind: 'fields',
        title: 'Compte',
        items: [
          col('phone', 'Téléphone'),
          col('email', 'E-mail'),
          col('emailVerified', 'E-mail vérifié', 'boolean'),
          col('city', 'Ville'),
          col('roles', 'Rôles', 'codes'),
          col('kycStatus', 'Vérification', 'status'),
          col('createdAt', 'Inscription', 'datetime'),
          col('statusReason', 'Motif du statut', 'long'),
          col('suspendedUntil', 'Suspendu jusqu’au', 'datetime'),
          col('lockedUntil', 'Connexion bloquée jusqu’au', 'datetime'),
        ],
      },
      {
        kind: 'fields',
        title: 'Activité',
        of: 'activity',
        items: [
          col('bookingsAsRenter', 'Locations', 'number'),
          col('bookingsAsOwner', 'Locations de ses véhicules', 'number'),
          col('vehicles', 'Véhicules', 'number'),
          col('disputes', 'Litiges', 'number'),
          col('complianceAlerts', 'Alertes de conformité', 'number'),
          col('walletBalance', 'Solde du wallet', 'money'),
        ],
      },
      {
        kind: 'fields',
        title: 'Préférences de notification',
        route: '/users/{id}/notification-preferences',
        items: [
          col('channels', 'Canaux', 'details'),
          col('categories', 'Sujets', 'details'),
          col('quietHours', 'Heures calmes', 'details'),
          col('updatedAt', 'Modifiées le', 'datetime'),
        ],
      },
      {
        kind: 'table',
        title: 'Sanctions sur les avis',
        route: '/users/{id}/review-sanctions',
        empty: 'Aucune sanction.',
        columns: [
          col('type', 'Sanction', 'code'),
          col('reason', 'Motif', 'long'),
          col('until', 'Jusqu’au', 'date'),
          col('liftedAt', 'Levée le', 'date'),
        ],
        actions: [
          post('Lever', '/review-sanctions/{id}/lift', {
            when: [{ key: 'liftedAt', in: [null] }],
            fields: [reason(5, 1000, 'message', 'Message à la personne')],
          }),
        ],
      },
      {
        kind: 'table',
        title: 'Journal des actions de l’équipe',
        route: '/audit/objects/{id}',
        onDemand: 'Afficher le journal',
        columns: [
          col('occurredAt', 'Date', 'datetime'),
          col('action', 'Action'),
          col('actorId', 'Par', 'user'),
          col('reason', 'Motif', 'long'),
          col('success', 'Réussie', 'boolean'),
        ],
      },
    ],
    actions: [
      post('Suspendre', '/users/{id}/suspend', {
        danger: true,
        when: status('status', 'ACTIVE'),
        fields: [reason(), { name: 'until', label: 'Jusqu’au', type: 'moment', help: 'Vide : sans date de fin.' }],
        help: 'La personne est déconnectée et ne peut plus réserver ni louer.',
        done: 'Compte suspendu.',
      }),
      post('Réactiver', '/users/{id}/reactivate', {
        primary: true,
        when: status('status', 'SUSPENDED'),
        fields: [reason()],
        done: 'Compte réactivé.',
      }),
      patch('Préférences de notification', '/users/{id}/notification-preferences', {
        fields: [
          { name: 'channels', label: 'Canaux', type: 'switches', options: 'PUSH EMAIL SMS'.split(' ').map((value) => ({ value })) },
          { name: 'categories', label: 'Sujets', type: 'switches', options: CATEGORIES.split(' ').map((value) => ({ value })) },
          { name: 'quietHours.start', label: 'Heures calmes : début', type: 'time' },
          { name: 'quietHours.end', label: 'Heures calmes : fin', type: 'time' },
        ],
        help: 'Seuls les choix que vous touchez changent.',
        done: 'Préférences enregistrées.',
      }),
      post('Recalculer la note de propriétaire', '/reputations/{type}/{id}/recompute', { params: { type: '=owner' }, done: 'Note recalculée.' }),
      post('Recalculer la note de locataire', '/reputations/{type}/{id}/recompute', { params: { type: '=renter' }, done: 'Note recalculée.' }),
      post('Supprimer le compte', '/users/{id}/delete', {
        danger: true,
        when: [{ key: 'status', notIn: ['DELETED'] }],
        fields: [reason(5, 500)],
        help: 'Un second administrateur doit valider. Les données personnelles sont ensuite effacées.',
      }),
    ],
  },
};

export const kyc: Section = {
  slug: 'verifications',
  title: 'Vérifications KYC',
  group: 'Comptes',
  intro: 'Contrôler les pièces déposées et décider.',
  list: {
    route: '/kyc/files',
    detailId: 'id',
    empty: 'Aucun dossier à examiner.',
    filters: [choices('status', 'Statut', KYC)],
    columns: [
      col(['firstName', 'lastName'], 'Nom'),
      col('status', 'Statut', 'status'),
      col('anomalies', 'Points d’attention', 'codes'),
      col('submittedAt', 'Transmis le', 'datetime'),
      col('overdue', 'Hors délai', 'boolean'),
    ],
  },
  create: [
    post('Vérifier les expirations', '/kyc/maintenance/expiry', { help: 'Passe tout de suite les pièces expirées. Cette vérification tourne aussi chaque jour.' }),
  ],
  detail: {
    route: '/kyc/files/{id}',
    title: ['user.firstName', 'user.lastName'],
    status: 'status',
    blocks: [
      {
        kind: 'fields',
        title: 'Dossier',
        items: [
          col('user.id', 'Compte', 'user'),
          col('user.phone', 'Téléphone'),
          col('user.birthDate', 'Date de naissance', 'date'),
          col('user.roles', 'Rôles', 'codes'),
          col('anomalies', 'Points d’attention', 'codes'),
          col('submittedAt', 'Transmis le', 'datetime'),
          col('rejectionReason', 'Motif du refus', 'code'),
          col('rejectionCount', 'Refus', 'number'),
          col('appealMessage', 'Message du recours', 'long'),
          col('requestedDocuments', 'Pièces demandées', 'codes'),
          col('userMessage', 'Message envoyé', 'long'),
          col('expiresOn', 'Valable jusqu’au', 'date'),
        ],
      },
      {
        kind: 'table',
        title: 'Pièces',
        of: 'documents',
        empty: 'Aucune pièce déposée.',
        columns: [
          col('images', 'Images', 'files'),
          col('type', 'Pièce', 'code'),
          col('status', 'Statut', 'status'),
          col(['firstName', 'lastName'], 'Nom lu'),
          col('birthDate', 'Naissance', 'date'),
          col('documentNumberLast4', 'Fin du numéro'),
          col('issuingCountry', 'Pays'),
          col('issueDate', 'Délivrée le', 'date'),
          col('expiryDate', 'Expire le', 'date'),
          col('categories', 'Catégories', 'codes'),
        ],
      },
      {
        kind: 'table',
        title: 'Anciennes pièces',
        of: 'previousDocuments',
        empty: 'Aucune ancienne pièce.',
        columns: [col('type', 'Pièce', 'code'), col('status', 'Statut', 'status'), col('createdAt', 'Déposée le', 'date')],
      },
      {
        kind: 'table',
        title: 'Historique',
        of: 'history',
        columns: [
          col('occurredAt', 'Date', 'datetime'),
          col('fromStatus', 'De', 'code'),
          col('toStatus', 'Vers', 'status'),
          col('reason', 'Motif', 'code'),
          col('comment', 'Commentaire', 'long'),
          col('actorId', 'Par', 'user'),
        ],
      },
    ],
    actions: [
      post('Valider', '/kyc/files/{id}/approve', { primary: true, when: toExamine, fields: [comment()], done: 'Identité validée.' }),
      post('Demander des pièces', '/kyc/files/{id}/request-info', {
        when: toExamine,
        fields: [several('documents', 'Pièces à redonner', 'IDENTITY DRIVING_LICENCE SELFIE', { required: true }), reason(3, 500, 'message', 'Message à la personne')],
        done: 'Demande envoyée.',
      }),
      post('Refuser', '/kyc/files/{id}/reject', {
        danger: true,
        when: toExamine,
        fields: [
          pick('reason', 'Motif', 'DOCUMENT_EXPIRED DOCUMENT_UNREADABLE IDENTITY_MISMATCH SUSPECTED_FORGERY BIOMETRIC_FAILURE LICENCE_INVALID INSUFFICIENT_PROOF SUSPECTED_FRAUD', { required: true }),
          comment(),
          flag('final', 'Refus définitif, sans nouvel essai'),
        ],
        done: 'Dossier refusé.',
      }),
      post('Clore définitivement', '/kyc/files/{id}/close', { danger: true, when: status('status', 'REJECTED'), fields: [comment()] }),
      post('Suspendre', '/kyc/files/{id}/suspend', { danger: true, when: status('status', 'VERIFIED'), fields: [comment()] }),
      post('Réactiver', '/kyc/files/{id}/reactivate', { primary: true, when: status('status', 'SUSPENDED'), fields: [comment()] }),
      post('Retirer la vérification', '/kyc/files/{id}/revoke', { danger: true, when: status('status', 'VERIFIED'), fields: [comment()] }),
    ],
  },
};

export const companies: Section = {
  slug: 'entreprises',
  title: 'Entreprises',
  group: 'Comptes',
  intro: 'Valider les comptes entreprise.',
  list: {
    route: '/companies',
    empty: 'Aucune entreprise.',
    filters: [choice('status', 'Statut', 'PENDING ACTIVE REJECTED SUSPENDED')],
    columns: [
      col('name', 'Entreprise'),
      col('registrationNumber', 'Registre du commerce'),
      col('taxNumber', 'Numéro fiscal'),
      col('address', 'Adresse', 'long'),
      col('billingEmail', 'E-mail de facturation'),
      col('createdBy', 'Demandée par', 'user'),
      col('status', 'Statut', 'status'),
      col('decisionReason', 'Motif', 'long'),
    ],
    actions: [
      post('Valider', '/companies/{id}/decision', { primary: true, when: status('status', 'PENDING SUSPENDED'), body: { status: 'ACTIVE' }, fields: [reason(0, 500, 'reason', 'Remarque', { required: false })] }),
      post('Refuser', '/companies/{id}/decision', { danger: true, when: status('status', 'PENDING'), body: { status: 'REJECTED' }, fields: [reason(0, 500)] }),
      post('Suspendre', '/companies/{id}/decision', { danger: true, when: status('status', 'ACTIVE'), body: { status: 'SUSPENDED' }, fields: [reason(0, 500)] }),
      put('Facturation', '/companies/{id}/billing', {
        when: status('status', 'ACTIVE SUSPENDED'),
        help: 'Wayicar avance l’argent au propriétaire et l’entreprise paie sa facture du mois à l’échéance.',
        fields: [
          money('creditLimit', 'Encours maximum', { min: 0, max: 1_000_000_000, from: 'creditLimit', help: 'Vide : valeur des réglages. 0 : pas de facture à échéance.' }),
          integer('paymentTermDays', 'Délai de paiement (jours)', { min: 1, max: 120, from: 'paymentTermDays', help: 'Vide : valeur des réglages.' }),
        ],
      }),
    ],
  },
};

export const companyInvoices: Section = {
  slug: 'factures-entreprises',
  title: 'Factures des entreprises',
  group: 'Argent',
  intro: 'Factures mensuelles à échéance. Constatez ici les virements et les chèques reçus.',
  list: {
    route: '/companies/invoices',
    empty: 'Aucune facture.',
    filters: [choice('state', 'Statut', 'ISSUED OVERDUE PAID')],
    columns: [
      col('number', 'Facture'),
      col('companyName', 'Entreprise'),
      col('amount', 'Montant', 'money'),
      col('issuedAt', 'Émise le', 'date'),
      col('dueAt', 'Échéance', 'date'),
      col('state', 'Statut', 'status'),
      col('paidAt', 'Payée le', 'date'),
      col('paymentReference', 'Référence du paiement'),
    ],
    actions: [
      post('Constater le paiement', '/companies/invoices/{id}/paid', {
        primary: true,
        when: status('state', 'ISSUED OVERDUE'),
        fields: [text('reference', 'Référence du virement ou du chèque', { required: true, min: 3, max: 100 })],
      }),
    ],
  },
};

export const referrals: Section = {
  slug: 'parrainages',
  title: 'Parrainages',
  group: 'Comptes',
  intro: 'Parrainages à vérifier avant de verser l’avoir.',
  list: {
    route: '/referrals',
    query: { status: 'REVIEW' },
    empty: 'Aucun parrainage dans ce statut.',
    filters: [choice('status', 'Statut', 'PENDING REVIEW REWARDED REJECTED EXPIRED')],
    columns: [
      col('referrerId', 'Parrain', 'user'),
      col('refereeId', 'Filleul', 'user'),
      col('referrerAmount', 'Avoir du parrain', 'money'),
      col('refereeAmount', 'Avoir du filleul', 'money'),
      col('bookingId', 'Réservation', 'booking'),
      col('status', 'Statut', 'status'),
      col('createdAt', 'Créé le', 'date'),
      col('decisionReason', 'Motif', 'long'),
    ],
    actions: [
      post('Accorder', '/referrals/{id}/decision', { primary: true, when: status('status', 'REVIEW'), body: { approve: true }, fields: [reason(5, 300)] }),
      post('Refuser', '/referrals/{id}/decision', { danger: true, when: status('status', 'REVIEW'), body: { approve: false }, fields: [reason(5, 300)] }),
    ],
  },
};

export const coupons: Section = {
  slug: 'coupons',
  title: 'Coupons',
  group: 'Comptes',
  intro: 'Avoirs offerts avec un code. Un second administrateur valide chaque coupon.',
  list: {
    route: '/coupons',
    empty: 'Aucun coupon.',
    columns: [
      col('code', 'Code'),
      col('label', 'Offre'),
      col('amount', 'Avoir', 'money'),
      col('redemptions', 'Utilisés', 'number'),
      col('maxRedemptions', 'Maximum', 'number'),
      col('newUsersOnly', 'Nouveaux clients', 'boolean'),
      col('expiresAt', 'Expire le', 'date'),
      col('status', 'Statut', 'status'),
    ],
    actions: [
      post('Valider', '/coupons/{id}/approve', { primary: true, when: status('status', 'PENDING') }),
      post('Désactiver', '/coupons/{id}/disable', { danger: true, when: status('status', 'PENDING ACTIVE') }),
    ],
  },
  create: [
    post('Créer un coupon', '/coupons', {
      primary: true,
      fields: [
        text('code', 'Code', { required: true, min: 4, max: 20, help: 'Lettres, chiffres et tirets.' }),
        text('label', 'Nom de l’offre', { required: true, min: 5, max: 200 }),
        money('amount', 'Montant de l’avoir', { required: true, min: 1, max: 1_000_000 }),
        integer('maxRedemptions', 'Nombre maximum d’utilisations', { required: true, min: 1, max: 100_000 }),
        { name: 'expiresAt', label: 'Expire le', type: 'moment', required: true },
        integer('creditValidityDays', 'Durée de l’avoir (jours)', { min: 1, max: 1825 }),
        flag('newUsersOnly', 'Réservé aux nouveaux clients'),
      ],
      done: 'Coupon créé. Un autre administrateur doit le valider.',
    }),
  ],
};

export const staff: Section = {
  slug: 'equipe',
  title: 'Équipe',
  group: 'Système',
  intro: 'Membres de l’équipe et double authentification.',
  list: {
    route: '/staff',
    empty: 'Aucun membre.',
    columns: [
      col(['firstName', 'lastName'], 'Nom'),
      col('email', 'E-mail'),
      col('roles', 'Rôles', 'codes'),
      col('mfaEnabled', 'Double authentification', 'boolean'),
      col('lastActiveAt', 'Dernière activité', 'datetime'),
      col('status', 'Compte', 'status'),
    ],
    actions: [
      remove('Retirer un rôle', '/staff/{id}/roles/{role}', {
        danger: true,
        fields: [pick('$role', 'Rôle à retirer', 'ADMIN SUPPORT', { required: true }), reason(5, 500)],
      }),
      post('Réinitialiser la double authentification', '/staff/{id}/mfa/reset', { danger: true, when: [{ key: 'mfaEnabled', in: [true] }], fields: [reason(5, 500)] }),
    ],
  },
  create: [
    post('Ajouter un membre', '/staff', {
      primary: true,
      fields: [
        text('userId', 'Identifiant du compte', { required: true, help: 'La personne crée d’abord un compte. L’identifiant se trouve à la fin de l’adresse de sa fiche.' }),
        pick('role', 'Rôle', 'SUPPORT ADMIN', { required: true }),
        reason(5, 500),
      ],
    }),
  ],
};
