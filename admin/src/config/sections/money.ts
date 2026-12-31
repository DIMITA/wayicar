import { area, choice, choices, col, file, flag, integer, money, PERIOD, pick, post, reason, remove, search, status, text } from '../kit';
import { type Section } from '../types';

const RECEIPTS = 'PAYMENT_RECEIPT REFUND_RECEIPT PAYOUT_STATEMENT TOP_UP_RECEIPT WITHDRAWAL_RECEIPT CLIENT_INVOICE CLIENT_CREDIT_NOTE COMMISSION_INVOICE COMMISSION_CREDIT_NOTE';

export const operations: Section = {
  slug: 'operations',
  title: 'Paiements',
  group: 'Argent',
  intro: 'Encaissements, remboursements et versements.',
  list: {
    route: '/payments/transactions',
    detailId: 'bookingId',
    empty: 'Aucune opération ne correspond.',
    filters: [
      choice('type', 'Type', 'CHARGE REFUND DEPOSIT_SETTLEMENT PAYOUT'),
      choice('status', 'Statut', 'INITIATED PENDING SUCCEEDED FAILED TIMEOUT CANCELLED REFUNDED PARTIALLY_REFUNDED'),
      ...PERIOD,
    ],
    columns: [
      col('bookingReference', 'Réservation'),
      col('type', 'Type', 'code'),
      col('amount', 'Montant', 'money'),
      col('status', 'Statut', 'status'),
      col('operator', 'Opérateur'),
      col('phoneMasked', 'Numéro'),
      col('failureReason', 'Motif d’échec', 'long'),
      col('occurredAt', 'Date', 'datetime'),
    ],
    actions: [
      post('Vérifier auprès de KKiaPay', '/payments/charges/{transactionId}/verify', { params: { transactionId: 'id' }, when: [...status('type', 'CHARGE'), ...status('status', 'INITIATED PENDING TIMEOUT')] }),
      post('Annuler le paiement', '/payments/charges/{transactionId}/cancel', { params: { transactionId: 'id' }, danger: true, when: [...status('type', 'CHARGE'), ...status('status', 'INITIATED PENDING')] }),
      post('Relancer le remboursement', '/payments/refunds/{refundId}/retry', { params: { refundId: 'id' }, when: [...status('type', 'REFUND DEPOSIT_SETTLEMENT'), ...status('status', 'FAILED')] }),
    ],
  },
  create: [post('Reprendre les opérations en attente', '/payments/maintenance/sweep', { help: 'Vérifie tout de suite les paiements en attente. Cette vérification tourne aussi toute seule.' })],
  detail: {
    route: '/payments/bookings/{bookingId}',
    title: 'reference',
    blocks: [
      {
        kind: 'fields',
        title: 'Répartition',
        items: [
          col('bookingId', 'Réservation', 'booking'),
          col('collected.total', 'Encaissé', 'money'),
          col('collected.rental', 'dont location', 'money'),
          col('collected.deposit', 'dont caution', 'money'),
          col('refunded.total', 'Remboursé', 'money'),
          col('deposit.held', 'Caution détenue', 'money'),
          col('deposit.released', 'Caution rendue', 'money'),
          col('deposit.retained', 'Caution retenue', 'money'),
          col('platform.commission', 'Commission Wayicar', 'money'),
          col('platform.providerFee', 'Frais d’encaissement', 'money'),
          col('owner.earned', 'Gagné par le propriétaire', 'money'),
          col('owner.paidOut', 'Déjà versé', 'money'),
          col('owner.balance', 'Reste à verser', 'money'),
        ],
      },
      {
        kind: 'table',
        title: 'Paiements',
        of: 'charges',
        empty: 'Aucun paiement.',
        columns: [col('createdAt', 'Date', 'datetime'), col('purpose', 'Pour', 'code'), col('amount', 'Montant', 'money'), col('refundedAmount', 'Remboursé', 'money'), col('operator', 'Opérateur'), col('phoneMasked', 'Numéro'), col('status', 'Statut', 'status'), col('failureReason', 'Motif d’échec', 'long')],
        actions: [post('Vérifier auprès de KKiaPay', '/payments/charges/{transactionId}/verify', { params: { transactionId: 'id' }, when: status('status', 'INITIATED PENDING TIMEOUT') })],
      },
      {
        kind: 'table',
        title: 'Remboursements et cautions',
        of: 'refunds',
        empty: 'Aucun remboursement.',
        columns: [col('createdAt', 'Date', 'datetime'), col('kind', 'Type', 'code'), col('amount', 'Montant', 'money'), col('retainedAmount', 'Retenu', 'money'), col('reason', 'Motif', 'code'), col('status', 'Statut', 'status')],
        actions: [post('Relancer', '/payments/refunds/{refundId}/retry', { params: { refundId: 'id' }, when: status('status', 'FAILED') })],
      },
    ],
    actions: [
      post('Rembourser', '/payments/bookings/{bookingId}/refunds', {
        primary: true,
        fields: [money('rentalAmount', 'Montant de location à rendre', { required: true, min: 0 }), money('serviceFeeAmount', 'Frais de service à rendre', { min: 0 }), pick('reason', 'Motif', 'DURING_RENTAL DISPUTE_DECISION SERVICE_ISSUE GOODWILL OTHER', { required: true }), area('comment', 'Commentaire', { max: 500 })],
        help: 'Un remboursement exceptionnel attend l’accord d’une autre personne.',
      }),
      post('Retenir le versement', '/payments/bookings/{bookingId}/payout-hold', { danger: true, fields: [reason(5, 300)] }),
      remove('Libérer le versement', '/payments/bookings/{bookingId}/payout-hold'),
    ],
  },
};

export const refundRequests: Section = {
  slug: 'remboursements',
  title: 'Remboursements à valider',
  group: 'Argent',
  intro: 'La personne qui a demandé ne peut pas valider.',
  list: {
    route: '/payments/refund-requests',
    query: { status: 'PENDING' },
    empty: 'Aucune demande dans ce statut.',
    filters: [choice('status', 'Statut', 'PENDING APPROVED REJECTED')],
    columns: [col('bookingId', 'Réservation', 'booking'), col('rentalAmount', 'Location', 'money'), col('serviceFeeAmount', 'Frais', 'money'), col('reason', 'Motif', 'code'), col('comment', 'Commentaire', 'long'), col('requestedBy', 'Demandé par', 'user'), col('createdAt', 'Date', 'datetime'), col('status', 'Statut', 'status')],
    actions: [
      post('Valider', '/payments/refund-requests/{requestId}/approve', { params: { requestId: 'id' }, primary: true, when: status('status', 'PENDING'), fields: [area('comment', 'Commentaire', { max: 500 })] }),
      post('Refuser', '/payments/refund-requests/{requestId}/reject', { params: { requestId: 'id' }, danger: true, when: status('status', 'PENDING'), fields: [area('comment', 'Commentaire', { max: 500 })] }),
    ],
  },
};

export const payouts: Section = {
  slug: 'versements',
  title: 'Versements',
  group: 'Argent',
  intro: 'Argent envoyé aux propriétaires.',
  list: {
    route: '/payments/payouts',
    empty: 'Aucun versement ne correspond.',
    filters: [choice('status', 'Statut', 'HELD READY IN_PROGRESS PAID FAILED')],
    columns: [col('ownerId', 'Propriétaire', 'user'), col('amount', 'Montant', 'money'), col('operator', 'Opérateur'), col('recipientPhoneMasked', 'Numéro'), col('blockers', 'Bloqué par', 'codes'), col('failureReason', 'Motif d’échec', 'long'), col('createdAt', 'Créé le', 'datetime'), col('completedAt', 'Versé le', 'datetime'), col('status', 'Statut', 'status')],
    actions: [post('Verser maintenant', '/payments/payouts/run', { primary: true, bodyFrom: { ownerId: 'ownerId' }, when: status('status', 'HELD READY FAILED'), help: 'Envoie au propriétaire tout ce qui lui est dû et disponible.' })],
  },
};

export const transfers: Section = {
  slug: 'virements-manuels',
  title: 'Virements manuels',
  group: 'Argent',
  intro: 'Envois à faire soi-même quand KKiaPay ne peut pas les faire.',
  list: {
    route: '/payments/manual-transfers',
    detailId: 'id',
    query: { status: 'TODO' },
    empty: 'Aucun virement dans ce statut.',
    filters: [choice('status', 'Statut', 'TODO DECLARED CONFIRMED FAILED')],
    columns: [col('operation', 'Pour', 'code'), col('amount', 'Montant', 'money'), col('operator', 'Opérateur'), col('externalReference', 'Référence'), col('declaredBy', 'Fait par', 'user'), col('createdAt', 'Demandé le', 'datetime'), col('status', 'Statut', 'status')],
  },
  detail: {
    route: '/payments/manual-transfers/{id}',
    title: 'operation',
    titleFormat: 'code',
    status: 'status',
    blocks: [{ kind: 'fields', title: 'Virement', items: [col('amount', 'Montant', 'money'), col('operator', 'Opérateur'), col('phone', 'Numéro ou IBAN à créditer'), col('holderName', 'Titulaire'), col('chargeReference', 'Paiement d’origine'), col('externalReference', 'Référence du virement'), col('declaredBy', 'Fait par', 'user'), col('declaredAt', 'Fait le', 'datetime'), col('confirmedBy', 'Vérifié par', 'user'), col('failureReason', 'Motif d’échec', 'long')] }],
    actions: [
      post('J’ai fait le virement', '/payments/manual-transfers/{id}/declare', { primary: true, when: status('status', 'TODO'), fields: [text('reference', 'Référence donnée par l’opérateur', { required: true, min: 3, max: 100 })], help: 'Une autre personne vérifie ensuite que l’argent est bien parti.' }),
      post('Confirmer', '/payments/manual-transfers/{id}/confirm', { primary: true, when: status('status', 'DECLARED') }),
      post('Remettre à faire', '/payments/manual-transfers/{id}/reopen', { when: status('status', 'DECLARED') }),
      post('Déclarer impossible', '/payments/manual-transfers/{id}/fail', { danger: true, when: status('status', 'TODO DECLARED'), fields: [reason(3, 100)] }),
    ],
  },
};

export const wallets: Section = {
  slug: 'wallets',
  title: 'Wallets',
  group: 'Argent',
  intro: 'Corrections et avoirs. Le wallet d’une personne s’ouvre depuis sa fiche.',
  list: {
    route: '/wallets/adjustments',
    detailId: 'userId',
    empty: 'Aucune correction.',
    filters: [choice('status', 'Statut', 'PENDING APPROVED REJECTED')],
    columns: [col('kind', 'Type', 'code'), col('userId', 'Compte', 'user'), col('amount', 'Montant', 'money'), col('reason', 'Motif', 'long'), col('requestedBy', 'Demandé par', 'user'), col('createdAt', 'Date', 'datetime'), col('status', 'Statut', 'status')],
    actions: [
      post('Valider', '/wallets/adjustments/{id}/approve', { primary: true, when: status('status', 'PENDING') }),
      post('Refuser', '/wallets/adjustments/{id}/reject', { danger: true, when: status('status', 'PENDING') }),
    ],
  },
  stats: {
    route: '/wallets/summary',
    items: [col('activeWallets', 'Wallets actifs', 'number'), col('totalBalance', 'Soldes', 'money'), col('topUps.amount', 'Rechargements', 'money'), col('withdrawals.amount', 'Retraits', 'money'), col('credits.granted', 'Avoirs accordés', 'money')],
  },
  detail: {
    route: '/wallets/{userId}',
    title: '$id',
    status: 'status',
    blocks: [
      { kind: 'fields', title: 'Wallet', items: [col('userId', 'Compte', 'user'), col('balance', 'Solde', 'money'), col('statusReason', 'Motif du statut', 'long'), col('refundToWallet', 'Remboursements vers le wallet', 'boolean'), col('payoutToWallet', 'Versements vers le wallet', 'boolean'), col('createdAt', 'Ouvert le', 'date')] },
      { kind: 'table', title: 'Avoirs', of: 'credits', empty: 'Aucun avoir.', columns: [col('grantedAt', 'Accordé le', 'date'), col('amount', 'Montant', 'money'), col('reason', 'Motif', 'long'), col('expiresAt', 'Expire le', 'date')] },
      { kind: 'table', title: 'Opérations', of: 'operations.items', empty: 'Aucune opération.', columns: [col('createdAt', 'Date', 'datetime'), col('type', 'Type', 'code'), col('amount', 'Montant', 'money'), col('balanceAfter', 'Solde après', 'money'), col('bookingReference', 'Réservation')] },
    ],
    actions: [
      post('Offrir un avoir', '/wallets/{userId}/credits', { primary: true, fields: [money('amount', 'Montant', { required: true, min: 1, max: 1_000_000 }), integer('validityDays', 'Durée (jours)', { min: 1, max: 1825 }), reason(5, 300)], help: 'Un second administrateur doit valider.' }),
      post('Corriger le solde', '/wallets/{userId}/adjustments', { fields: [money('amount', 'Montant', { required: true, help: 'Négatif pour retirer.' }), reason(5, 300)], help: 'Un second administrateur doit valider.' }),
      post('Changer le statut', '/wallets/{userId}/status', { danger: true, fields: [pick('status', 'Statut', 'ACTIVE SUSPENDED UNDER_REVIEW CLOSED', { required: true, from: 'status' }), reason(5, 300)] }),
    ],
  },
};

export const receipts: Section = {
  slug: 'pieces',
  title: 'Reçus et factures',
  group: 'Argent',
  intro: 'Pièces émises par la plateforme.',
  list: {
    route: '/receipts',
    empty: 'Aucune pièce ne correspond.',
    filters: [search('search', 'Numéro', 'FC-2026-… ou WC-…'), choice('type', 'Type', RECEIPTS)],
    columns: [col('number', 'Numéro'), col('type', 'Type', 'code'), col('details.recipient.name', 'Destinataire'), col('details.bookingReference', 'Réservation'), col('amount', 'Montant', 'money'), col('issuedAt', 'Émise le', 'datetime'), col('status', 'Statut', 'status')],
    actions: [
      post('Renvoyer', '/receipts/{id}/send', { done: 'Pièce envoyée.' }),
      post('Annuler par un avoir', '/receipts/{id}/cancel', { danger: true, when: status('type', 'CLIENT_INVOICE COMMISSION_INVOICE'), fields: [reason(5, 300), flag('reissue', 'Émettre une nouvelle facture')] }),
    ],
  },
  stats: { route: '/receipts/summary', items: [col('issued', 'Pièces émises', 'details'), col('activity', 'Envois et téléchargements', 'details')] },
};

export const complianceAlerts: Section = {
  slug: 'conformite',
  title: 'Conformité',
  group: 'Confiance',
  intro: 'Opérations à risque et comptes à surveiller.',
  list: {
    route: '/compliance/alerts',
    detailId: 'id',
    empty: 'Aucune alerte.',
    filters: [choice('status', 'Statut', 'UNDER_WATCH IN_REVIEW ACTION_REQUIRED ACCOUNT_SUSPENDED CLOSED')],
    columns: [col('operation', 'Opération', 'code'), col('userId', 'Compte', 'user'), col('level', 'Risque', 'status'), col('score', 'Score', 'number'), col('signals', 'Signaux', 'codes'), col('blockedAmount', 'Montant bloqué', 'money'), col('createdAt', 'Ouverte le', 'datetime'), col('status', 'Statut', 'status')],
  },
  stats: { route: '/compliance/summary', items: [col('open', 'Alertes ouvertes', 'number'), col('suspendedAccounts', 'Comptes suspendus', 'number'), col('blockedAmount', 'Montant bloqué', 'money'), col('falsePositiveRate', 'Fausses alertes', 'percent')] },
  create: [file('Exporter un rapport', '/compliance/report', { fields: [{ name: 'from', label: 'Du', type: 'day', required: true }, { name: 'to', label: 'Au', type: 'day', required: true }] })],
  detail: {
    route: '/compliance/alerts/{id}',
    title: 'operation',
    titleFormat: 'code',
    status: 'status',
    blocks: [
      { kind: 'fields', title: 'Alerte', items: [col('userId', 'Compte', 'user'), col('level', 'Risque', 'status'), col('score', 'Score', 'number'), col('signals', 'Signaux', 'codes'), col('operation', 'Opération', 'code'), col('blockedAmount', 'Montant bloqué', 'money'), col('assignedTo', 'Suivie par', 'user'), col('decision', 'Décision', 'code'), col('closedAt', 'Close le', 'datetime')] },
      { kind: 'table', title: 'Historique', of: 'history', columns: [col('occurredAt', 'Date', 'datetime'), col('action', 'Événement', 'code'), col('note', 'Note', 'long'), col('details', 'Détail', 'details'), col('actorId', 'Par', 'user')] },
    ],
    actions: [
      post('Prendre en charge', '/compliance/alerts/{id}/assign', { primary: true, when: [{ key: 'status', notIn: ['CLOSED'] }] }),
      post('Décider', '/compliance/alerts/{id}/status', {
        when: [{ key: 'status', notIn: ['CLOSED'] }],
        fields: [pick('status', 'Nouveau statut', 'UNDER_WATCH IN_REVIEW ACTION_REQUIRED ACCOUNT_SUSPENDED CLOSED', { required: true }), pick('decision', 'Conclusion', 'CLEARED CONFIRMED_FRAUD REPORTED', { help: 'Obligatoire pour clore.' }), reason(5, 300, 'note', 'Note')],
      }),
    ],
  },
};

export const reviews: Section = {
  slug: 'avis',
  title: 'Avis',
  group: 'Confiance',
  intro: 'Tous les avis déposés.',
  list: {
    route: '/reviews',
    detailId: 'id',
    empty: 'Aucun avis ne correspond.',
    filters: [choice('status', 'Statut', 'DRAFT PENDING PUBLISHED FLAGGED HIDDEN DELETED')],
    columns: [col('rating', 'Note', 'rating'), col('comment', 'Avis', 'long'), col('authorRole', 'Écrit par', 'code'), col('authorId', 'Auteur', 'user'), col('subjectId', 'À propos de', 'user'), col('publishedAt', 'Publié le', 'date'), col('status', 'Statut', 'status')],
  },
  stats: { route: '/reviews/stats', items: [col('submitted', 'Avis sur 30 jours', 'number'), col('averageRating', 'Note moyenne', 'number'), col('depositRate', 'Locations notées', 'percent'), col('reports', 'Signalements', 'number')] },
  create: [file('Exporter (CSV)', '/reviews/export', { fields: [{ name: 'from', label: 'Du', type: 'day' }, { name: 'to', label: 'Au', type: 'day' }] })],
  detail: {
    route: '/reviews/{id}',
    title: 'review.authorRole',
    titleFormat: 'code',
    status: 'review.status',
    blocks: [
      { kind: 'fields', title: 'Avis', of: 'review', items: [col('rating', 'Note', 'rating'), col('criteria', 'Critères', 'details'), col('comment', 'Avis', 'long'), col('response', 'Réponse', 'long'), col('authorId', 'Auteur', 'user'), col('subjectId', 'À propos de', 'user'), col('bookingId', 'Réservation', 'booking'), col('vehicleId', 'Véhicule', 'vehicle'), col('anomalies', 'Points d’attention', 'codes'), col('editCount', 'Modifications', 'number')] },
      { kind: 'table', title: 'Signalements', of: 'cases', empty: 'Aucun signalement.', columns: [col('reference', 'Dossier'), col('target', 'Contenu', 'code', { REVIEW: 'Avis' }), col('status', 'Statut', 'status'), col('decision', 'Décision', 'code')], actions: [file('Ouvrir', '#/signalements-avis/{id}')] },
      { kind: 'table', title: 'Historique', of: 'history', columns: [col('occurredAt', 'Date', 'datetime'), col('type', 'Événement', 'code'), col('actorRole', 'Par', 'code'), col('details', 'Détail', 'details')] },
    ],
  },
};

export const reviewCases: Section = {
  slug: 'signalements-avis',
  title: 'Avis signalés',
  group: 'Confiance',
  intro: 'Décider de garder, masquer ou supprimer un avis.',
  list: {
    route: '/review-cases',
    detailId: 'id',
    empty: 'Aucun dossier.',
    filters: [choice('status', 'Statut', 'OPEN IN_REVIEW INFO_REQUIRED RESOLVED CONTESTED CLOSED')],
    columns: [col('reference', 'Dossier'), col('target', 'Contenu', 'code', { REVIEW: 'Avis' }), col('source', 'Origine', 'code'), col('reports', 'Signalements', 'number'), col('status', 'Statut', 'status'), col('decision', 'Décision', 'code'), col('createdAt', 'Ouvert le', 'datetime')],
  },
  detail: {
    route: '/review-cases/{id}',
    title: 'case.reference',
    status: 'case.status',
    blocks: [
      { kind: 'fields', title: 'Contenu signalé', of: 'review', items: [col('rating', 'Note', 'rating'), col('comment', 'Avis', 'long'), col('response', 'Réponse', 'long'), col('status', 'Statut', 'status'), col('authorId', 'Auteur', 'user'), col('subjectId', 'À propos de', 'user'), col('bookingId', 'Réservation', 'booking')] },
      { kind: 'table', title: 'Signalements', of: 'reports', empty: 'Dossier ouvert par le système.', columns: [col('createdAt', 'Date', 'datetime'), col('reason', 'Motif', 'code'), col('details', 'Explication', 'long'), col('reporterId', 'Par', 'user')] },
      { kind: 'fields', title: 'Décision', of: 'case', items: [col('decision', 'Décision', 'code'), col('decisionReason', 'Explication', 'long'), col('decidedAt', 'Le', 'datetime'), col('appealDeadline', 'Recours possible jusqu’au', 'datetime'), col('sanction', 'Sanction', 'details'), col('infoRequest', 'Complément demandé', 'details')] },
      { kind: 'table', title: 'Historique', of: 'history', columns: [col('occurredAt', 'Date', 'datetime'), col('type', 'Événement', 'code'), col('actorRole', 'Par', 'code'), col('details', 'Détail', 'details')] },
    ],
    actions: [
      post('Prendre en charge', '/review-cases/{id}/assign', { params: { id: 'case.id' }, when: status('case.status', 'OPEN') }),
      post('Décider', '/review-cases/{id}/decide', { params: { id: 'case.id' }, primary: true, when: status('case.status', 'OPEN IN_REVIEW INFO_REQUIRED CONTESTED'), fields: [pick('decision', 'Décision', 'KEEP HIDE DELETE RESTORE', { required: true }), reason(5, 1000), flag('sanction', 'Sanctionner l’auteur')] }),
      post('Demander un complément', '/review-cases/{id}/request-info', { params: { id: 'case.id' }, when: status('case.status', 'OPEN IN_REVIEW'), fields: [pick('to', 'À qui', 'AUTHOR REPORTERS BOTH', { required: true, options: [{ value: 'AUTHOR' }, { value: 'REPORTERS' }, { value: 'BOTH', label: 'Les deux' }] }), reason(5, 1000, 'message', 'Message')] }),
    ],
  },
};

export const messageReports: Section = {
  slug: 'messages-signales',
  title: 'Messages signalés',
  group: 'Confiance',
  intro: 'Messages de la messagerie signalés par une personne.',
  list: {
    route: '/message-reports',
    query: { status: 'PENDING' },
    empty: 'Aucun signalement dans ce statut.',
    filters: [choice('status', 'Statut', 'PENDING UPHELD DISMISSED')],
    columns: [col('message.body', 'Message', 'long'), col('message.hasAttachment', 'Pièce jointe', 'boolean'), col('message.authorId', 'Auteur', 'user'), col('reason', 'Motif', 'long'), col('reporterId', 'Signalé par', 'user'), col('message.bookingId', 'Réservation', 'booking'), col('createdAt', 'Date', 'datetime'), col('status', 'Statut', 'status')],
    actions: [
      post('Masquer le message', '/message-reports/{id}/decision', { primary: true, when: status('status', 'PENDING'), body: { uphold: true }, fields: [reason(5, 500)] }),
      post('Classer sans suite', '/message-reports/{id}/decision', { when: status('status', 'PENDING'), body: { uphold: false }, fields: [reason(5, 500)] }),
    ],
  },
};

export const holds: Section = {
  slug: 'preuves-gelees',
  title: 'Preuves gelées',
  group: 'Confiance',
  intro: 'Un dossier gelé ne peut plus être effacé, même à la fin de sa durée de conservation.',
  list: {
    route: '/evidence-holds',
    empty: 'Aucun gel.',
    filters: [{ name: 'active', label: 'État', type: 'select', options: [{ value: 'true', label: 'En cours' }, { value: 'false', label: 'Levés' }] }],
    columns: [col('objectType', 'Type', 'code'), col('objectId', 'Identifiant'), col('reason', 'Motif', 'long'), col('placedBy', 'Par', 'user'), col('createdAt', 'Depuis le', 'datetime'), col('liftedAt', 'Levé le', 'datetime'), col('liftReason', 'Motif de levée', 'long')],
    actions: [post('Lever', '/evidence-holds/{id}/lift', { danger: true, when: [{ key: 'liftedAt', in: [null] }], fields: [reason(5, 500)], help: 'Un second administrateur doit valider.' })],
  },
  create: [post('Geler un dossier', '/evidence-holds', { primary: true, fields: [pick('objectType', 'Type', 'USER VEHICLE BOOKING DISPUTE', { required: true }), text('objectId', 'Identifiant', { required: true, help: 'Il se trouve à la fin de l’adresse de la fiche.' }), reason(5, 500)] })],
};
