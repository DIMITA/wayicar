/** Historiques, journal de sécurité et actions automatiques : tout ce qui s'affiche sans se filtrer. */
export const EVENT_LABELS: Record<string, string> = {
  // Commun
  SUBMIT: 'Envoi', ACCEPT: 'Acceptation', REFUSE: 'Refus', APPROVE: 'Validation', REJECT: 'Rejet', EXPIRE: 'Expiration', CANCEL: 'Annulation', CLOSE: 'Clôture', ARCHIVE: 'Archivage',
  SUSPEND: 'Suspension', RESUME: 'Reprise', REINSTATE: 'Remise en ligne', REACTIVATE: 'Réactivation', REVOKE: 'Retrait', PUBLISH: 'Publication', UNPUBLISH: 'Dépublication', PAUSE: 'Mise en pause',
  OPENED: 'Ouvert', VIEWED: 'Consulté', DOWNLOADED: 'Téléchargé', EXPORTED: 'Exporté', PURGED: 'Purgé', PURGE: 'Purge', RESTORED: 'Restauré', ANONYMIZED: 'Anonymisé', ALERT: 'Alerte', NONE: 'Aucun',
  INVITED: 'Invité', DECLINED: 'Refusé', SUCCESS: 'Réussi', FAILURE: 'Échec', AUTO: 'Automatique', DOCUMENT: 'Document', IMAGE: 'Image', INSPECTION: 'État des lieux', INVOICE: 'Facture', RECEIPT: 'Reçu',
  CONVERSATION: 'Conversation', EXPERT_REPORT: 'Rapport d’expert', INFO_REQUESTED: 'Compléments demandés', INSURER_FILE: 'Dossier assureur téléchargé', INSURER_NOTIFIED: 'Transmis à l’assureur', INSURER_ANSWERED: 'Réponse de l’assureur', INFO_PROVIDED: 'Compléments reçus', REQUEST_INFORMATION: 'Demande de compléments',
  // Annonces
  SEDAN: 'Berline', REQUEST_CHANGES: 'Corrections demandées', REVALIDATE: 'Nouvelle validation', PRICING_UPDATED: 'Prix modifiés', PRICE_RULE_CREATED: 'Règle de prix ajoutée', PRICE_RULE_DELETED: 'Règle de prix supprimée',
  PRICE_RULE_SUSPENDED: 'Règle de prix suspendue', FEATURES_UPDATED: 'Équipements modifiés', DOCUMENT_UPLOADED: 'Document envoyé', DOCUMENT_WITHDRAWN: 'Document retiré', DOCUMENT_ACCEPTED: 'Document accepté',
  DOCUMENT_REJECTED: 'Document refusé', DOCUMENT_REPLACEMENT_REQUESTED: 'Nouveau document demandé', PHOTO_ADDED: 'Photo ajoutée', PHOTOS_REORDERED: 'Photos réordonnées', PHOTO_REMOVED: 'Photo retirée', PHOTO_APPROVED: 'Photo acceptée', PHOTO_REJECTED: 'Photo refusée',
  BLOCK_CREATED: 'Dates bloquées', BLOCKS_CREATED: 'Dates bloquées', BLOCK_REMOVED: 'Dates libérées', BLOCK_SERIES_REMOVED: 'Dates libérées', MAINTENANCE_CREATED: 'Entretien ajouté', MAINTENANCE_EXTENDED: 'Entretien prolongé',
  MAINTENANCE_RESOLVED: 'Entretien terminé', MAINTENANCE_CLOSED: 'Entretien clos', SERVICE_DONE: 'Révision faite', SEASONAL: 'Saison', PROMOTION: 'Promotion', RENTAL_AUTHORISATION: 'Autorisation de louer', IMMOBILIZED: 'Immobilisé',
  HOLDER_NAME_MISMATCH: 'Titulaire différent', DUPLICATE_PHOTO_ELSEWHERE: 'Photo déjà utilisée ailleurs', CONTACT_DETAILS_IN_DESCRIPTION: 'Coordonnées dans la description', YEAR_IN_FUTURE: 'Année impossible', EV_FIELDS_ON_THERMAL: 'Champs électriques sur un véhicule thermique',
  HANDOVER_HOURS_INVALID: 'Horaires de remise incorrects', RENTAL_DURATION_INVALID: 'Durées de location incorrectes', EXTRA_KM_PRICE_REQUIRED: 'Prix du kilomètre en plus manquant',
  // KYC
  NAME_MISMATCH_PROFILE: 'Nom différent du profil', BIRTH_DATE_MISMATCH_PROFILE: 'Date de naissance différente du profil', NAME_MISMATCH_LICENCE: 'Nom différent du permis',
  // Réservations et paiements
  PAYMENT_REQUESTED: 'Paiement demandé', PAYMENT_SUCCEEDED: 'Paiement reçu', PAYMENT_FAILED: 'Paiement échoué', CONFIRM_PAYMENT: 'Paiement confirmé', START: 'Départ', COMPLETE: 'Fin de location', OPEN_DISPUTE: 'Litige ouvert', RESOLVE_DISPUTE: 'Litige réglé',
  CHANGE_REQUESTED: 'Modification demandée', CHANGE_PAYMENT_REQUESTED: 'Complément à payer', RELEASE_REQUESTED: 'Restitution demandée', SETTLEMENT_REQUESTED: 'Règlement demandé', EXCEPTIONAL_REFUND: 'Remboursement exceptionnel', ANOMALY: 'Anomalie', SEND_FAILED: 'Envoi échoué',
  WALLET_WITHDRAWAL_PAID: 'Retrait versé', HOME: 'Domicile', AIRPORT: 'Aéroport',
  // Contrats
  GENERATED: 'Généré', GENERATION_FAILED: 'Génération échouée', SIGNATURE_CODE_SENT: 'Code de signature envoyé', SIGNATURE_FAILED: 'Signature échouée', FULLY_SIGNED: 'Signé par tous', ARCHIVING_FAILED: 'Archivage échoué', REMINDER_SENT: 'Rappel envoyé',
  INVITATION_RESENT: 'Invitation renvoyée', INTEGRITY_CHECKED: 'Intégrité vérifiée', INTEGRITY_ANOMALY: 'Fichier altéré', PROOF_VIEWED: 'Preuve consultée', PROOF_EXPORTED: 'Preuve exportée', ACCESS_DENIED: 'Accès refusé', SHARED: 'Partagé',
  SHARE_OPENED: 'Partage ouvert', SHARE_REVOKED: 'Partage retiré', SMS_OTP: 'Code par SMS', SESSION: 'Session', BOOKING_CHANGED: 'Réservation modifiée', ADMIN_REGENERATED: 'Régénéré par l’équipe', ADMIN_AMENDMENT: 'Avenant de l’équipe', REISSUED: 'Réémis',
  // États des lieux
  READINGS_UPDATED: 'Relevés modifiés', MEDIA_ADDED: 'Photo ajoutée', MEDIA_DELETED: 'Photo supprimée', MEDIA_VIEWED: 'Photo consultée', DAMAGE_DECLARED: 'Dommage déclaré', DAMAGE_WITHDRAWN: 'Dommage retiré', DAMAGE_REVISED: 'Dommage revu', CORRECTED: 'Corrigé',
  REPORT_GENERATED: 'Rapport généré', CLAIM_ACCEPTED: 'Réclamation acceptée', CLAIM_CONTESTED: 'Réclamation contestée', CLAIM_EXPIRED: 'Réclamation sans réponse', OUTSTANDING_REPORTED: 'Reste dû signalé', PENDING_RESPONSE: 'Réponse attendue',
  FRONT_RIGHT: 'Avant droit', REAR_LEFT: 'Arrière gauche', INTERIOR: 'Intérieur', WHEELS: 'Roues', SCRATCH_DENT: 'Rayure ou bosse', GLASS: 'Vitrage', TYRES_WHEELS: 'Pneus et roues', MISSING_ACCESSORY: 'Accessoire manquant', CLEANING: 'Nettoyage', TO_ANALYSE: 'À examiner',
  MILEAGE: 'Kilométrage', FUEL: 'Carburant', PHOTOS: 'Photos', ACCESSORIES: 'Accessoires', DAMAGES: 'Dommages', RETURN_TIME: 'Heure de retour', NO_DISCREPANCY: 'Aucun écart', DISCREPANCY_DETECTED: 'Écart relevé',
  // Litiges
  QUALIFIED: 'Qualifié', ASSIGNED: 'Attribué', INFO_EXPIRED: 'Compléments non reçus', MEDIATION_STARTED: 'Médiation commencée', RESUMED: 'Repris', ESCALATED: 'Transmis à l’administration', SENT_BACK: 'Renvoyé en instruction', DECISION_CANCELLED: 'Décision annulée',
  DECISION_ACCEPTED: 'Décision acceptée', APPEAL_DECIDED: 'Recours tranché', AGREEMENT_LAPSED: 'Accord expiré', EXECUTION_STARTED: 'Règlement lancé', EXECUTION_FAILED: 'Règlement échoué', EXECUTED: 'Réglé', MESSAGE_POSTED: 'Message',
  EVIDENCE_ADDED: 'Preuve ajoutée', EVIDENCE_LINKED: 'Preuve rattachée', EVIDENCE_VALIDATED: 'Preuve validée', EVIDENCE_REJECTED: 'Preuve refusée', EVIDENCE_DELETED: 'Preuve supprimée', EVIDENCE_PURGED: 'Preuve purgée', EVIDENCE_VIEWED: 'Preuve consultée', EVIDENCE_CORRUPTED: 'Preuve altérée',
  UPLOAD: 'Fichier envoyé', RETURN_CLAIM: 'Réclamation au retour',
  // Conformité
  SIGNAL_RAISED: 'Signal relevé', OPERATION_BLOCKED: 'Opération bloquée', NOT_RENTED: 'Hors location', STAFF_INCIDENT: 'Incident suivi par l’équipe',
  // Avis
  REMINDED: 'Rappelé', DRAFT_SAVED: 'Brouillon enregistré', EDITED: 'Modifié', RESPONDED: 'Réponse publiée', RESPONSE_EDITED: 'Réponse modifiée', ANOMALY_DETECTED: 'Anomalie relevée', CASE_ASSIGNED: 'Dossier attribué', MODERATED: 'Modéré', CASE_CLOSED: 'Dossier clos',
  SANCTION_LIFTED: 'Sanction levée', RECOMPUTED: 'Note recalculée', LINK: 'Lien', INCONSISTENT_CRITERIA: 'Notes incohérentes', SUSPECT_CONTENT: 'Texte à vérifier', EXTREME_BURST: 'Série de notes extrêmes', AUTHOR_ALWAYS_LOWEST: 'Auteur toujours au plus bas', DEGRADED: 'En baisse', EXCELLENCE: 'Excellente',
  VERIFIED_HOST: 'Propriétaire vérifié', FOUNDER_HOST: 'Hôte fondateur', SUPER_HOST: 'Super hôte', FAST_RESPONDER: 'Répond vite', RELIABLE_DRIVER: 'Conducteur fiable', PREMIUM_VEHICLE: 'Véhicule premium',
  // Notifications
  DUPLICATE_IGNORED: 'Doublon ignoré', RECIPIENT_NOT_FOUND: 'Destinataire introuvable', RETRY_SCHEDULED: 'Nouvel essai prévu', RATE_LIMITED: 'Limite d’envoi atteinte', FALLBACK: 'Autre canal utilisé', RESENT: 'Renvoyé', RECEIPT_UNKNOWN: 'Accusé inconnu',
  MARKED_READ: 'Lu', MARKED_UNREAD: 'Marqué non lu', UNARCHIVED: 'Désarchivé', HARD_DELETED: 'Supprimé définitivement', TEMPLATE_VERSION_CREATED: 'Version de modèle créée', TEMPLATE_VERSION_ACTIVATED: 'Version de modèle activée',
  CAMPAIGN_CREATED: 'Campagne créée', CAMPAIGN_UPDATED: 'Campagne modifiée', CAMPAIGN_SUBMITTED: 'Campagne soumise', CAMPAIGN_APPROVED: 'Campagne validée', CAMPAIGN_STARTED: 'Campagne lancée', CAMPAIGN_SUSPENDED: 'Campagne suspendue', CAMPAIGN_RESUMED: 'Campagne reprise',
  CAMPAIGN_CANCELLED: 'Campagne annulée', CAMPAIGN_COMPLETED: 'Campagne terminée', CAMPAIGN_TEST_SENT: 'Essai envoyé', TRANSIENT: 'Passager', QUOTA: 'Quota atteint', PERMANENT: 'Définitif', ANDROID: 'Android', IOS: 'iPhone', WEB: 'Web',
  // Journal de sécurité
  REGISTERED: 'Inscription', LOGIN_SUCCEEDED: 'Connexion', LOGIN_FAILED: 'Connexion refusée', ACCOUNT_LOCKED: 'Compte bloqué', LOGOUT: 'Déconnexion', LOGOUT_ALL: 'Déconnexion partout', REFRESH_TOKEN_REUSED: 'Session réutilisée, probablement volée',
  PASSWORD_CHANGED: 'Mot de passe changé', PASSWORD_CHANGE_FAILED: 'Changement de mot de passe refusé', PASSWORD_RESET_REQUESTED: 'Mot de passe oublié', PASSWORD_RESET: 'Mot de passe réinitialisé', OTP_FAILED: 'Code faux', EMAIL_CHANGE_REQUESTED: 'Changement d’e-mail demandé', EMAIL_VERIFIED: 'E-mail vérifié',
  PROFILE_UPDATED: 'Profil modifié', ROLE_ADDED: 'Rôle ajouté', STAFF_ROLE_GRANTED: 'Droits d’équipe donnés', STAFF_ROLE_REVOKED: 'Droits d’équipe retirés', MFA_ENABLED: 'Double authentification activée', MFA_DISABLED: 'Double authentification coupée', MFA_RESET: 'Double authentification réinitialisée', MFA_FAILED: 'Second code faux',
  PERSONAL_DATA_EXPORTED: 'Données personnelles exportées', ACCOUNT_DELETED: 'Compte supprimé', ACCOUNT_DEACTIVATED: 'Compte désactivé', ACCOUNT_REACTIVATED: 'Compte réactivé', ADMIN_ACTION_DENIED: 'Action refusée',
  KYC_DOCUMENT_UPLOADED: 'Pièce KYC envoyée', KYC_SUBMITTED: 'Dossier KYC envoyé', KYC_APPEALED: 'Recours KYC', KYC_DECISION: 'Décision KYC', KYC_DOCUMENT_VIEWED: 'Pièce KYC consultée', VEHICLE_DOCUMENT_VIEWED: 'Document de véhicule consulté', VEHICLE_MODERATED: 'Annonce modérée', VEHICLE_PURGED: 'Véhicule purgé',
  BOOKING_ADMIN_ACTION: 'Action sur une réservation', CONVERSATION_STAFF_ACCESS: 'Conversation lue par l’équipe', PAYMENT_SIMULATED: 'Paiement simulé', PAYMENT_ANOMALY: 'Anomalie de paiement', PAYMENT_WEBHOOK_REJECTED: 'Avis de paiement rejeté', PAYMENT_ADMIN_ACTION: 'Action sur un paiement',
  PAYOUT_ACCOUNT_CHANGED: 'Compte de versement changé', PAYOUT_ACCOUNT_CHANGE_FAILED: 'Changement de compte de versement refusé', CONTRACT_SIGNED: 'Contrat signé', CONTRACT_SIGNATURE_FAILED: 'Signature de contrat échouée', CONTRACT_REFUSED: 'Contrat refusé', CONTRACT_ACCESS_DENIED: 'Accès au contrat refusé',
  CONTRACT_STAFF_ACCESS: 'Contrat lu par l’équipe', CONTRACT_ADMIN_ACTION: 'Action sur un contrat', CONTRACT_INTEGRITY_ANOMALY: 'Contrat altéré', CONTRACT_PROOF_EXPORTED: 'Preuve de contrat exportée', CONTRACT_GENERATION_FAILED: 'Génération de contrat échouée', CONTRACT_ARCHIVING_FAILED: 'Archivage de contrat échoué', CONTRACT_TEMPLATE_CHANGED: 'Modèle de contrat changé',
};
