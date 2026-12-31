# MFC-16 · Paramètres et configuration

Les réglages ci-dessous se changent sans redéploiement. Les autres se changent dans `api/src/settings/settings.service.ts`.

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/config` | public | Fonctions ouvertes, villes, marques et modèles, catégories |
| GET | `/admin/settings` | équipe | Tous les réglages |
| PATCH | `/admin/settings/:key` `{ value, applyAt?, reason? }` | admin | Change tout de suite ou à la date `applyAt` |
| POST | `/admin/settings/:key/restore` `{ changeId?, reason? }` | admin | Revient à une version, ou à la valeur livrée sans `changeId` |
| GET | `/admin/settings/:key/history` | équipe | 50 derniers changements |
| GET · DELETE | `/admin/settings/schedules`, `/admin/settings/schedules/:id` | admin | Changements prévus, annulation |
| GET | `/admin/settings/export` | admin | Toute la configuration |

- Un réglage **critique** demande l'accord d'un second administrateur : la réponse porte alors `approval: { id }` et la valeur ne change pas encore.
- `404 SETTING_NOT_FOUND`, `422 SETTING_INVALID` (hors bornes, ou minimum au-dessus du maximum), `409 SETTING_IN_USE` (catégorie encore portée par un véhicule), `403 FEATURE_DISABLED` (fonction fermée).
- Effet immédiat sur l'instance qui reçoit le changement, en 30 secondes au plus sur les autres. L'historique est en ajout seul.

| Clé | Libellé | Défaut | Valeurs |
|---|---|---|---|
| `features.walletTopUps` | Fonction : rechargement du wallet | oui | oui / non |
| `features.referrals` | Fonction : parrainage et coupons | oui | oui / non |
| `features.messaging` | Fonction : messagerie | oui | oui / non |
| `features.promoCodes` | Fonction : codes promo des propriétaires | oui | oui / non |
| `features.fleet` | Fonction : gestionnaires de flotte | oui | oui / non |
| `features.companies` | Fonction : comptes entreprise | oui | oui / non |
| `features.trackers` | Fonction : traceurs GPS | oui | oui / non |
| `features.recommendations` | Fonction : recommandations | oui | oui / non |
| `features.assistant` | Fonction : assistant, résumés et traductions | oui | oui / non |
| `features.aiReviewCheck` | Fonction : contrôle automatique des avis | oui | oui / non |
| `features.cardPayments` | Fonction : paiement par carte bancaire | non | oui / non |
| `features.bankPayouts` | Fonction : versement par virement bancaire | oui | oui / non |
| `features.englishContracts` | Fonction : contrats en anglais | oui | oui / non |
| `catalog.cities` | Villes proposées | voir `settings.service.ts` | liste |
| `catalog.models` | Marques et modèles proposés | voir `settings.service.ts` | marques et modèles |
| `vehicles.categories` | Catégories de véhicules | voir `settings.service.ts` | liste |
| `vehicles.equipmentCatalog` | Équipements | voir `settings.service.ts` | marques et modèles |
| `vehicles.optionCatalog` | Options de location | voir `settings.service.ts` | marques et modèles |
| `vehicles.allowedCountries` | Pays où un véhicule peut être loué | voir `settings.service.ts` | liste |
| `auth.allowedPhoneCountries` | Pays des numéros de téléphone acceptés | voir `settings.service.ts` | liste |
| `payments.mobileMoneyOperators` | Opérateurs Mobile Money (**critique**) | voir `settings.service.ts` | liste |
| `bookings.cancellationPolicies` | Paliers de remboursement par politique d’annulation (**critique**) | voir `settings.service.ts` | paliers |
| `bookings.ownerCancellationPenaltyPercent` | Pénalité du propriétaire qui annule | 0 % | 0 à 100 |
| `bookings.ownerResponseHours` | Délai de réponse du propriétaire | 2 h | 1 à 72 |
| `bookings.minLeadMinutes` | Délai minimum entre la demande et le départ | 60 min | 0 à 1 440 |
| `bookings.disputeWindowHours` | Délai de contestation après le retour | 48 h | 1 à 336 |
| `bookings.lateReturnGraceMinutes` | Tolérance de retard au retour | 30 min | 0 à 240 |
| `contracts.shareLinkHours` | Durée d’un lien de partage de contrat | 72 h | 1 à 720 |
| `inspections.fuelFeePerQuarter` | Carburant manquant, par quart de réservoir | 6 000 FCFA | 0 à 100 000 |
| `inspections.lateReturnHourlyPercent` | Retard, par heure, en part du prix du jour | 10 % | 0 à 100 |
| `vehicles.minDailyPrice` | Prix par jour minimum | 5 000 FCFA | 1 à 1 000 000 |
| `vehicles.maxDailyPrice` | Prix par jour maximum | 500 000 FCFA | 1 à 5 000 000 |
| `vehicles.maxDepositAmount` | Caution maximum | 1 000 000 FCFA | 1 à 10 000 000 |
| `vehicles.minPhotos` | Photos exigées pour publier | 5 | 1 à 20 |
| `auth.passwordMinLength` | Longueur minimale du mot de passe | 10 caractères | 8 à 64 |
| `auth.maxLoginFailures` | Échecs de connexion avant verrouillage | 5 | 3 à 20 |
| `auth.lockMinutes` | Durée du verrouillage | 15 min | 1 à 1 440 |
| `auth.accessTokenMinutes` | Durée du jeton d’accès | 15 min | 5 à 60 |
| `auth.refreshTokenDays` | Durée d’une session sans activité | 30 jours | 1 à 90 |
| `kyc.reviewSlaHours` | Délai d’examen d’un dossier KYC | 24 h | 1 à 240 |
| `kyc.maxRejectionsBeforeFinal` | Refus KYC avant refus définitif | 3 | 1 à 10 |
| `kyc.expiryReminderDays` | Rappel avant l’expiration d’une pièce | 30 jours | 1 à 90 |
| `reviews.windowDays` | Délai pour laisser un avis | 14 jours | 1 à 90 |
| `notifications.campaignApprovalThreshold` | Campagne : destinataires au-delà desquels un second membre valide | 100 | 0 à 100 000 |
| `recommendations.count` | Véhicules recommandés affichés | 10 | 1 à 30 |
| `payments.commissionPercent` | Commission prélevée sur la part du propriétaire (**critique**) | 25 % | 0 à 100 |
| `payments.payoutDelayHours` | Délai de versement au propriétaire après le retour du véhicule | 0 h | 0 à 720 |
| `payments.minPayoutAmount` | Montant minimum d’un versement au propriétaire | 1 FCFA | 1 à 1 000 000 |
| `payments.payoutIntervalHours` | Délai minimum entre deux versements au même propriétaire (0 : dès que possible) | 0 h | 0 à 720 |
| `payments.refundApprovalThreshold` | Remboursement exceptionnel : montant au-delà duquel une seconde personne valide (**critique**) | 0 FCFA | 0 à 1 000 000 |
| `payments.autoSendReceipts` | Envoyer les reçus et factures par e-mail dès leur émission (1 : oui, 0 : non) | 0 | 0 à 1 |
| `wallet.minTopUpAmount` | Wallet : rechargement minimum | 500 FCFA | 1 à 1 000 000 |
| `wallet.maxTopUpAmount` | Wallet : rechargement maximum | 500 000 FCFA | 1 à 2 000 000 |
| `wallet.maxBalance` | Wallet : solde maximum autorisé par un rechargement (**critique**) | 2 000 000 FCFA | 1 à 10 000 000 |
| `wallet.minWithdrawalAmount` | Wallet : retrait minimum | 500 FCFA | 1 à 1 000 000 |
| `wallet.maxWithdrawalPerDay` | Wallet : total des retraits sur 24 heures (0 : retraits bloqués) | 500 000 FCFA | 0 à 10 000 000 |
| `wallet.creditValidityDays` | Avoirs : durée de validité par défaut | 365 jours | 1 à 1 825 |
| `messaging.openDaysAfterEnd` | Messagerie : jours pour encore écrire après la fin d’une location | 30 j | 0 à 365 |
| `referrals.referrerReward` | Parrainage : avoir du parrain | 5 000 FCFA | 0 à 100 000 |
| `referrals.refereeReward` | Parrainage : avoir du filleul | 2 000 FCFA | 0 à 100 000 |
| `referrals.rewardValidityDays` | Parrainage : durée de validité des avoirs | 180 jours | 1 à 1 825 |
| `referrals.claimDays` | Parrainage : délai pour saisir un code après l’inscription | 30 jours | 1 à 365 |
| `referrals.expiryDays` | Parrainage : délai pour terminer une première location | 180 jours | 1 à 730 |
| `referrals.maxRewardsPerYear` | Parrainage : récompenses par parrain et par an | 20 | 0 à 1 000 |
| `risk.unusualAmount` | Risque : montant inhabituel pour une seule opération | 1 000 000 FCFA | 1 à 10 000 000 |
| `risk.dailyAmount` | Risque : total inhabituel sur 24 heures | 2 000 000 FCFA | 1 à 50 000 000 |
| `risk.failedPaymentsPerDay` | Risque : paiements refusés sur 24 heures | 5 | 1 à 100 |
| `risk.newAccountDays` | Risque : compte considéré comme neuf | 7 jours | 0 à 365 |
| `risk.sharedIpAccounts` | Risque : comptes connectés depuis la même adresse | 10 | 2 à 1 000 |
| `risk.sharedDeviceAccounts` | Risque : comptes connectés depuis le même appareil et la même adresse | 5 | 2 à 1 000 |
| `risk.fastWithdrawalHours` | Risque : retrait trop proche d’un rechargement | 24 h | 0 à 720 |
| `risk.alertScore` | Risque : score qui ouvre une alerte | 40 /100 | 1 à 100 |
| `risk.blockScore` | Risque : score qui bloque l’opération (**critique**) | 80 /100 | 1 à 100 |
| `risk.clearanceHours` | Risque : durée sans blocage après un faux positif | 24 h | 1 à 720 |
| `vehicles.halfDayMaxHours` | Durée maximale d’une demi-journée | 6 h | 1 à 12 |
| `vehicles.maxDeliveryRadiusKm` | Rayon maximal de livraison | 50 km | 1 à 500 |
| `vehicles.maxDeliveryFee` | Frais maximaux de livraison | 50 000 FCFA | 0 à 1 000 000 |
| `staff.inactiveDays` | Équipe : jours sans activité avant de perdre ses droits (0 : jamais) | 90 jours | 0 à 730 |
| `bookings.paymentDeadlineMinutes` | Délai laissé au locataire pour payer après l’accord du propriétaire | 60 min | 5 à 1 440 |
| `vehicles.minDepositAmount` | Caution minimum demandée pour publier un véhicule | 5 000 FCFA | 1 à 1 000 000 |
| `messaging.voiceMaxSeconds` | Messagerie : durée d’un message vocal | 120 s | 10 à 600 |
| `assistant.maxPerHour` | Assistant : demandes par personne et par heure | 30 | 1 à 500 |
| `retention.messageYears` | Messages : conservation après la fin de la location (**critique**) | 3 ans | 1 à 30 |
| `retention.reviewYears` | Avis : conservation du texte (**critique**) | 5 ans | 1 à 30 |
| `retention.kycYears` | Pièces d’identité : conservation après suppression du compte (**critique**) | 5 ans | 1 à 30 |
| `inspections.retentionYears` | États des lieux : conservation des photos (**critique**) | 10 ans | 1 à 30 |
| `reviews.founderLaunchDate` | Hôte fondateur : date de lancement | aucune | date |
| `reviews.founderWindowDays` | Hôte fondateur : jours après le lancement | 180 | jours |
| `risk.unusualAmountByCountry`, `risk.dailyAmountByCountry` | Risque : seuils propres à un pays | aucun | pays et montant |
