import { area, choice, choices, col, file, flag, integer, money, patch, PERIOD, pick, post, put, reason, remove, search, status, text } from '../kit';
import { type Column, type Section } from '../types';

const VEHICLE_REASONS = 'DOCUMENTS_INVALID DOCUMENTS_EXPIRED PHOTOS_NON_COMPLIANT MISLEADING_INFORMATION OWNER_KYC_SUSPENDED CONFIRMED_REPORT TERMS_VIOLATION';
const vehicleDecision = [pick('reason', 'Motif', VEHICLE_REASONS, { required: true }), reason(3, 1000, 'message', 'Message au propriétaire')];
const long = (label = 'Motif') => reason(1, 5000, 'reason', label);
const history = (extra: Column[] = []) => [col('occurredAt', 'Date', 'datetime'), ...extra, col('actorId', 'Par', 'user')];

export const vehicles: Section = {
  slug: 'vehicules',
  title: 'Véhicules',
  group: 'Annonces',
  intro: 'Contrôler les annonces avant leur publication.',
  list: {
    route: '/vehicles',
    detailId: 'id',
    empty: 'Aucune annonce à valider.',
    filters: [choices('status', 'Statut', 'DRAFT PENDING_REVIEW CHANGES_REQUESTED PUBLISHED PAUSED SUSPENDED REJECTED ARCHIVED DELETED')],
    columns: [
      col(['brand', 'model', 'year'], 'Véhicule'),
      col('plateNumber', 'Immatriculation'),
      col('city', 'Ville'),
      col(['owner.firstName', 'owner.lastName'], 'Propriétaire'),
      col('status', 'Statut', 'status'),
      col('submittedAt', 'Soumise le', 'datetime'),
    ],
  },
  create: [post('Vérifier les documents expirés', '/vehicles/maintenance/expiry', { help: 'Cette vérification tourne aussi chaque jour.' })],
  detail: {
    route: '/vehicles/{id}',
    title: ['brand', 'model', 'year'],
    status: 'status',
    blocks: [
      {
        kind: 'fields',
        title: 'Annonce',
        items: [
          col('owner.id', 'Propriétaire', 'user'),
          col('owner.kycStatus', 'KYC du propriétaire', 'status'),
          col('plateNumber', 'Immatriculation'),
          col('vin', 'Numéro de châssis'),
          col('mileageKm', 'Kilométrage', 'number'),
          col('energy', 'Énergie', 'code'),
          col('transmission', 'Boîte', 'code'),
          col('seats', 'Places', 'number'),
          col('category', 'Catégorie', 'code'),
          col(['address', 'locationLabel', 'city'], 'Adresse'),
          col('description', 'Description', 'long'),
          col('equipment', 'Équipements', 'codes'),
          col('rentalRules', 'Règles', 'long'),
          col('anomalies', 'Points d’attention', 'codes'),
          col('statusReason', 'Motif du statut', 'code'),
          col('statusMessage', 'Message envoyé', 'long'),
        ],
      },
      {
        kind: 'fields',
        title: 'Prête à publier ?',
        of: 'readiness',
        items: [
          col('ready', 'Tout est en ordre', 'boolean'),
          col('missingFields', 'Informations manquantes', 'codes'),
          col('technicalIssues', 'Problèmes', 'codes'),
          col('documents.inReview', 'Documents à valider', 'codes'),
          col('documents.missing', 'Documents manquants', 'codes'),
          col('documents.expired', 'Documents expirés', 'codes'),
          col('documents.rejected', 'Documents refusés', 'codes'),
          col('photos', 'Photos', 'details'),
        ],
      },
      {
        kind: 'fields',
        title: 'Prix',
        items: [
          col('dailyPrice', 'Par jour', 'money'),
          col('halfDayPrice', 'Demi-journée', 'money'),
          col('weekendPrice', 'Week-end', 'money'),
          col('depositAmount', 'Caution', 'money'),
          col('weeklyDiscountPercent', 'Remise à la semaine', 'percent'),
          col('monthlyDiscountPercent', 'Remise au mois', 'percent'),
          col('cancellationPolicy', 'Annulation', 'code'),
          col('instantBooking', 'Réservation instantanée', 'boolean'),
        ],
      },
      {
        kind: 'table',
        title: 'Documents',
        of: 'documents',
        empty: 'Aucun document.',
        columns: [
          col('files', 'Fichiers', 'files'),
          col('type', 'Document', 'code'),
          col('status', 'Statut', 'status'),
          col('validity', 'Validité', 'status'),
          col('holderName', 'Titulaire'),
          col('documentNumber', 'Numéro'),
          col('issuingAuthority', 'Émetteur'),
          col('expiryDate', 'Expire le', 'date'),
        ],
        actions: [
          post('Accepter', '/vehicles/documents/{documentId}/accept', { params: { documentId: 'id' }, primary: true, when: status('status', 'IN_REVIEW REJECTED') }),
          post('Refuser', '/vehicles/documents/{documentId}/reject', {
            params: { documentId: 'id' },
            danger: true,
            when: status('status', 'IN_REVIEW ACCEPTED'),
            fields: [pick('reason', 'Motif', 'UNREADABLE EXPIRED INCONSISTENT HOLDER_MISMATCH FORGED WRONG_DOCUMENT', { required: true }), reason(3, 1000, 'message', 'Message au propriétaire')],
          }),
          post('Demander un autre document', '/vehicles/documents/{documentId}/request-replacement', { params: { documentId: 'id' }, when: status('status', 'IN_REVIEW ACCEPTED REJECTED'), fields: [reason(3, 1000, 'message', 'Message au propriétaire')] }),
        ],
      },
      {
        kind: 'table',
        title: 'Photos',
        of: 'photos',
        empty: 'Aucune photo.',
        columns: [col('url', 'Photo', 'image'), col('angle', 'Vue', 'code', { FRONT: 'Avant', REAR: 'Arrière' }), col('status', 'Statut', 'status'), col('duplicateElsewhere', 'Vue sur une autre annonce', 'boolean'), col('rejectionReason', 'Motif', 'long')],
        actions: [
          post('Accepter', '/vehicles/photos/{photoId}/approve', { params: { photoId: 'id' }, when: status('status', 'PENDING REJECTED') }),
          post('Refuser', '/vehicles/photos/{photoId}/reject', { params: { photoId: 'id' }, danger: true, when: status('status', 'PENDING APPROVED'), fields: [reason(3, 1000, 'message', 'Message au propriétaire')] }),
        ],
      },
      {
        kind: 'table',
        title: 'Promotions et tarifs saisonniers',
        route: '/vehicles/{id}/price-rules',
        empty: 'Aucun tarif particulier.',
        columns: [col('kind', 'Type', 'code', { PROMOTION: 'Promotion', SEASONAL: 'Tarif saisonnier' }), col('label', 'Nom'), col('startDate', 'Du', 'date'), col('endDate', 'Au', 'date'), col('dailyPrice', 'Prix', 'money'), col('discountPercent', 'Remise', 'percent'), col('status', 'Statut', 'status')],
        actions: [post('Suspendre', '/vehicles/price-rules/{ruleId}/suspend', { params: { ruleId: 'id' }, danger: true, when: [{ key: 'status', notIn: ['SUSPENDED', 'EXPIRED'] }] })],
      },
      {
        kind: 'table',
        title: 'Immobilisations',
        route: '/vehicles/{id}/maintenances',
        empty: 'Aucune immobilisation.',
        columns: [col('type', 'Type', 'code'), col('status', 'Statut', 'status'), col('startAt', 'Début', 'datetime'), col('endAt', 'Fin', 'datetime'), col('description', 'Description', 'long')],
        create: [
          post('Immobiliser le véhicule', '/vehicles/{id}/maintenances', {
            fields: [
              pick('type', 'Type', 'PREVENTIVE_MAINTENANCE CORRECTIVE_MAINTENANCE BREAKDOWN ACCIDENT ADMINISTRATIVE_IMMOBILISATION EXCEPTIONAL_CLEANING MANUFACTURER_RECALL', { required: true }),
              { name: 'startAt', label: 'Début', type: 'moment', required: true },
              { name: 'endAt', label: 'Fin', type: 'moment' },
              area('description', 'Description', { max: 1000 }),
            ],
          }),
        ],
        actions: [
          patch('Changer la fin', '/vehicles/{id}/maintenances/{maintenanceId}', { params: { id: '$parent.id', maintenanceId: 'id' }, when: status('status', 'PLANNED IN_PROGRESS'), fields: [{ name: 'endAt', label: 'Nouvelle fin', type: 'moment', required: true, from: 'endAt' }] }),
          post('Terminer', '/vehicles/{id}/maintenances/{maintenanceId}/resolve', { params: { id: '$parent.id', maintenanceId: 'id' }, when: status('status', 'PLANNED IN_PROGRESS'), fields: [reason(3, 1000, 'resolution', 'Ce qui a été fait')] }),
          post('Clore', '/vehicles/{id}/maintenances/{maintenanceId}/close', { params: { id: '$parent.id', maintenanceId: 'id' }, when: status('status', 'RESOLVED') }),
        ],
      },
      {
        kind: 'table',
        title: 'Historique',
        route: '/vehicles/{id}/history',
        columns: history([col('action', 'Action', 'code'), col('toStatus', 'Statut', 'status'), col('reason', 'Motif', 'code'), col('comment', 'Commentaire', 'long')]),
      },
    ],
    actions: [
      post('Publier', '/vehicles/{id}/approve', { primary: true, when: status('status', 'PENDING_REVIEW'), fields: [area('comment', 'Commentaire interne', { max: 1000 })], done: 'Annonce publiée.' }),
      post('Demander des corrections', '/vehicles/{id}/request-changes', { when: status('status', 'PENDING_REVIEW'), fields: vehicleDecision }),
      post('Refuser', '/vehicles/{id}/reject', { danger: true, when: status('status', 'PENDING_REVIEW'), fields: vehicleDecision }),
      post('Suspendre', '/vehicles/{id}/suspend', { danger: true, when: status('status', 'PUBLISHED'), fields: vehicleDecision }),
      post('Remettre en ligne', '/vehicles/{id}/reinstate', { primary: true, when: status('status', 'SUSPENDED') }),
      post('Dépublier', '/vehicles/{id}/unpublish', { danger: true, when: status('status', 'PUBLISHED SUSPENDED PAUSED'), fields: vehicleDecision }),
      put('Enregistrer le traceur posé', '/vehicles/{id}/tracker', { fields: [text('deviceId', 'Numéro du boîtier', { required: true, min: 4, max: 60 })] }),
      post('Localiser', '/vehicles/{id}/tracker/position', {
        when: [{ key: 'trackerActive', in: [true] }],
        fields: [reason(10, 255)],
        help: 'Le propriétaire et le locataire voient cette consultation et son motif.',
        result: [col('purpose', 'Usage', 'code'), col('position', 'Position', 'details')],
      }),
      post('Recalculer la note', '/reputations/{type}/{id}/recompute', { params: { type: '=vehicle' } }),
      remove('Supprimer définitivement', '/vehicles/{id}', { danger: true, when: status('status', 'DRAFT ARCHIVED DELETED'), help: 'Cette suppression ne se défait pas.' }),
    ],
  },
};

export const trackers: Section = {
  slug: 'traceurs',
  title: 'Traceurs GPS',
  group: 'Annonces',
  intro: 'Poses demandées par les propriétaires.',
  list: {
    route: '/trackers',
    empty: 'Aucune pose à faire.',
    filters: [choice('status', 'Statut', 'REQUESTED INSTALLED ACTIVE DISABLED REMOVED')],
    columns: [
      col('vehicle.label', 'Véhicule'),
      col('vehicle.plateNumber', 'Immatriculation'),
      col('vehicle.city', 'Ville'),
      col('vehicle.id', 'Fiche', 'vehicle'),
      col('deviceId', 'Boîtier'),
      col('status', 'Statut', 'status'),
      col('createdAt', 'Demandé le', 'date'),
    ],
    actions: [
      put('Enregistrer le boîtier', '/vehicles/{id}/tracker', { primary: true, params: { id: 'vehicleId' }, when: status('status', 'REQUESTED INSTALLED'), fields: [text('deviceId', 'Numéro du boîtier', { required: true, min: 4, max: 60 })] }),
    ],
  },
};

export const bookings: Section = {
  slug: 'reservations',
  title: 'Réservations',
  group: 'Locations',
  intro: 'Suivre une location et débloquer une situation.',
  list: {
    route: '/bookings',
    detailId: 'id',
    empty: 'Aucune réservation ne correspond.',
    filters: [
      search('q', 'Recherche', 'Véhicule, ville, référence'),
      choices('status', 'Statut', 'PENDING_OWNER PENDING_PAYMENT CONFIRMED IN_PROGRESS COMPLETED DISPUTED REFUSED CANCELLED EXPIRED'),
      ...PERIOD,
      { name: 'late', label: 'Retours en retard', type: 'flag' },
    ],
    columns: [
      col('reference', 'Référence'),
      col(['vehicle.brand', 'vehicle.model'], 'Véhicule'),
      col('vehicle.city', 'Ville'),
      col('startAt', 'Départ', 'datetime'),
      col('endAt', 'Retour', 'datetime'),
      col('totalAmount', 'Total', 'money'),
      col('status', 'Statut', 'status'),
    ],
  },
  create: [post('Appliquer les échéances', '/bookings/maintenance/sweep', { help: 'Applique tout de suite les délais dépassés. Cette vérification tourne aussi toutes les 5 minutes.' })],
  detail: {
    route: '/bookings/{id}',
    title: 'reference',
    status: 'status',
    blocks: [
      {
        kind: 'fields',
        title: 'Location',
        items: [
          col(['vehicle.brand', 'vehicle.model', 'vehicle.plateNumber'], 'Véhicule'),
          col('vehicle.id', 'Annonce', 'vehicle'),
          col('renter.id', 'Locataire', 'user'),
          col('owner.id', 'Propriétaire', 'user'),
          col('startAt', 'Départ', 'datetime'),
          col('endAt', 'Retour', 'datetime'),
          col('checkedInAt', 'Départ réel', 'datetime'),
          col('checkedOutAt', 'Retour réel', 'datetime'),
          col('vehicle.address', 'Adresse', 'long'),
          col('deadlines.response', 'Réponse avant', 'datetime'),
          col('deadlines.payment', 'Paiement avant', 'datetime'),
          col('renterMessage', 'Message du locataire', 'long'),
          col('ownerMessage', 'Message du propriétaire', 'long'),
          col('refusalReason', 'Motif du refus', 'code'),
        ],
      },
      {
        kind: 'fields',
        title: 'Montants',
        items: [
          col('price.rentalAmount', 'Location', 'money'),
          col('price.optionsAmount', 'Options', 'money'),
          col('price.serviceFeeAmount', 'Frais de service', 'money'),
          col('price.depositAmount', 'Caution', 'money'),
          col('price.totalAmount', 'Total payé par le locataire', 'money'),
          col('price.commissionPercent', 'Commission', 'percent'),
          col('price.commissionAmount', 'Commission Wayicar', 'money'),
          col('price.ownerPayoutAmount', 'Part du propriétaire', 'money'),
          col('payments.paidAmount', 'Encaissé', 'money'),
          col('payments.refundedAmount', 'Remboursé', 'money'),
          col('deposit.status', 'État de la caution', 'status'),
          col('deposit.retainedAmount', 'Caution retenue', 'money'),
        ],
      },
      {
        kind: 'fields',
        title: 'Annulation',
        of: 'cancellation',
        items: [col('policy', 'Conditions', 'code'), col('cancelledAt', 'Annulée le', 'datetime'), col('cancelledBy', 'Par', 'code'), col('reason', 'Motif', 'code'), col('outcome', 'Suite', 'details')],
      },
      {
        kind: 'table',
        title: 'Demandes de modification',
        of: 'changes',
        empty: 'Aucune demande.',
        columns: [col('type', 'Type', 'code'), col('status', 'Statut', 'status'), col('startAt', 'Départ', 'datetime'), col('endAt', 'Retour', 'datetime'), col('createdAt', 'Demandée le', 'datetime')],
        actions: [
          post('Accepter', '/bookings/{id}/changes/{changeId}/accept', { params: { id: '$parent.id', changeId: 'id' }, when: status('status', 'PENDING PENDING_OWNER PENDING_APPROVAL') }),
          post('Refuser', '/bookings/{id}/changes/{changeId}/refuse', { danger: true, params: { id: '$parent.id', changeId: 'id' }, when: status('status', 'PENDING PENDING_OWNER PENDING_APPROVAL') }),
        ],
      },
      { kind: 'table', title: 'Chronologie', route: '/bookings/{id}/events', columns: history([col('type', 'Événement', 'code'), col('toStatus', 'Statut', 'status'), col('details', 'Détail', 'details')]) },
      {
        kind: 'table',
        title: 'Conversation',
        route: '/bookings/{id}/conversation',
        of: 'messages',
        onDemand: 'Lire la conversation',
        empty: 'Aucun message.',
        columns: [col('createdAt', 'Date', 'datetime'), col('author.firstName', 'De'), col('author.role', 'Rôle', 'code'), col('body', 'Message', 'long'), col('hidden', 'Masqué', 'boolean')],
      },
    ],
    actions: [
      post('Accepter à la place du propriétaire', '/bookings/{id}/accept', { when: status('status', 'PENDING_OWNER'), fields: [area('message', 'Message', { max: 1000 })] }),
      post('Refuser à la place du propriétaire', '/bookings/{id}/refuse', { danger: true, when: status('status', 'PENDING_OWNER'), fields: [pick('reason', 'Motif', 'VEHICLE_UNAVAILABLE DATES_NOT_SUITABLE RENTER_PROFILE OTHER'), area('message', 'Message', { max: 1000 })] }),
      post('Annuler la réservation', '/bookings/{id}/cancel', {
        danger: true,
        when: status('status', 'PENDING_OWNER PENDING_PAYMENT CONFIRMED'),
        fields: [
          pick('reason', 'Motif', 'CHANGE_OF_PLANS FOUND_ANOTHER_VEHICLE VEHICLE_UNAVAILABLE VEHICLE_DAMAGED RENTER_UNREACHABLE FORCE_MAJEURE OTHER', { required: true }),
          area('message', 'Message', { max: 1000 }),
          flag('forceMajeure', 'Force majeure : tout est remboursé, sans pénalité'),
          integer('refundPercent', 'Part de la location remboursée (%)', { min: 0, max: 100, help: 'Vide : les conditions d’annulation s’appliquent.' }),
        ],
      }),
      file('Voir l’argent de cette réservation', '#/operations/{id}'),
      file('Voir les contrats', '#/contrats?bookingId={id}'),
      file('Voir les états des lieux', '#/etats-des-lieux?bookingId={id}'),
    ],
  },
};

const DOCUMENT_COLUMNS = [
  col('number', 'Numéro'),
  col('kind', 'Type', 'code'),
  col('version', 'Version', 'number'),
  col('status', 'Statut', 'status'),
  col('signatureDeadline', 'À signer avant', 'datetime'),
  col('signedAt', 'Signé le', 'datetime'),
  col('integrityStatus', 'Intégrité', 'status', { VALID: 'Intacte', ANOMALY: 'Anomalie' }),
];

export const contracts: Section = {
  slug: 'contrats',
  title: 'Contrats',
  group: 'Locations',
  intro: 'Contrats et avenants, signatures et preuves.',
  list: {
    route: '/contracts',
    detailId: 'contractId',
    empty: 'Aucun contrat ne correspond.',
    filters: [
      search('reference', 'Référence', 'CT-… ou WC-…'),
      choice('kind', 'Type', 'CONTRACT AMENDMENT'),
      choices('status', 'Statut', 'TO_SIGN PARTIALLY_SIGNED SIGNED ARCHIVED REFUSED EXPIRED CANCELLED SUPERSEDED'),
      ...PERIOD,
    ],
    columns: [col('bookingReference', 'Réservation'), ...DOCUMENT_COLUMNS],
  },
  create: [post('Rattraper les contrats', '/contracts/maintenance/sweep', { help: 'Génère les contrats manquants et applique les échéances. Cette vérification tourne aussi toute seule.' })],
  detail: {
    route: '/contracts/{id}',
    title: 'number',
    status: 'status',
    blocks: [
      { kind: 'fields', title: 'Contrat', items: [col('bookingId', 'Réservation', 'booking'), col('fullySigned', 'Signé par tous', 'boolean'), col('generationError', 'Erreur de génération', 'long'), col('createdAt', 'Créé le', 'datetime')] },
      {
        kind: 'table',
        title: 'Documents',
        of: 'documents',
        columns: [...DOCUMENT_COLUMNS, col('refusalReason', 'Motif du refus', 'long'), col('sha256', 'Empreinte', 'hash')],
        actions: [
          file('Télécharger', '~/contracts/documents/{id}/pdf'),
          post('Renvoyer', '/contracts/documents/{id}/resend', { when: status('status', 'TO_SIGN PARTIALLY_SIGNED'), fields: [reason(3, 500)] }),
          post('Générer à nouveau', '/contracts/documents/{id}/regenerate', { when: status('status', 'TO_SIGN PARTIALLY_SIGNED REFUSED EXPIRED'), fields: [reason(3, 500)] }),
          post('Annuler', '/contracts/documents/{id}/cancel', { danger: true, when: status('status', 'TO_SIGN PARTIALLY_SIGNED'), fields: [reason(3, 500)] }),
          post('Exporter les preuves', '/contracts/documents/{id}/proof/export', { fields: [reason(3, 500)] }),
        ],
      },
    ],
    actions: [
      post('Créer un avenant', '/contracts/{id}/amendments', { when: [{ key: 'fullySigned', in: [true] }], fields: [area('note', 'Texte de l’avenant', { required: true, min: 3, max: 2000 }), reason(3, 500)] }),
    ],
  },
};

export const contractTemplates: Section = {
  slug: 'modeles-de-contrat',
  title: 'Modèles de contrat',
  group: 'Locations',
  intro: 'Textes des contrats, par pays et par langue.',
  list: {
    route: '/contract-templates',
    detailId: 'id',
    empty: 'Aucun modèle.',
    filters: [choice('type', 'Type', 'RENTAL AMENDMENT'), choices('status', 'Statut', 'DRAFT IN_REVIEW PUBLISHED ARCHIVED RETIRED')],
    columns: [col('title', 'Titre'), col('type', 'Type', 'code'), col('countryCode', 'Pays', 'text', { '*': 'Tous' }), col('language', 'Langue', 'code'), col('version', 'Version', 'number'), col('status', 'Statut', 'status'), col('publishedAt', 'Publié le', 'date')],
    actions: [post('Créer une version', '/contract-templates', { body: {}, bodyFrom: { fromTemplateId: 'id' }, help: 'Un brouillon est créé à partir de ce texte.' })],
  },
  detail: {
    route: '/contract-templates/{id}',
    title: 'title',
    status: 'status',
    blocks: [
      { kind: 'fields', title: 'Modèle', items: [col('type', 'Type', 'code'), col('countryCode', 'Pays', 'text', { '*': 'Tous' }), col('language', 'Langue', 'code'), col('version', 'Version', 'number'), col('reviewComment', 'Commentaire de relecture', 'long'), col('publishedAt', 'Publié le', 'datetime')] },
      { kind: 'fields', title: 'Texte', items: [col('sections', 'Articles', 'sections')] },
      { kind: 'fields', title: 'Aperçu avec des données d’exemple', route: '/contract-templates/{id}/preview', onDemand: 'Afficher l’aperçu', items: [col('sections', 'Articles', 'sections')] },
      { kind: 'table', title: 'Variables à placer dans le texte', route: '/contract-templates/variables/{type}', onDemand: 'Afficher les variables', columns: [col('name', 'Variable'), col('label', 'Contenu'), col('required', 'Obligatoire', 'boolean')] },
    ],
    actions: [
      patch('Modifier le texte', '/contract-templates/{id}', { primary: true, when: status('status', 'DRAFT'), fields: [text('title', 'Titre', { required: true, min: 3, max: 200, from: 'title' }), { name: 'sections', label: 'Articles', type: 'sections', required: true, from: 'sections' }] }),
      post('Envoyer en relecture', '/contract-templates/{id}/submit', { when: status('status', 'DRAFT') }),
      post('Renvoyer en correction', '/contract-templates/{id}/reject', { danger: true, when: status('status', 'IN_REVIEW'), fields: [reason(3, 1000, 'comment', 'Corrections demandées')] }),
      post('Publier', '/contract-templates/{id}/publish', { primary: true, when: status('status', 'IN_REVIEW'), help: 'Les nouveaux contrats utilisent ce texte. Les contrats déjà signés ne changent pas.' }),
      post('Retirer', '/contract-templates/{id}/retire', { danger: true, when: status('status', 'PUBLISHED ARCHIVED') }),
      remove('Supprimer le brouillon', '/contract-templates/{id}', { danger: true, when: status('status', 'DRAFT') }),
    ],
  },
  create: [
    post('Écrire un modèle', '/contract-templates', { primary: true, help: 'Un contrat est en anglais quand les deux parties ont choisi cette langue.', fields: [pick('type', 'Type', 'RENTAL AMENDMENT', { required: true }), pick('language', 'Langue', 'fr en', { required: true, initial: 'fr' }), text('countryCode', 'Pays', { required: true, initial: '*', max: 2, help: 'Code à deux lettres, ou * pour tous les pays.' }), text('title', 'Titre', { required: true, min: 3, max: 200 }), { name: 'sections', label: 'Articles', type: 'sections', required: true }] }),
  ],
};

export const inspections: Section = {
  slug: 'etats-des-lieux',
  title: 'États des lieux',
  group: 'Locations',
  intro: 'Photos, relevés et signatures au départ et au retour.',
  list: {
    route: '/inspections',
    detailId: 'id',
    empty: 'Aucun état des lieux ne correspond.',
    filters: [choice('phase', 'Moment', 'CHECK_IN CHECK_OUT'), choice('status', 'Statut', 'DRAFT PENDING_SIGNATURES VALIDATED REFUSED DISPUTED ARCHIVED'), ...PERIOD],
    columns: [col('phase', 'Moment', 'code'), col('bookingId', 'Réservation', 'booking'), col('status', 'Statut', 'status'), col('mileageKm', 'Kilométrage', 'number'), col('fuelLevel', 'Carburant', 'code'), col('createdAt', 'Commencé le', 'datetime'), col('validatedAt', 'Validé le', 'datetime')],
  },
  detail: {
    route: '/inspections/{id}',
    title: 'inspection.phase',
    titleFormat: 'code',
    status: 'inspection.status',
    blocks: [
      {
        kind: 'fields',
        title: 'Relevé',
        of: 'inspection',
        items: [col('bookingId', 'Réservation', 'booking'), col('mileageKm', 'Kilométrage', 'number'), col('fuelLevel', 'Carburant', 'code'), col('accessories', 'Accessoires', 'codes'), col('notes', 'Remarques', 'details'), col('refusal', 'Refus', 'details'), col('missing', 'Manquant', 'codes'), col('validatedAt', 'Validé le', 'datetime'), col('contentSha256', 'Empreinte', 'hash')],
      },
      {
        kind: 'table',
        title: 'Photos et vidéos',
        of: 'inspection.media',
        empty: 'Aucune photo.',
        columns: [col('url', 'Image', 'image'), col('zone', 'Zone', 'code', { FRONT: 'Avant' }), col('kind', 'Type', 'code'), col('status', 'Statut', 'status'), col('uploadedBy', 'Par', 'code'), col('receivedAt', 'Reçue le', 'datetime'), col('comment', 'Commentaire', 'long')],
        actions: [
          remove('Retirer', '/inspections/{id}/media/{mediaId}', { danger: true, params: { id: '$parent.inspection.id', mediaId: 'id' }, when: [{ key: 'status', notIn: ['DELETED'] }], fields: [reason(3, 1000)] }),
          post('Rétablir', '/inspections/{id}/media/{mediaId}/restore', { params: { id: '$parent.inspection.id', mediaId: 'id' }, when: status('status', 'DELETED'), fields: [reason(3, 1000)] }),
        ],
      },
      { kind: 'table', title: 'Dommages', of: 'inspection.damages', empty: 'Aucun dommage déclaré.', columns: [col('zone', 'Zone', 'code', { FRONT: 'Avant' }), col('severity', 'Gravité', 'code'), col('description', 'Description', 'long')] },
      { kind: 'table', title: 'Signatures', of: 'inspection.signatures', empty: 'Aucune signature.', columns: [col('party', 'Partie', 'code'), col('signedAt', 'Signé le', 'datetime')] },
      { kind: 'table', title: 'Historique', of: 'history', columns: history([col('type', 'Événement', 'code'), col('details', 'Détail', 'details')]) },
    ],
    actions: [
      post('Corriger un relevé', '/inspections/{id}/corrections', { params: { id: 'inspection.id' }, fields: [integer('mileageKm', 'Kilométrage', { min: 0, max: 2_000_000 }), pick('fuelLevel', 'Carburant', 'EMPTY QUARTER HALF THREE_QUARTERS FULL'), reason(3, 1000)] }),
      post('Valider à la place des parties', '/inspections/{id}/validate', { params: { id: 'inspection.id' }, when: status('inspection.status', 'DRAFT PENDING_SIGNATURES REFUSED DISPUTED'), fields: [reason(3, 1000)] }),
    ],
  },
};

const DECISIONS = 'REJECTED AMICABLE PARTIAL_RETENTION FULL_RETENTION REFUND COMPENSATION';
const DISPUTE_CATEGORIES = 'DAMAGE LATE_RETURN NO_SHOW PAYMENT FRAUD NOT_AS_DESCRIBED BEHAVIOUR OTHER';
const DISPUTE_STATUSES = 'OPEN TO_QUALIFY REJECTED INVESTIGATING AWAITING_INFO MEDIATION RECOMMENDED SUSPENDED DECISION_VALIDATED APPEALED PAYMENT_IN_PROGRESS CLOSED';

export const disputes: Section = {
  slug: 'litiges',
  title: 'Litiges',
  group: 'Locations',
  intro: 'Instruire, proposer une décision et la faire valider.',
  list: {
    route: '/disputes',
    detailId: 'id',
    empty: 'Aucun litige ne correspond.',
    filters: [
      search('q', 'Recherche', 'LIT-… ou WC-…'),
      choice('status', 'Statut', DISPUTE_STATUSES),
      choice('category', 'Sujet', DISPUTE_CATEGORIES),
      choice('priority', 'Priorité', 'LOW NORMAL HIGH URGENT'),
      { name: 'overdue', label: 'Hors délai', type: 'flag' },
      ...PERIOD,
    ],
    columns: [col('reference', 'Référence'), col('bookingReference', 'Réservation'), col('category', 'Sujet', 'code'), col('priority', 'Priorité', 'status'), col('claimedAmount', 'Montant réclamé', 'money'), col('slaDueAt', 'À traiter avant', 'datetime'), col('status', 'Statut', 'status')],
  },
  stats: {
    route: '/disputes/stats',
    items: [col('created', 'Litiges sur 90 jours', 'number'), col('slaRespectRate', 'Délai respecté', 'percent'), col('averageResolutionHours', 'Heures pour résoudre', 'number'), col('amicableRate', 'Accords amiables', 'percent')],
  },
  create: [
    file('Exporter (CSV)', '/disputes/export', { fields: [{ name: 'from', label: 'Du', type: 'day' }, { name: 'to', label: 'Au', type: 'day' }] }),
    post('Appliquer les échéances', '/disputes/maintenance/sweep', { help: 'Cette vérification tourne aussi toute seule.' }),
  ],
  detail: {
    route: '/disputes/{id}',
    title: 'reference',
    status: 'status',
    blocks: [
      {
        kind: 'fields',
        title: 'Dossier',
        items: [
          col('bookingId', 'Réservation', 'booking'),
          col('category', 'Sujet', 'code'),
          col('severity', 'Gravité', 'status'),
          col('priority', 'Priorité', 'status'),
          col('description', 'Description', 'long'),
          col('claimedAmount', 'Montant réclamé', 'money'),
          col('depositAmount', 'Caution', 'money'),
          col('openedByRole', 'Ouvert par', 'code'),
          col('renterId', 'Locataire', 'user'),
          col('ownerId', 'Propriétaire', 'user'),
          col('assigneeId', 'Suivi par', 'user'),
          col('slaDueAt', 'À traiter avant', 'datetime'),
          col('overdue', 'Hors délai', 'boolean'),
          col('executionError', 'Erreur de règlement', 'long'),
        ],
      },
      { kind: 'fields', title: 'Proposition et décision', items: [col('recommendation', 'Proposition', 'details'), col('decision', 'Décision', 'details'), col('appeal', 'Recours', 'details'), col('infoRequest', 'Complément demandé', 'details'), col('suspension', 'Suspension', 'details')] },
      {
        kind: 'table',
        title: 'Preuves',
        of: 'evidence',
        empty: 'Aucune preuve.',
        columns: [col('url', 'Fichier', 'file'), col('label', 'Preuve'), col('kind', 'Type', 'code'), col('source', 'Origine', 'code'), col('uploaderRole', 'Par', 'code'), col('uploadedAt', 'Ajoutée le', 'datetime'), col('status', 'Statut', 'status'), col('rejectionReason', 'Motif', 'long')],
        actions: [
          post('Valider', '/disputes/{id}/evidence/{evidenceId}/validate', { params: { id: '$parent.id', evidenceId: 'id' }, when: status('status', 'PENDING') }),
          post('Refuser', '/disputes/{id}/evidence/{evidenceId}/reject', { danger: true, params: { id: '$parent.id', evidenceId: 'id' }, when: status('status', 'PENDING'), fields: [long()] }),
          remove('Supprimer', '/disputes/{id}/evidence/{evidenceId}', { danger: true, params: { id: '$parent.id', evidenceId: 'id' }, when: [{ key: 'source', notIn: ['LINKED'] }, { key: 'status', notIn: ['DELETED'] }], fields: [long()] }),
        ],
      },
      { kind: 'table', title: 'Messages', of: 'messages', empty: 'Aucun message.', columns: [col('createdAt', 'Date', 'datetime'), col('authorRole', 'De', 'code'), col('internal', 'Note interne', 'boolean'), col('body', 'Message', 'long')] },
      {
        kind: 'table',
        title: 'Assureur',
        route: '/disputes/{id}/insurer-claims',
        empty: 'Aucun sinistre transmis.',
        columns: [col('sentAt', 'Transmis le', 'datetime'), col('insurer', 'Assureur'), col('policyNumber', 'Police'), col('claimNumber', 'N° de sinistre'), col('claimedAmount', 'Demandé', 'money'), col('settledAmount', 'Indemnité', 'money'), col('status', 'Statut', 'status', { SENT: 'Transmis', ACCEPTED: 'Accepté', REFUSED: 'Refusé', SETTLED: 'Réglé' }), col('note', 'Note', 'long')],
        actions: [
          post('Noter la réponse', '/disputes/{id}/insurer-claims/{claimId}/answer', { params: { id: '$parent.id', claimId: 'id' }, when: status('status', 'SENT ACCEPTED'), help: 'Accepté d’abord, puis réglé quand l’indemnité est versée.', fields: [{ ...pick('status', 'Réponse', '', { required: true }), options: [{ value: 'ACCEPTED', label: 'Accepté' }, { value: 'REFUSED', label: 'Refusé' }, { value: 'SETTLED', label: 'Réglé' }] }, money('settledAmount', 'Indemnité versée', { min: 1, max: 100_000_000, help: 'Seulement pour un sinistre réglé.' }), text('claimNumber', 'N° de sinistre', { max: 60, from: 'claimNumber' }), area('note', 'Note', { max: 1000, from: 'note' })] }),
        ],
      },
      { kind: 'table', title: 'Journal', route: '/disputes/{id}/journal', columns: history([col('type', 'Événement', 'code'), col('actorRole', 'Rôle', 'code'), col('details', 'Détail', 'details')]) },
    ],
    actions: [
      post('Prendre en charge', '/disputes/{id}/assign', { primary: true, when: status('status', 'OPEN'), body: {} }),
      post('Écrire', '~/disputes/{id}/messages', { when: [{ key: 'status', notIn: ['CLOSED'] }], fields: [area('body', 'Message', { required: true, max: 5000 }), flag('internal', 'Note interne, invisible des parties')] }),
      post('Proposer une décision', '/disputes/{id}/recommend', {
        primary: true,
        when: status('status', 'INVESTIGATING MEDIATION'),
        fields: [pick('type', 'Décision', DECISIONS, { required: true }), money('ownerCompensation', 'Montant pour le propriétaire', { required: true, initial: 0, min: 0 }), money('renterRefund', 'Remboursement au locataire', { min: 0 }), long('Explication')],
      }),
      post('Valider la décision', '/disputes/{id}/validate', { primary: true, when: status('status', 'RECOMMENDED'), help: 'Au-delà du seuil réglé, une autre personne que l’auteur doit valider.' }),
      post('Renvoyer à l’instruction', '/disputes/{id}/send-back', { when: status('status', 'RECOMMENDED'), fields: [long()] }),
      post('Demander un complément', '/disputes/{id}/request-info', { when: status('status', 'INVESTIGATING MEDIATION'), fields: [pick('from', 'À qui', 'RENTER OWNER BOTH', { required: true }), area('message', 'Message', { required: true, max: 5000 }), integer('dueHours', 'Délai (heures)', { min: 1, max: 240 })] }),
      post('Ouvrir une médiation', '/disputes/{id}/mediation', { when: status('status', 'INVESTIGATING') }),
      post('Qualifier', '/disputes/{id}/qualify', { when: status('status', 'TO_QUALIFY OPEN INVESTIGATING AWAITING_INFO MEDIATION'), fields: [pick('category', 'Sujet', DISPUTE_CATEGORIES, { from: 'category' }), pick('severity', 'Gravité', 'LOW MEDIUM HIGH CRITICAL', { from: 'severity' }), pick('priority', 'Priorité', 'LOW NORMAL HIGH URGENT', { from: 'priority' })] }),
      post('Réaffecter', '/disputes/{id}/assign', { when: status('status', 'INVESTIGATING AWAITING_INFO MEDIATION RECOMMENDED SUSPENDED APPEALED'), body: { reassign: true }, fields: [text('assigneeId', 'Identifiant du membre de l’équipe', { help: 'Vide : vous prenez le dossier.' })] }),
      post('Préparer un résumé', '/disputes/{id}/brief', { help: 'Rédigé par l’assistant à partir du dossier. À vérifier avant de décider.', result: [col('text', 'Résumé', 'long')] }),
      file('Dossier pour l’assureur (ZIP)', '/disputes/{id}/insurer-file', { help: 'Résumé, contrat signé et preuves. Il contient des données personnelles : ne l’envoyez qu’à l’assureur.' }),
      post('Noter l’envoi à l’assureur', '/disputes/{id}/insurer-claims', { fields: [text('insurer', 'Assureur', { required: true, min: 2, max: 120 }), text('policyNumber', 'N° de police', { max: 60 }), text('claimNumber', 'N° de sinistre', { max: 60 }), money('claimedAmount', 'Montant demandé', { min: 1, max: 100_000_000, from: 'claimedAmount' }), area('note', 'Note', { max: 1000 })] }),
      post('Suspendre', '/disputes/{id}/suspend', { when: status('status', 'INVESTIGATING AWAITING_INFO MEDIATION'), fields: [long()] }),
      post('Reprendre', '/disputes/{id}/resume', { primary: true, when: status('status', 'SUSPENDED') }),
      post('Rejeter le litige', '/disputes/{id}/reject', { danger: true, when: status('status', 'OPEN TO_QUALIFY INVESTIGATING'), fields: [long()] }),
      post('Trancher le recours', '/disputes/{id}/appeal-decision', { primary: true, when: status('status', 'APPEALED'), fields: [pick('outcome', 'Suite', 'CONFIRM AMEND REOPEN', { required: true }), pick('type', 'Nouvelle décision', DECISIONS, { help: 'Seulement pour modifier la décision.' }), money('ownerCompensation', 'Montant pour le propriétaire', { min: 0 }), money('renterRefund', 'Remboursement au locataire', { min: 0 }), long('Explication')] }),
      post('Annuler la décision', '/disputes/{id}/cancel-decision', { danger: true, when: status('status', 'DECISION_VALIDATED REJECTED'), fields: [long()] }),
      post('Désarchiver', '/disputes/{id}/restore', { when: status('archiveStatus', 'ARCHIVED') }),
    ],
  },
};
