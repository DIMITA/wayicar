import { area, choice, col, file, flag, integer, patch, PERIOD, pick, post, put, reason, remove, search, several, status, text } from '../kit';
import { type Section } from '../types';

const CATEGORIES = 'BOOKINGS PAYMENTS KYC CONTRACTS INSPECTIONS DISPUTES MESSAGES VEHICLES REVIEWS SECURITY MARKETING SERVICE';
const DELIVERY = 'PENDING SENT DELIVERED READ FAILED EXPIRED';
const CHANNELS = 'PUSH EMAIL SMS';
const SEVERITIES = 'INFO WARNING CRITICAL';

export const notifications: Section = {
  slug: 'notifications',
  title: 'Notifications',
  group: 'Communication',
  intro: 'Messages envoyés aux utilisateurs.',
  list: {
    route: '/notifications',
    detailId: 'id',
    empty: 'Aucune notification ne correspond.',
    filters: [choice('channel', 'Canal', CHANNELS), choice('status', 'Envoi', DELIVERY), choice('category', 'Sujet', CATEGORIES), search('template', 'Modèle', 'WELCOME'), ...PERIOD],
    columns: [col('title', 'Titre'), col('category', 'Sujet', 'code'), col('template', 'Modèle'), col('userId', 'Destinataire', 'user'), col('read', 'Lue', 'boolean'), col('createdAt', 'Date', 'datetime')],
  },
  create: [
    file('Exporter (CSV)', '/notifications/export', { fields: [{ name: 'from', label: 'Du', type: 'day' }, { name: 'to', label: 'Au', type: 'day' }, pick('channel', 'Canal', CHANNELS), pick('status', 'Envoi', DELIVERY)] }),
    post('Purger les anciennes', '/notifications/purge', { danger: true, help: 'Efface les notifications arrivées à la fin de leur durée de conservation.' }),
  ],
  detail: {
    route: '/notifications/{id}',
    title: 'title',
    blocks: [
      { kind: 'fields', title: 'Message', items: [col('body', 'Texte', 'long'), col('userId', 'Destinataire', 'user'), col('category', 'Sujet', 'code'), col('priority', 'Priorité', 'code'), col('template', 'Modèle'), col('templateVersion', 'Version', 'number'), col('readAt', 'Lue le', 'datetime'), col('expiresAt', 'Conservée jusqu’au', 'date')] },
      { kind: 'table', title: 'Envois', of: 'deliveries', empty: 'Seulement dans l’application.', columns: [col('channel', 'Canal', 'code'), col('destination', 'Vers'), col('status', 'Statut', 'status'), col('attempts', 'Essais', 'number'), col('errorMessage', 'Erreur', 'long'), col('createdAt', 'Date', 'datetime')] },
    ],
    actions: [
      post('Renvoyer', '/notifications/{id}/resend', { primary: true, fields: [several('channels', 'Canaux', CHANNELS, { help: 'Vide : les canaux d’origine.' })] }),
      remove('Supprimer', '/notifications/{id}', { danger: true }),
    ],
  },
};

export const templates: Section = {
  slug: 'modeles-de-message',
  title: 'Modèles de message',
  group: 'Communication',
  intro: 'Textes des notifications automatiques.',
  list: {
    route: '/notification-templates',
    detailId: 'template',
    empty: 'Aucun modèle.',
    columns: [col('subject', 'Titre'), col('template', 'Code'), col('category', 'Sujet', 'code'), col('version', 'Version', 'number'), col('customized', 'Modifié par l’équipe', 'boolean')],
  },
  detail: {
    route: '/notification-templates/{code}/versions',
    title: '$id',
    blocks: [
      {
        kind: 'table',
        title: 'Versions',
        columns: [col('version', 'Version', 'number'), col('subject', 'Titre'), col('body', 'Texte', 'long'), col('active', 'Utilisée', 'boolean'), col('authorId', 'Par', 'user'), col('createdAt', 'Date', 'datetime')],
        actions: [post('Utiliser cette version', '/notification-templates/{code}/versions/{version}/activate', { params: { code: '$parent.$id' }, when: [{ key: 'active', in: [false] }] })],
      },
    ],
    actions: [post('Écrire une nouvelle version', '/notification-templates/{code}/versions', { primary: true, params: { code: '$id' }, fields: [text('subject', 'Titre', { required: true, min: 1, max: 200, from: 'items.0.subject' }), area('body', 'Texte', { required: true, min: 1, max: 2000, from: 'items.0.body', help: 'Gardez les mots entre accolades, comme {firstName} : ils sont remplacés à l’envoi.' })] })],
  },
};

const campaignFields = (editing: boolean) => [
  text('title', 'Titre', { required: !editing, max: 120, from: 'title' }),
  area('body', 'Texte', { required: !editing, max: 5000, from: 'body' }),
  several('channels', 'Canaux', CHANNELS, { required: !editing, from: 'channels' }),
  several('segment.roles', 'Rôles', 'DRIVER OWNER', { from: 'segment.roles', help: 'Vide : tout le monde.' }),
  { name: 'segment.cities', label: 'Villes', type: 'words' as const, from: 'segment.cities', help: 'Une ville par ligne. Vide : toutes.' },
  several('segment.kycStatuses', 'Vérification', 'NOT_STARTED VERIFIED REJECTED EXPIRED', { from: 'segment.kycStatuses' }),
  { name: 'scheduledAt', label: 'Envoyer le', type: 'moment' as const, from: 'scheduledAt', help: 'Vide : dès la validation.' },
];

export const campaigns: Section = {
  slug: 'campagnes',
  title: 'Campagnes',
  group: 'Communication',
  intro: 'Messages envoyés à un groupe de personnes.',
  list: {
    route: '/campaigns',
    detailId: 'id',
    empty: 'Aucune campagne.',
    columns: [col('title', 'Titre'), col('type', 'Type', 'code'), col('channels', 'Canaux', 'codes'), col('scheduledAt', 'Prévue le', 'datetime'), col('report.targeted', 'Destinataires', 'number'), col('status', 'Statut', 'status')],
  },
  create: [post('Créer une campagne', '/campaigns', { primary: true, fields: [pick('type', 'Type', 'ADMINISTRATIVE SECURITY MARKETING', { required: true }), ...campaignFields(false)], done: 'Campagne créée en brouillon.' })],
  detail: {
    route: '/campaigns/{id}',
    title: 'title',
    status: 'status',
    blocks: [
      { kind: 'fields', title: 'Campagne', items: [col('type', 'Type', 'code'), col('body', 'Texte', 'long'), col('channels', 'Canaux', 'codes'), col('segment', 'Destinataires', 'details'), col('scheduledAt', 'Prévue le', 'datetime'), col('authorId', 'Écrite par', 'user'), col('approvedBy', 'Validée par', 'user'), col('statusReason', 'Motif du statut', 'long')] },
      { kind: 'fields', title: 'Résultat', of: 'report', items: [col('targeted', 'Visées', 'number'), col('notified', 'Notifiées', 'number'), col('sent', 'Envois', 'number'), col('read', 'Lues', 'number'), col('failed', 'Échecs', 'number'), col('pending', 'En attente', 'number')] },
      { kind: 'fields', title: 'Aperçu', route: '/campaigns/{id}/preview', items: [col('recipients', 'Personnes concernées', 'number'), col('push.title', 'Titre de la notification'), col('push.body', 'Texte de la notification', 'long'), col('sms', 'SMS', 'long'), col('email.subject', 'Objet de l’e-mail')] },
    ],
    actions: [
      post('Envoyer', '/campaigns/{id}/submit', { primary: true, when: status('status', 'DRAFT'), fields: [flag('confirmDuplicate', 'Envoyer même si une campagne semblable vient de partir')], help: 'Au-delà du nombre de personnes réglé, un autre administrateur doit valider.' }),
      post('M’envoyer un test', '/campaigns/{id}/test', { when: status('status', 'DRAFT'), done: 'Test envoyé.' }),
      patch('Modifier', '/campaigns/{id}', { when: status('status', 'DRAFT'), fields: campaignFields(true) }),
      post('Valider', '/campaigns/{id}/approve', { primary: true, when: status('status', 'PENDING_APPROVAL') }),
      post('Suspendre', '/campaigns/{id}/suspend', { when: status('status', 'SCHEDULED RUNNING'), fields: [reason(0, 500, 'reason', 'Motif', { required: false })] }),
      post('Reprendre', '/campaigns/{id}/resume', { primary: true, when: status('status', 'SUSPENDED') }),
      post('Annuler', '/campaigns/{id}/cancel', { danger: true, when: [{ key: 'status', notIn: ['COMPLETED', 'CANCELLED'] }], fields: [reason(0, 500, 'reason', 'Motif', { required: false })] }),
    ],
  },
};

export const approvals: Section = {
  slug: 'validations',
  title: 'Validations',
  group: 'Système',
  intro: 'Actions sensibles : une autre personne que l’auteur doit accepter.',
  list: {
    route: '/approvals',
    query: { status: 'PENDING' },
    empty: 'Aucune validation dans ce statut.',
    filters: [choice('status', 'Statut', 'PENDING APPROVED REJECTED CANCELLED')],
    columns: [col('type', 'Action', 'code'), col('payload', 'Détail', 'details'), col('reason', 'Motif', 'long'), col('requestedBy', 'Demandée par', 'user'), col('createdAt', 'Date', 'datetime'), col('status', 'Statut', 'status')],
    actions: [
      post('Accepter', '/approvals/{id}/approve', { primary: true, when: status('status', 'PENDING') }),
      post('Refuser', '/approvals/{id}/reject', { danger: true, when: status('status', 'PENDING') }),
    ],
  },
};

export const alerts: Section = {
  slug: 'alertes',
  title: 'Alertes',
  group: 'Pilotage',
  intro: 'Indicateurs hors seuil et incidents ouverts par l’équipe.',
  list: {
    route: '/alerts',
    empty: 'Aucune alerte.',
    filters: [choice('status', 'Statut', 'OPEN IN_PROGRESS RESOLVED CLOSED'), choice('severity', 'Gravité', SEVERITIES)],
    columns: [col('title', 'Alerte'), col('severity', 'Gravité', 'status'), col('value', 'Valeur', 'number'), col('threshold', 'Seuil', 'number'), col('assignedTo', 'Suivie par', 'user'), col('createdAt', 'Ouverte le', 'datetime'), col('status', 'Statut', 'status'), col('conclusion', 'Conclusion', 'long')],
    actions: [
      post('Prendre en charge', '/alerts/{id}/assign', { primary: true, when: status('status', 'OPEN') }),
      post('Clore', '/alerts/{id}/close', { when: status('status', 'OPEN IN_PROGRESS RESOLVED'), fields: [reason(5, 1000, 'conclusion', 'Conclusion')] }),
    ],
  },
  create: [post('Ouvrir une alerte', '/alerts', { primary: true, fields: [text('title', 'Titre', { required: true, min: 5, max: 200 }), pick('severity', 'Gravité', SEVERITIES, { required: true })] })],
};

export const alertRules: Section = {
  slug: 'seuils',
  title: 'Seuils d’alerte',
  group: 'Pilotage',
  intro: 'Valeur à partir de laquelle une alerte s’ouvre.',
  list: {
    route: '/alerts/rules',
    empty: 'Aucun seuil.',
    columns: [col('label', 'Indicateur'), col('threshold', 'Seuil', 'number'), col('unit', 'Unité'), col('severity', 'Gravité', 'status'), col('enabled', 'Actif', 'boolean'), col('defaultThreshold', 'Seuil de départ', 'number')],
    actions: [put('Modifier', '/alerts/rules/{metric}', { fields: [integer('threshold', 'Seuil', { required: true, min: 0, from: 'threshold' }), pick('severity', 'Gravité', SEVERITIES, { required: true, from: 'severity' }), flag('enabled', 'Surveiller cet indicateur', { required: true, from: 'enabled' })] })],
  },
};

export const audit: Section = {
  slug: 'journal',
  title: 'Journal d’audit',
  group: 'Système',
  intro: 'Tout ce que fait l’équipe. Ce journal ne se modifie pas.',
  list: {
    route: '/audit',
    empty: 'Aucune action ne correspond.',
    filters: [
      search('action', 'Action', 'POST /admin/users'),
      search('module', 'Module', 'users'),
      search('objectId', 'Identifiant du dossier'),
      { name: 'refused', label: 'Résultat', type: 'select', options: [{ value: 'true', label: 'Refusées' }, { value: 'false', label: 'Acceptées' }] },
      ...PERIOD,
    ],
    columns: [col('occurredAt', 'Date', 'datetime'), col('actorId', 'Par', 'user'), col('action', 'Action'), col('objectId', 'Dossier'), col('reason', 'Motif', 'long'), col('statusCode', 'Réponse'), col('ip', 'Adresse IP'), col('input', 'Données', 'details')],
  },
  stats: { route: '/audit/integrity', items: [col('intact', 'Journal intact', 'boolean'), col('checked', 'Lignes contrôlées', 'number')] },
  create: [file('Exporter (CSV)', '/audit/export', { fields: [{ name: 'from', label: 'Du', type: 'day' }, { name: 'to', label: 'Au', type: 'day' }, reason(5, 500, 'reason', 'Motif de l’export')] })],
};

export const purges: Section = {
  slug: 'purges',
  title: 'Effacement des données',
  group: 'Système',
  intro: 'Chaque nuit, les données trop anciennes sont effacées. Les durées se règlent dans « Réglages ».',
  list: {
    route: '/retention/runs',
    empty: 'Aucun effacement pour le moment.',
    columns: [col('ranAt', 'Date', 'datetime'), col('messages', 'Conversations effacées', 'number'), col('inspections', 'États des lieux sans photos', 'number'), col('reviews', 'Avis sans texte', 'number'), col('identities', 'Pièces d’identité effacées', 'number')],
  },
};
