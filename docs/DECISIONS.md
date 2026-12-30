# Décisions

Registre des arbitrages. Une entrée datée prime sur le cahier des charges, le Figma et le PRD.
Format : une entrée par sujet, jamais supprimée. Pour changer d'avis, ajouter une entrée qui remplace l'ancienne.

## À trancher

Chacune de ces questions bloque une partie du code. Remplir « Décision » et la date pour la fermer.

### D-004 · Ville de lancement

- **Contexte** : README : Dakar ou Abidjan. Cahier : « Bénin puis l'UEMOA », principe directeur « adaptation au contexte béninois ». Le README est donc le seul à viser Dakar ou Abidjan. Figma : Cotonou (+229, numéro à 10 chiffres commençant par 01, exemples de quartiers béninois).
- **Impact** : validation des numéros, opérateurs Mobile Money prioritaires (Wave n'est pas disponible au Bénin selon le README lui-même : SN et CI), documents KYC acceptés, jeu de données de démo.
- **Décision** : cotonou
- **Date** : 30/12/2026

### D-005 · Source de vérité en cas de conflit Figma / cahier des charges

- **Contexte** : le cahier fait foi sur le fonctionnel, le Figma sur le visuel. Les points D-001 à D-004 sont à la frontière des deux, et le cahier ne cite pas le nom Wayicar (D-006).
- **Décision proposée** : le cahier gagne sur le fonctionnel, le Figma sur le visuel, et tout conflit se tranche ici avant de coder.
- **Décision** : cahier des charges
- **Date** : 30/12/2026

### D-006 · Nom du produit : Wazemi ou Wayicar

- **Contexte** : les 115 fichiers du cahier parlent de « Wazemi » (97 fichiers le citent), aucun ne cite « Wayicar ». Le Figma, le README et le dossier du projet s'appellent Wayicar. Le périmètre (location P2P et B2P, Bénin, KYC, Mobile Money) est le même.
- **Hypothèse non vérifiée** : Wayicar est le nouveau nom de Wazemi. Si c'est faux, le cahier décrit un autre produit et ne peut pas « faire foi » ici.
- **Impact** : nom dans le code, les packages, les textes d'interface, le dépôt de marque (le Figma note « à déposer à l'OAPI »).
- **Décision** : Wayicar
- **Date** : 30/12/2026

### D-007 · Agrégateur de paiement

- **Contexte** : le README impose FedaPay. Le cahier ne l'impose pas : il demande une « architecture compatible avec plusieurs PSP » et cite FedaPay, Stripe, Paystack comme exemples (MFC-06A, MFC-06). FedaPay n'y apparaît pas. Opérateurs cités par le cahier : MTN, Moov.
- **Impact** : intégration paiement, remboursements, virements propriétaires, pré-autorisation de caution (tous les PSP ne la supportent pas de la même façon).
- **Proposition** : une interface `PaymentProvider` dans le backend, FedaPay comme première implémentation si tu le gardes. À vérifier avant de s'engager : support réel de la pré-autorisation de caution et des virements sur Mobile Money.
- **Décision** : rinalement kkiapay
- **Date** : 30/12/2026

### D-008 · Périmètre du MVP

- **Contexte** : README et cahier ne découpent pas les phases de la même façon.
  - Cahier, MVP : contrat numérique, états des lieux photo horodatés, réservation standard et instantanée, caution, avis et badges, support et litiges.
  - Cahier, phase 2 : suggestion de prix, livraison, multi-véhicules, wallet, parrainage, location à la demi-journée.
  - README, phase 1 : livraison et demi-journée présentées comme standard, pas de contrat électronique, pas de réservation instantanée.
- **Impact** : le volume de travail du MVP. Le cahier a 16 modules, dont contrats, wallet, AML, administration et reporting. Le plan de 10 semaines du README ne le couvre pas.
- **Décision** : on veut plus de mvp et on doit tout mettre dedans aujourd'hui on peut
- **Date** : 30/12/2026

### D-012 · Qui valide ou refuse un KYC

- **Contexte** : MFC-02 §8 réserve l'approbation et le refus à l'administrateur. `02_Modules_Fonctionnels` et WF-30 donnent ce droit à un « Opérateur / Agent KYC ».
- **Implémenté en attendant** : MFC-02 (admin seul ; le support consulte et demande des compléments).
- **Proposition** : rôle `KYC_AGENT` avec approuver, refuser, demander un complément ; suspension et révocation réservées à l'admin.
- **Décision** : l'admin

### D-013 · Pièces exigées selon le rôle

- **Contexte** : WF-05 demande au propriétaire la pièce d'identité et les coordonnées de versement ; MFC-02C et §1.3 impliquent un selfie pour tous.
- **Implémenté en attendant** : conducteur = identité + permis + selfie ; propriétaire = identité + selfie. Un propriétaire vérifié qui devient conducteur n'a pas de transition pour ajouter son permis.
- **Proposition** : autoriser `VERIFIED` → revue pour une pièce supplémentaire.
- **Décision** : tout est dans les fichiers ils sont complet

### D-014 · Valeurs par défaut du KYC

- **Contexte** : le cahier ne chiffre pas ces seuils. Valeurs posées dans `DEFAULT_SETTINGS` (`kyc.*`) : 3 refus avant refus définitif, 1 recours sous 30 jours, verrouillage selfie après 3 échecs pendant 24 h, rappel d'expiration à 30 jours, délai de revue 24 h.
- **Décision** : comme dans le fichier

### D-015 · Le propriétaire peut-il mettre une annonce en pause ?

- **Contexte** : WF-07 et `02_Modules_Fonctionnels` disent oui ; MFC-03 §9 et MFC-03G §9 disent non.
- **Implémenté en attendant** : pas de pause ; le propriétaire bloque son calendrier.
- **Proposition** : le propriétaire peut dépublier (retour en brouillon).
- **Décision** : oui

### D-016 · Qui publie après validation ?

- **Contexte** : MFC-03 §9 et MFC-03A laissent le propriétaire publier après validation ; MFC-03G, MFC-03 §5 et `02_Modules` publient dès l'approbation.
- **Implémenté en attendant** : publication directe à l'approbation.
- **Décision** : oui l'implementation est bon

### D-017 · Rôle de modérateur

- **Contexte** : MFC-03G cite un « Modérateur », rôle inexistant ailleurs.
- **Implémenté en attendant** : l'admin décide, le support peut seulement suspendre.
- **Proposition** : rôle `MODERATOR`, à trancher avec D-012.
- **Décision** : l'admin et le support suffisent pour le moment

### D-018 · Valeurs par défaut des véhicules

- **Contexte** : non chiffrées par le cahier. Posées dans `DEFAULT_SETTINGS` (`vehicles.*`) : 5 à 20 photos de 8 Mo maximum, prix journalier entre 5 000 et 500 000 FCFA, remises plafonnées à 50 %, remise mensuelle dès 30 jours, documents obligatoires carte grise + assurance, rappel d'expiration à 30 jours, conservation 10 ans, calendrier sur 365 jours, description de 30 caractères minimum. Remise longue durée appliquée après la promotion ; un jour de location = chaque tranche de 24 h entamée.
- **Décision** : oui c'est bon tel que proposer dans le contexte

### D-019 · Précision de la position publique des véhicules

- **Contexte** : MFC-04D §6 autorise une position « approximative » sans fixer de précision.
- **Implémenté en attendant** : position arrondie sur une grille d'environ 1,1 km (`search.publicLocationGridDegrees` = 0,01°). Rayon, zone de carte, distance et tri utilisent cette position, pour qu'on ne puisse pas retrouver l'adresse en faisant varier le rayon.
- **Décision** : 100m max

### D-020 · Délai de paiement après l'accord du propriétaire

- **Contexte** : D-002 impose un délai configurable sans le chiffrer ; le cahier non plus.
- **Implémenté en attendant** : 60 min après l'accord (`bookings.paymentDeadlineMinutes`), jamais au-delà du début de la location.
- **Décision** : configurable 

### D-021 · Qui paie la commission, et barème d'annulation

- **Contexte** : MFC-03E range des « frais de service » dans le prix payé par le locataire ; WF-24/33 et le README décrivent une commission prélevée sur le propriétaire. Le cahier ne chiffre pas les paliers d'annulation.
- **Implémenté en attendant** : commission 25 % prélevée sur le versement au propriétaire, frais locataire 0 %, les deux en paramètres. Politique par défaut MODÉRÉE. FLEXIBLE : 100 % remboursé jusqu'à 24 h avant. MODÉRÉE : 100 % jusqu'à 5 jours, 50 % jusqu'à 24 h. STRICTE : 100 % jusqu'à 14 jours, 50 % jusqu'à 7 jours. Frais de service du locataire conservés s'il annule ; pénalité propriétaire 0.
- **Décision** : le loueur

### D-022 · Bornes et obligation de la caution

- **Contexte** : D-001 fixe une caution par véhicule sans bornes ni obligation.
- **Implémenté en attendant** : 0 à 1 000 000 FCFA, caution facultative à la publication, restituée 48 h après le check-out.
- **Question** : une caution est-elle obligatoire pour publier un véhicule ?
- **Décision** : la caution est pour la location et c'est obligatoire

### D-023 · Une demande en attente bloque-t-elle le créneau ?

- **Contexte** : MFC-05 §11 et WF-11 : une réservation valide bloque le créneau immédiatement. RG-BOOK-01/03 : blocage définitif au paiement.
- **Implémenté en attendant** : une demande en attente (propriétaire ou paiement) bloque le créneau, premier arrivé premier servi ; le blocage tombe à l'expiration.
- **Décision** : oui bloquer le creneau

### D-024 · Litiges : MVP ou phase 2

- **Contexte** : MFC-05H se classe en phase 2 ; §1.3 range « Support et litiges » dans le MVP.
- **Implémenté en attendant** : ouverture d'un litige côté réservation (48 h après le check-out ou dommage déclaré), gel de la caution, résolution admin du montant retenu. Dossier complet renvoyé au MFC-11.
- **Décision** : plus de mvp on fait tout on a les moyen avec l'IA

### D-025 · Qui tranche un litige

- **Contexte** : MFC-05H §9 et MFC-11 citent le support et l'admin.
- **Implémenté en attendant** : support et admin peuvent trancher.
- **Décision** : oui

### D-026 · Valeurs par défaut des réservations

- **Contexte** : non chiffrées par le cahier. Posées dans `DEFAULT_SETTINGS` (`bookings.*`) : réservation au moins 1 h avant le début, modification jusqu'à 24 h avant, check-in ouvert 12 h avant, rappel 2 h avant, tolérance de retour 30 min.
- **Décision** : oui

### D-027 · Délai de versement au propriétaire

- **Contexte** : WF-24 vise un versement sous 24 h ; la fenêtre de contestation d'une réservation est de 48 h (MFC-05H).
- **Implémenté en attendant** : revenu de location versé 24 h après le check-out ; une retenue de caution est versée après la résolution du litige.
- **Décision** : pour le delai on doit se fier au delai de l'integration de paiement

### D-028 · Capacités exigées du prestataire de paiement (suite de D-007)

- **Contexte** : le code suppose un remboursement vers le payeur (natif ou par transfert), des versements Mobile Money et des webhooks signés. À vérifier chez le PSP retenu avant de l'intégrer.
- **Décision** : c'est au cas par cas

### D-029 · Fréquence et seuil des versements

- **Implémenté en attendant** : un versement net par propriétaire à chaque balayage (5 min), à partir de 1 FCFA.
- **Décision** : ca doit etre configurable car ca evolue selon la confiance tout ca

### D-030 · Opérateurs Mobile Money proposés

- **Contexte** : le cahier cite MTN et Moov. Wave et Orange dépendent du pays de lancement (D-004).
- **Implémenté en attendant** : MTN et Moov.
- **Décision** : on n'a pas besoin de les faire une a une on utilise le sdk comme ca c'est simple

### D-031 · Double validation des remboursements exceptionnels

- **Contexte** : `02_Modules_Fonctionnels` §6 recommande un double contrôle.
- **Implémenté en attendant** : une seule validation (support ou admin), journalisée.
- **Décision** : oui

### D-032 · Mentions fiscales, factures et reçus PDF

- **Contexte** : il faut la raison sociale, l'IFU, le RCCM et le régime de TVA de l'émetteur.
- **Implémenté en attendant** : reçus JSON numérotés sans trou par année (`RP-`, `RR-`, `JV-`), pas de PDF ni de facture.
- **Décision** : te proccupe pas de ca

### D-033 · Échec d'un versement

- **Implémenté en attendant** : pas de nouvel essai automatique tant que le propriétaire n'a pas changé ses coordonnées ; l'admin peut relancer.
- **Décision** : Mettre en place un retry strategie

### D-034 · Qui supporte les frais Mobile Money

- **Contexte** : le cahier ne le dit pas. Non modélisés aujourd'hui.
- **Décision** : le loueur et apres celui a qui on veut reverser l'argent

### D-035 · Commission sur la caution retenue

- **Implémenté en attendant** : aucune, le propriétaire reçoit 100 % de la retenue.
- **Décision** : non le loueur recois la totalité 

### D-036 · Payer depuis le numéro d'un tiers

- **Contexte** : WF-13 l'autorise. Rien ne vérifie que le payeur possède ce numéro : risque de fraude (paiement avec un compte Mobile Money volé).
- **Implémenté en attendant** : autorisé, numéro masqué et journalisé.
- **Décision** : il y a pas de sujet

### D-037 · Contenu juridique des modèles de contrat

- **Contexte** : aucun texte juridique n'est fourni. Le modèle par défaut, publié tant qu'aucun autre ne l'est, est marqué « à faire valider par un juriste ». Il ne reprend que les données et règles déjà appliquées par la plateforme.
- **À faire** : validation par un juriste (droit OHADA, Bénin), puis publication d'un modèle via `/admin/contract-templates`.
- **Décision** : _à renseigner_

### D-038 · Délais de signature du contrat

- **Implémenté en attendant** (`contracts.*`) : signature avant le départ + 6 h ; avenant signé pendant la location sous 48 h ; fenêtre minimale 2 h ; rappel 12 h avant l'échéance.
- **Décision** : _à confirmer_

### D-039 · Niveau de signature électronique

- **Implémenté en attendant** : signature simple (session connectée, code SMS lié au document, consentement, empreinte SHA-256 de la version lue, heure serveur).
- **Proposition** : prestataire de signature avancée et horodatage externe en phase 2.
- **Décision** : _à renseigner_

### D-040 · Durée de conservation des contrats

- **Implémenté en attendant** : 10 ans, date de fin calculée à l'archivage ; ni suppression ni anonymisation en fin de durée.
- **Décision** : _à renseigner_

### D-041 · Refus ou expiration de la signature

- **Implémenté en attendant** : la réservation reste confirmée, le départ est bloqué et le support reprend le dossier, y compris pour un avenant déjà payé.
- **Décision** : _à renseigner_

### D-042 · Format d'archivage PDF/A

- **Implémenté en attendant** : PDF reproductible (pdf-lib), sans police incorporée ni métadonnées XMP : pas conforme PDF/A.
- **Décision** : _à renseigner_

### D-043 · Rôle « Juridique » et validation des modèles

- **Implémenté en attendant** : l'admin fait passer un modèle de brouillon à revue puis publié, sans double validation.
- **Décision** : _à renseigner_

### D-044 · Clôture d'une anomalie d'intégrité

- **Implémenté en attendant** : un fichier dont l'empreinte ne correspond plus est refusé (`CONTRACT_INTEGRITY_ANOMALY`) et bloque le départ ; aucune procédure de clôture.
- **Décision** : _à renseigner_

### D-045 · Données d'identité dans le contrat

- **Implémenté en attendant** : nom vérifié et 4 derniers caractères des pièces, sans adresse ni date de naissance. À valider au regard de l'APDP.
- **Décision** : _à renseigner_

### D-046 · Contrat numérique au MVP (sous-question de D-008)

- **Contexte** : le cahier le met au MVP, le README ne le prévoit pas. MFC-07 est implémenté.
- **Décision** : _à confirmer_

### D-047 · Code d'erreur d'une anomalie d'intégrité au départ

- **Implémenté en attendant** : le check-in répond `409 CONTRACT_NOT_SIGNED`, comme pour un contrat non signé.
- **Proposition** : un code distinct `CONTRACT_INTEGRITY_ANOMALY`, pour que le support soit alerté et que l'app affiche le bon message.
- **Décision** : _à renseigner_

### D-048 · Libellés des opérateurs Mobile Money

- **Implémenté en attendant** : codes configurables (`payments.mobileMoneyOperators`), libellés fixés dans le code. À reprendre avec D-030 et MFC-16.
- **Décision** : _à renseigner_

### D-049 · Durées et portée de l'idempotence

- **Implémenté en attendant** : en-tête `Idempotency-Key` mémorisé 24 h, verrou de 120 s, sur la création de véhicule, les uploads de photos et de pièces KYC, et la création de réservation.
- **Question** : l'étendre aux autres créations (documents de véhicule, demandes de modification) ?
- **Décision** : _à confirmer_

### D-050 · Consulter une photo refusée

- **Contexte** : une photo refusée ou retirée quitte le dossier public pour le stockage privé chiffré ; l'admin ne peut plus la voir.
- **Proposition** : une route admin authentifiée de consultation.
- **Décision** : _à renseigner_

### D-051 · Alerter à chaque demande de code de versement

- **Contexte** : changer les coordonnées de versement exige maintenant un code SMS envoyé au numéro vérifié. Un SMS ou e-mail d'alerte à chaque demande de code, même sans changement, avertirait le titulaire d'une session détournée.
- **Décision** : _à renseigner_

### D-052 · Photos obligatoires d'un état des lieux

- **Contexte** : MFC-08A/B parlent de « photos obligatoires » sans les lister. Le Figma (écran 17) en montre 8.
- **Implémenté en attendant** : 8 zones obligatoires au départ comme au retour (avant, arrière, côté gauche, côté droit, avant droit, arrière gauche, intérieur, compteur), paramètre `inspections.requiredZones`. Vidéos et photos libres en complément, facultatives.
- **Décision** : _à confirmer_

### D-053 · Frais de carburant manquant

- **Contexte** : MFC-08E cite « carburant ou batterie » parmi les dommages, sans barème. Le Figma (écran 26) facture 12 000 FCFA pour un demi-réservoir manquant.
- **Implémenté en attendant** : niveau saisi par quart (vide, ¼, ½, ¾, plein). Chaque quart manquant au retour coûte `inspections.fuelFeePerQuarter`, soit 6 000 FCFA par défaut. Un niveau plus haut au retour ne donne rien au locataire.
- **Décision** : _à renseigner_

### D-054 · Frais de retard de restitution

- **Contexte** : le cahier cite le retard parmi les motifs de litige (MFC-05H, catégories de support) sans barème. Le Figma ne montre pas de frais de retard.
- **Implémenté en attendant** : tolérance de `bookings.lateReturnGraceMinutes` (30 min). Au-delà, chaque heure entamée coûte `inspections.lateReturnHourlyPercent` (10 %) du prix journalier moyen de la location, plafonné à un prix journalier par tranche de 24 h. Le retour est l'heure de la première signature de l'état des lieux de retour.
- **Décision** : _à renseigner_

### D-055 · Frais supérieurs à la caution

- **Contexte** : le cahier prévoit la retenue sur caution (MFC-08E, RG-PAY-05), pas le cas où les frais la dépassent.
- **Implémenté en attendant** : la retenue est plafonnée à la caution. Le reste dû est enregistré (`outstandingAmount`) et signalé au support, sans encaissement automatique (Mobile Money ne permet pas de prélever sans action du payeur). Sans caution, tout le montant est « reste dû ».
- **Décision** : _à renseigner_

### D-056 · Réponse du locataire aux frais et dommages du retour

- **Contexte** : le Figma (écrans 26 et 27) fait valider les frais par le locataire, avec un délai : « Sans réponse, la retenue sera appliquée ». Médiation Wayicar sous 72 h en cas de contestation.
- **Implémenté en attendant** : délai de réponse `inspections.claimResponseHours` (48 h, comme le délai de contestation). Accepter applique la retenue. Contester ouvre un litige (MFC-05H, caution gelée). Sans réponse, la retenue s'applique à l'échéance. La caution n'est pas restituée tant qu'une demande attend une réponse.
- **Décision** : _à confirmer_

### D-057 · Mode hors ligne des états des lieux

- **Conflit** : MFC-08A, 08B et 08C classent le mode hors ligne en phase 2. `02_Modules_Fonctionnels` §8, WF-17 et WF-23 le mettent au MVP (« stockage local puis synchronisation différée »).
- **Implémenté en attendant** : brouillon gardé sur le téléphone et photos mises en file d'attente, envoyées dès le retour du réseau (règle « Réseau » du `CLAUDE.md`). La signature exige le réseau, car elle doit être horodatée par le serveur.
- **Décision** : _à confirmer_

### D-058 · Canaux d'une notification selon sa priorité

- **Contexte** : MFC-09A §7 donne quatre priorités, MFC-09C §4 l'usage de chaque canal (push en temps réel, e-mail pour les confirmations, SMS pour l'OTP et les alertes critiques). Le cahier ne dit pas quels canaux une priorité déclenche. Chaque SMS est payant.
- **Implémenté en attendant** : le centre de notifications reçoit tout, toujours. Hors application :
  - critique : push, SMS et e-mail, même contre les préférences (MFC-09 §6) ;
  - élevée : push, SMS et e-mail, selon les préférences ;
  - normale : push et e-mail ;
  - faible : push seul.
  Sans appareil enregistré, l'e-mail remplace le push. Une catégorie obligatoire garde au moins l'e-mail. Après un échec définitif, bascule push → SMS → e-mail (pas de SMS en dessous de « élevée »).
- **Décision** : _à confirmer_

### D-059 · Catégories de notification hors cahier

- **Contexte** : les catégories de MFC-09B §4 et 09D §4 ne couvrent ni les annonces de véhicules (MFC-03) ni les messages de service (bienvenue, campagnes administratives).
- **Implémenté en attendant** : catégorie « Annonces » (`VEHICLES`), réglable, et catégorie « Service » (`SERVICE`), obligatoire et absente de l'écran des préférences. Obligatoires (MFC-09B §2) : sécurité, contrats, paiements, service.
- **Décision** : _à confirmer_

### D-060 · Heures de silence

- **Contexte** : MFC-09B §6 et 09E RM-06 imposent les heures de silence et les fuseaux horaires, sauf urgence critique. Le profil n'a pas de fuseau.
- **Implémenté en attendant** : fuseau du pays du numéro (UEMOA, sans heure d'été). Push et SMS non critiques sont reportés à la fin de la plage ; l'e-mail part tout de suite, il ne réveille personne. Aucune plage par défaut.
- **Décision** : _à confirmer_

### D-061 · Fournisseurs push, SMS et e-mail

- **Contexte** : MFC-09C §6 veut des fournisseurs interchangeables. Aucun n'est choisi.
- **Implémenté en attendant** : interfaces `MessageSender` (SMS, e-mail) et `PushSender`, avec des transports « console » qui écrivent dans les journaux. La production refuse de démarrer avec `PUSH_SENDER=console`, comme avec `MESSAGE_SENDER=console`. Les accusés de réception arrivent par `POST /webhooks/notifications/receipts`, protégé par un secret partagé (`NOTIFICATIONS_WEBHOOK_SECRET`), en attendant le format signé du fournisseur retenu.
- **Décision (2026-11-12, push)** : Firebase Cloud Messaging pour Android et iOS (APNs relayé par FCM), projet Firebase `carpool-1da16`, applis `app.wayicar.wayicar`. Validé par Wilfried.
  - API : `PUSH_SENDER=fcm` et `FCM_SERVICE_ACCOUNT_FILE` (clé JSON du compte de service, hors du dépôt). Les jetons refusés par FCM sont oubliés ; une panne ou un quota FCM relance l'envoi.
  - Mobile : `firebase_core` 3.6.0 et `firebase_messaging` 15.1.3, épinglés avec `FirebaseCoreInternal` 11.4.0 et iOS 15 minimum, tant que Xcode reste en 15.2. Options générées par `scripts/firebase-options.sh` depuis `google-services.json` et `GoogleService-Info.plist`.
  - iOS : il faut encore une clé APNs (compte Apple Developer) déposée dans la console Firebase. Le simulateur avec Xcode 15.2 ne reçoit aucun jeton APNs, donc on teste le push sur un vrai iPhone.
- **Décision SMS et e-mail** : _à renseigner_ (quel agrégateur SMS ?)

### D-062 · WhatsApp : canal principal ou phase 2

- **Conflit** : le `CLAUDE.md` et le PRD font de WhatsApp Business le canal principal des notifications. MFC-09, 09B et 09C le classent en phase 2.
- **Implémenté en attendant** : pas de WhatsApp. Le canal s'ajoutera à `EXTERNAL_CHANNELS` et au routage de D-058 sans toucher les modules métier.
- **Décision** : _à trancher_

### D-063 · Durées de conservation des notifications

- **Contexte** : MFC-09D §6 et 09F §6 renvoient à « la politique de rétention », sans durée.
- **Implémenté en attendant** : 180 jours dans le centre de notifications (`notifications.inboxRetentionDays`), puis « Expirée ». Historique purgeable par l'administration après 730 jours (`notifications.historyRetentionDays`). Le journal d'audit des envois n'est jamais purgé.
- **Décision** : _à renseigner_ selon la réglementation

### D-064 · Campagnes au MVP

- **Contexte** : MFC-09E §15 met au MVP les messages administratifs, une segmentation simple, la planification et l'historique ; le marketing est en phase 2. Les rôles Marketing et Conformité de §10 n'existent pas.
- **Implémenté en attendant** :
  - Types : `ADMINISTRATIVE` (catégorie « Service », obligatoire, priorité normale) et `SECURITY` (administration seule, priorité critique, sans heures de silence).
  - Segments : rôle, ville, statut KYC. L'équipe interne n'est pas ciblée.
  - Le support crée et suspend. Au-delà de 100 destinataires (`notifications.campaignApprovalThreshold`), un administrateur autre que l'auteur valide.
  - Doublon (CMP-006) : même type, même texte et même segment dans les 24 h. L'auteur doit confirmer.
  - Suspension automatique quand au moins la moitié de 20 envois ou plus échoue.
- **Décision** : _à confirmer_

### D-065 · Statuts « Lu » et temps réel

- **Contexte** : MFC-09C §7 prévoit un statut « Lu » et MFC-09D le temps réel.
- **Implémenté en attendant** :
  - Pas de pixel de suivi dans les e-mails, par respect de la vie privée : un e-mail s'arrête à « Distribué », et seulement si le fournisseur l'accuse.
  - Un push passe à « Lu » quand l'utilisateur ouvre la notification dans l'application.
  - Temps réel par le push et par un rafraîchissement du compteur dans l'application, sans WebSocket au MVP.
- **Décision** : _à confirmer_

### D-066 · Plafonds anti-spam et longueur des messages

- **Contexte** : MFC-09E §12 demande une limitation des cadences, et le coût du SMS dépend de sa longueur. Le cahier ne donne aucun chiffre.
- **Implémenté en attendant** :
  - 30 SMS non critiques par utilisateur et par heure (`notifications.smsPerUserPerHour`). Au-delà, le SMS est noté « en échec », code `USER_RATE_LIMIT`, et la notification reste dans le centre.
  - SMS coupé à 320 caractères, environ 5 segments Unicode. Push coupé à 65 caractères pour le titre et 178 pour le texte. Texte d'une campagne limité à 1 000 caractères.
  - 10 appareils push par compte.
- **Décision** : _à confirmer_

### D-067 · Location clôturée et délai de dépôt d'un avis

- **Contexte** : RG-REV-01 réserve l'avis aux « locations clôturées » ; MFC-10A prévoit un délai configurable et une publication à son expiration, sans durée.
- **Implémenté en attendant** : clôturée = véhicule restitué (`COMPLETED`), y compris quand un litige est ouvert ensuite (`DISPUTED`). Deux brouillons sont créés à la restitution et les deux parties sont invitées. Délai de 14 jours après la restitution (`reviews.windowDays`), rappel 72 h avant la fin à qui n'a rien envoyé (`reviews.reminderBeforeHours`).
- **Décision** : _à confirmer_

### D-068 · Critères de notation et commentaire

- **Contexte** : MFC-10A §4 et 10B §4 listent sept critères, sans dire qui note quoi ni lesquels sont obligatoires.
- **Implémenté en attendant** : la note globale (1 à 5, entière) et un commentaire de 10 à 1 000 caractères sont obligatoires. Les critères sont facultatifs. Le locataire note ponctualité, communication, propreté, état du véhicule et conformité de l'annonce. Le propriétaire note ponctualité, communication, respect des conditions et propreté. La note du véhicule est la note globale des avis des locataires.
- **Décision** : _à confirmer_

### D-069 · Filtrage des contenus avant publication

- **Contexte** : MFC-10A §6 filtre les contenus interdits avant publication, MFC-10C §6 veut les signaler automatiquement. Le filtrage par IA relève de la phase 3.
- **Implémenté en attendant** : refus à l'envoi (422 `REVIEW_CONTENT_FORBIDDEN`) des injures d'une liste configurable (`reviews.blockedTerms`, sans accents ni casse), des numéros de téléphone (8 chiffres ou plus), des adresses e-mail et des liens. L'auteur corrige son texte ; rien n'est publié à moitié masqué. Une critique sévère passe (RG-REV-05).
- **Décision** : _à confirmer_ (compléter la liste avec les termes locaux)

### D-070 · Modification d'un avis et droit de réponse

- **Contexte** : RG-REV-03 et WF-27 permettent « une seule modification dans un délai limité » ; MFC-10C §6, une réponse modifiable pendant un délai configurable.
- **Implémenté en attendant** : une modification dans les 48 h après l'envoi (`reviews.editWindowHours`, `reviews.maxEdits`), versions précédentes au journal. Une seule réponse, par la personne notée, modifiable 48 h (`reviews.responseEditHours`). Le support ne répond pas à la place d'un utilisateur et ne modifie pas un avis : il le modère.
- **Décision** : _à confirmer_

### D-071 · Rôles de modération

- **Contexte** : MFC-10C §9 et 10D §9 prévoient un rôle Modérateur, absent des rôles de la plateforme. MFC-10C §9 donne à l'administrateur la suppression définitive, contraire à la traçabilité exigée par le même module.
- **Implémenté en attendant** : le support maintient, masque et demande des compléments. L'administration supprime (suppression logique), remet en ligne, sanctionne, lève une sanction et tranche les recours ; un recours est examiné par un autre administrateur que l'auteur de la décision. Pas de suppression définitive : elle relèvera de la politique de rétention (MFC-16).
- **Décision** : _à trancher_ (créer un rôle Modérateur ?)

### D-072 · Calcul de la réputation

- **Contexte** : MFC-10B §6 veut un calcul « traçable et explicable » et une pondération possible des avis récents.
- **Implémenté en attendant** : la note affichée est la moyenne simple des avis visibles (2 décimales). Un score pondéré (demi-vie de 180 jours, `reviews.recencyHalfLifeDays`) sert au statut. Un avis signalé compte jusqu'à la décision ; masqué ou supprimé, il sort du calcul. Chaque calcul enregistre la version de l'algorithme (`reviews.algorithmVersion`) ; chaque changement de note, de badges ou de statut entre dans l'historique.
- **Décision** : _à confirmer_

### D-073 · Badges et statuts de réputation

- **Contexte** : MFC-10B §7 et `02_Modules_Fonctionnels` §10 donnent des badges « à titre d'exemple ». « Hôte fondateur » dépend de la date de lancement (D-004).
- **Implémenté en attendant** (`reviews.badges`) :
  - Hôte vérifié : identité vérifiée et une location terminée.
  - Super Hôte : note d'au moins 4,8 sur 5 avis et 5 locations, aucune annulation du propriétaire sur 12 mois.
  - Réponse rapide : délai médian de réponse aux demandes de 2 h au plus, sur 5 réponses.
  - Conducteur fiable : identité vérifiée et note d'au moins 4,5 sur 3 avis.
  - Véhicule premium : note d'au moins 4,8 sur 5 avis.
  Aucun badge pendant une suspension. Statut « dégradé » sous 3 sur 5 (score pondéré, 3 avis au moins), « sous surveillance » tant qu'un dossier d'anomalie est ouvert. Pas d'« Hôte fondateur ».
- **Décision** : _à confirmer_

### D-074 · Catégorie de notification « Avis »

- **Contexte** : MFC-09B §4 n'a pas de catégorie pour les avis.
- **Implémenté en attendant** : catégorie `REVIEWS`, réglable. Invitations et publications en priorité normale, rappel en priorité faible, décisions de modération en priorité élevée. Une sanction passe en catégorie « Service », obligatoire.
- **Décision** : _à confirmer_

### D-075 · Signalements, recours et sanctions

- **Contexte** : MFC-10D §6 limite les contestations « selon une politique configurable » et prévoit des sanctions progressives, sans les détailler.
- **Implémenté en attendant** : un signalement par personne et par contenu ; les signalements d'un même contenu se regroupent dans un dossier, et le contenu reste visible jusqu'à la décision. Recours une fois, dans les 7 jours (`reviews.appealWindowDays`, `reviews.maxAppeals`) ; ensuite le dossier se clôt. Sanctions de l'auteur sur décision de l'administration : avertissement, puis interdiction de publier pendant 30 jours (`reviews.reviewBanDays`), puis transmission au support pour une éventuelle suspension du compte (MFC-13).
- **Décision** : _à confirmer_

### D-076 · Détection des anomalies de notation

- **Contexte** : MFC-10B §6 veut analyser les notes extrêmes ; le scoring et la détection de fraude avancés relèvent de la phase 3.
- **Implémenté en attendant** : trois règles simples à la publication. Une note extrême contredite par les critères (écart de 3 points). Trois notes extrêmes sur la même personne en 24 h. Un auteur qui ne donne que des 1 sur 5 avis ou plus. L'avis reste publié, un dossier automatique est ouvert pour le support.
- **Décision** : _à confirmer_

### D-077 · Dossier de litige unique et brouillon local

- **Contexte** : MFC-11A, 11C et 11D décrivent chacun leurs statuts (Brouillon, Ouvert, À qualifier, En instruction, Décision en attente…) pour un même dossier.
- **Implémenté en attendant** : un seul cycle de statuts : `OPEN`, `TO_QUALIFY`, `REJECTED`, `INVESTIGATING`, `AWAITING_INFO`, `MEDIATION`, `SUSPENDED`, `RECOMMENDED` (« décision en attente »), `DECISION_VALIDATED`, `APPEALED`, `PAYMENT_IN_PROGRESS`, `CLOSED`. Le brouillon reste sur le téléphone : un dossier n'existe côté serveur qu'une fois recevable. L'archivage (MFC-11E §7) est un second statut (`archiveStatus`).
- **Décision** : _à confirmer_

### D-078 · Recevabilité d'un litige

- **Contexte** : MFC-11A §6 laisse « les règles de la plateforme » fixer les litiges hors délai et §8 refuse un litige « déjà ouvert pour le même motif ».
- **Implémenté en attendant** : un litige s'ouvre sur une location restituée, dans les 48 h qui suivent le retour pour les parties (`bookings.disputeWindowHours`, comme MFC-05H), sans délai pour l'équipe tant que la caution est gelée. Un seul dossier actif par réservation ; un motif déjà traité ne se rouvre pas. Les annulations et non-présentations contestées passent par le support (MFC-05D) : la réservation n'est jamais restituée.
- **Décision** : _à confirmer_

### D-079 · Qualification, priorités et SLA

- **Contexte** : MFC-11A §6 veut des catégories et priorités configurables et un SLA qui démarre à la qualification ; MFC-11C §6 une escalade automatique ; le Figma (écran 27) affiche « Médiation Wayicar sous 72 h ».
- **Implémenté en attendant** : chaque catégorie a une gravité par défaut ; le montant réclamé la relève (50 000, 200 000, 1 000 000 FCFA). La priorité suit la gravité, un cran plus haut si le montant dépasse la caution. SLA par priorité : urgente 24 h, haute 48 h, normale 72 h, basse 120 h (`disputes.slaHours`). Fraude, comportement et « autre » attendent une qualification humaine. Au dépassement, escalade au niveau suivant, échéance repoussée de 24 h, administration et gestionnaire prévenus. Une suspension gèle le SLA.
- **Décision** : _à confirmer_

### D-080 · Preuves et pièces justificatives

- **Contexte** : MFC-11B fixe les types de preuves et le cycle En attente → Validée/Rejetée → Archivée, sans formats ni limites.
- **Implémenté en attendant** : photos JPEG, PNG, WebP (15 Mo), vidéos MP4 (60 Mo), documents PDF ou photo (10 Mo), 50 pièces par dossier, doublons refusés par empreinte SHA-256. Le contrat, les états des lieux et les paiements de la réservation sont rattachés d'office, déjà validés. Validation et rejet par l'équipe ; une pièce validée est immuable ; une pièce en attente ou rejetée se remplace par une nouvelle version. Suppression définitive du fichier par l'administration seulement.
- **Décision** : _à confirmer_

### D-081 · Messagerie du dossier

- **Contexte** : MFC-11C §3 demande une messagerie sécurisée ; rien sur sa taille.
- **Implémenté en attendant** : messages de 2 000 caractères, 200 par dossier, 20 par personne et par heure. L'équipe peut écrire des notes internes, invisibles des parties. L'empreinte de chaque message est inscrite au journal en ajout seul. La messagerie de réservation (écran 13d) n'existe pas encore côté API : ses captures se déposent comme pièce « capture de conversation ».
- **Décision** : _à confirmer_

### D-082 · Décision, exécution et accord amiable

- **Contexte** : MFC-11D impose des décisions motivées, exécutées « uniquement après validation » et immuables « hors procédure de recours », sans délai ni seuil.
- **Implémenté en attendant** : la recommandation fixe l'indemnisation due au propriétaire et le remboursement dû au locataire. La retenue est plafonnée à la caution, le reste dû est signalé au support (D-055) ; le remboursement est plafonné à la location encore remboursable. Au-delà de 200 000 FCFA (`disputes.fourEyesAmount`), la validation revient à une autre personne que l'auteur de la recommandation. Une décision s'exécute quand les deux parties l'acceptent, ou à la fin d'un délai de 72 h sans recours (`disputes.appealWindowHours`). Un accord amiable ne s'exécute que si les deux parties l'acceptent ; à défaut, la médiation reprend. Le rejet d'une contestation des frais du retour laisse ces frais dus.
- **Décision** : _à confirmer_

### D-083 · Recours sur une décision

- **Contexte** : MFC-11D §7 prévoit un statut « Recours » sans en fixer les règles.
- **Implémenté en attendant** : un recours par dossier, par l'une des parties, motivé, dans le délai de 72 h. Il est examiné par l'administration, par une autre personne que l'auteur de la décision : maintien, modification ou retour à l'instruction. Maintenue ou modifiée, la décision est définitive et s'exécute aussitôt. L'annulation d'une décision avant exécution est réservée à l'administration.
- **Décision** : _à confirmer_

### D-084 · Conservation, archivage et exports

- **Contexte** : MFC-11E veut des durées de conservation configurables, des archives restaurables et des exports CSV, Excel et PDF.
- **Implémenté en attendant** : archivage automatique à la clôture, restauration par l'administration. Conservation de 10 ans après la clôture (`disputes.retentionYears`, comme D-040), puis anonymisation : textes effacés, fichiers supprimés, journal conservé. « Expiré » et « Anonymisé » se confondent. Export CSV seulement ; Excel et PDF attendent MFC-14 (reporting).
- **Décision** : _à confirmer_

### D-085 · Rôles Médiateur et Audit

- **Contexte** : MFC-11B à 11E citent un Médiateur et un profil Audit/Direction, qui n'existent pas dans l'application (rôles : conducteur, propriétaire, support, administrateur).
- **Implémenté en attendant** : le support conduit la médiation et consulte les journaux ; l'administration garde l'annulation, les recours, la suppression définitive et la restauration. Les rôles dédiés relèvent de MFC-13.
- **Décision** : _à confirmer_

### D-086 · Clôture et échec de paiement

- **Contexte** : MFC-11D §8 cite l'échec de paiement et la double exécution parmi les cas d'erreur.
- **Implémenté en attendant** : l'exécution est réservée une seule fois (changement de statut conditionnel). Le dossier passe « paiement en cours » puis se clôt quand les opérations de MFC-06 (restitution de caution, remboursement) ont abouti. Un échec avant l'envoi remet la décision à exécuter au balayage suivant ; un échec chez le prestataire reste traité par les relances de MFC-06.
- **Décision** : _à confirmer_

### D-087 · Éléments dessinés dans Figma sans fonction derrière

- **Contexte** : Figma dessine des éléments que l'API ne sait pas servir (bannières de l'écran 05, catégorie « 4×4 », filtre « Avec chauffeur ») et des écrans sans module (messagerie 13a à 13f, assistance 22, accident 23).
- **Décision** : les éléments s'affichent comme dessinés et répondent « Cette fonction sera bientôt disponible. ». Les écrans se construisent en interface seule. Sur l'écran 02, « Commencer » ouvre l'inscription et l'entrée visiteur disparaît.
- **Date** : 2026-12-30 (réponses de Wilfried)

### D-088 · Étiquette « Propriétaire vérifié » sur les résultats

- **Contexte** : Figma 06a la dessine sur la première carte et pas sur la deuxième. Or le KYC est obligatoire pour publier : tous les propriétaires sont vérifiés.
- **Implémenté en attendant** : étiquette sur toutes les cartes. Cet écart fait à lui seul 0,75 % des pixels de 06a.
- **Décision** : _à confirmer_ (la garder partout, ou l'enlever puisqu'elle ne distingue rien)

### D-090 · Fonctions absentes du dessin 05, 06a et 06b

- **Contexte** : favoris, recherches récentes et enregistrées, comparaison et mention OpenStreetMap ne sont pas dessinés.
- **Implémenté en attendant** : favoris et recherches sous le dernier bloc de l'écran 05 ; « Enregistrer cette recherche » dans les filtres ; comparaison depuis la fiche véhicule ; mention OpenStreetMap (obligatoire, licence) sous la carte du véhicule.
- **Décision** : _à confirmer_

### D-091 · Informations dessinées que l'API ne fournit pas

- **Contexte** : plusieurs écrans montrent des données absentes de l'API, ou contraires à ses règles.
- **Implémenté en attendant** (le visuel suit Figma, le texte dit ce qui est vrai) :
  - 08, 24 : pas d'assurance souscrite ; la ligne montre les options payantes. Prénom seul, sans initiale du nom.
  - 13a à 13f : pas de messagerie ; les conversations viennent des réservations, le rôle remplace la présence.
  - 15 : note et nombre de locations du demandeur remplacés par la durée et la référence. Revenus calculés sur le téléphone jusqu'à MFC-12.
  - 19 : interrupteur « Avec chauffeur » en « bientôt ». Libellés des deux champs « Prix » cachés dans le dessin : prix par jour et réduction à la semaine.
  - 20 : date de versement absente, remplacée par la condition (location terminée, délai de sécurité écoulé).
  - 21 : pas de temps de réponse, de frais de retard ni de tolérance. 22 : pas de numéro d'assistance ni de partage de position.
  - 23 : pas de détection automatique ; l'envoi répond « bientôt ». L'étape 2 n'est pas dessinée.
  - 25 : pas d'opérateur sur le remboursement ; « sous 48 h » reste à confirmer ; le motif « Trop cher » n'a pas de code dans l'API.
- **Décision** : _à confirmer_ (données à ajouter à l'API, ou textes à changer dans Figma)

### D-092 · Code de remise des écrans 11, 12 et 17

- **Contexte** : Figma dessine un code « WAY-… » à montrer à la remise. Ni le cahier ni l'API n'en ont.
- **Implémenté en attendant** : la référence de la réservation prend sa place ; rien sur l'écran 17.
- **Décision** : _à confirmer_

### D-095 · Annulation par le propriétaire (28)

- **Contexte** : Figma offre un bon d'achat au locataire et nomme l'opérateur du remboursement. L'API n'a ni l'un ni l'autre.
- **Implémenté en attendant** : écran sans bon ni nom d'opérateur.
- **Décision** : _à confirmer_

### D-096 · Fonctions existantes absentes des dessins propriétaire

- **Contexte** : l'onglet « Véhicules », l'entrée vers l'écran 15, le blocage de plusieurs jours, la liste du mois, l'état « Maintenance », la galerie, les autres angles, l'ordre des photos et leur refus ne sont pas dessinés.
- **Implémenté en attendant** : conservés, sous les blocs dessinés. L'écran 15 s'ouvre depuis le profil.
- **Décision** : _à confirmer_

### D-097 · Fiche véhicule (07)

- **Contexte** : Figma affiche une assurance tous risques incluse, le nombre de locations, le temps de réponse et l'initiale du nom. L'API n'a rien de tout cela. Figma ne dessine pas les dates, la comparaison, les options, le lieu, le calendrier ni les avis.
- **Implémenté en attendant** : la caution remplace l'assurance, le nombre d'avis remplace celui des locations. « Partager » et « Écrire » répondent « bientôt ». Le total souligné ouvre les dates et le détail du prix. Le reste est conservé sous « Bon à savoir ».
- **Décision** : _à confirmer_

## Tranchées

### D-001 · Caution

- **Contexte** : le README v2.0 en fait le cœur de la phase 1 (escrow FedaPay, barème de dommages, arbitrage plateforme). Le Figma l'affiche partout (fiche véhicule 100 000 FCFA, paiement, confirmation). Le commentaire Figma #1 de Boris dit « Sauter les cautions ». Le cahier (MFC-06C) prévoit une caution préautorisée, « bloquée avant le début de la location » : Boris contredit donc aussi le cahier, pas seulement le README.
- **Impact** : réservation, paiement, check-out, litiges, écrans 07, 09, 11.
- **Options** : (a) caution escrow comme prévu ; (b) pas de caution en MVP, litiges traités hors flux de paiement ; (c) autre.
- **Décision** : (a) caution en escrow : montant fixé par véhicule, encaissé avec la location (Mobile Money ne permet pas de préautorisation), restitué après le check-out, retenu en tout ou partie en cas de dommage constaté. Dépend de D-007 pour le PSP : coder derrière `PaymentProvider`.
- **Date** : 2026-10-20

### D-002 · Moment du paiement

- **Contexte** : README : le locataire paie (tarif pré-autorisé) avant la réponse du propriétaire. Figma (écran 12) : « Vous ne payez qu'après son accord ». Cahier : non vérifié, à lire dans MFC-05A, MFC-05B et MFC-06A avant de trancher.
- **Impact** : tunnel de réservation, états du paiement, remboursements automatiques.
- **Décision** : paiement après l'accord du propriétaire. Demande → accord → paiement sous un délai configurable, sinon la réservation expire. Réservation instantanée : paiement immédiat. Aucun remboursement n'est nécessaire en cas de refus.
- **Date** : 2026-10-20

### D-003 · Délai de réponse du propriétaire

- **Contexte** : README 4 h, Figma 2 h. Le cahier (MFC-05B) dit seulement que le délai de réponse est configurable, sans valeur fixe. Proposition : un paramètre admin, valeur par défaut à choisir (2 h ou 4 h).
- **Décision** : paramètre admin, valeur par défaut 2 h (Figma).
- **Date** : 2026-10-20

### D-009 · Mode de connexion

- **Contexte** : le cahier (MFC-01A, MFC-01B, MFC-01D) prévoit téléphone vérifié par OTP, e-mail, mot de passe d'au moins 10 caractères, connexion par mot de passe et OTP en option. Le Figma (écrans 03 et 04) montre une connexion par numéro puis code, sans mot de passe.
- **Décision** : le cahier s'applique. Inscription téléphone + OTP, e-mail, mot de passe. Connexion par identifiant (téléphone ou e-mail) + mot de passe, connexion par OTP proposée en option. Les écrans Figma 03 et 04 servent pour l'étape OTP.
- **Date** : 2026-10-19

### D-010 · Validation des numéros de téléphone (remplace partiellement D-004)

- **Décision** : tout numéro mobile valide d'un pays de l'UEMOA (BJ, BF, CI, GW, ML, NE, SN, TG) est accepté, stocké au format E.164. La liste des pays est un paramètre, pas une constante. La ville de lancement reste ouverte (D-004).
- **Date** : 2026-10-19

### D-011 · Périmètre de la passe de développement

- **Décision** : enchaîner les modules MFC-01 à MFC-16 dans l'ordre, sans pause de validation entre deux modules. Les parties bloquées par une décision ouverte (D-001, D-002, D-003, D-007, D-008) ou classées phase 2 et 3 par le cahier sont sautées et notées.
- **Date** : 2026-10-19

### D-089 · Bannières publicitaires de l'écran 05

- **Contexte** : les images sont de vraies publicités (MTN, A+ Bénin, « Hisse ton drapeau »). La première promet une assurance offerte, qui n'existe pas dans l'offre.
- **Implémenté en attendant** : affichées comme dans Figma. À ne pas publier sans les droits d'usage ni sans offre réelle.
- **Décision** : vraies publicités dans l'application, bannières gardées.
- **À vérifier avant publication** : accord écrit des annonceurs, et retrait de la bannière « assurance offerte » tant que l'offre n'existe pas
- **Date** : 2026-12-30

### D-093 · Paiement des frais de retour (26, 26b, 27, 27b)

- **Contexte** : Figma fait payer les frais et le dommage par Mobile Money. D-001 les retient d'abord sur la caution.
- **Implémenté en attendant** : D-001 prime. Le paiement dessiné ne porte que sur le reste dû quand la caution ne suffit pas. « Contester avec mes photos » ouvre le dossier de litige. La phrase « l'assurance prend le relais » est retirée.
- **Décision** : confirmé. La caution d'abord, Mobile Money pour le reste dû.
- **Date** : 2026-12-30

### D-094 · Valeurs fixes de Figma, réglables dans l'API

- **Contexte** : Figma écrit commission 10 % et versement 48 h après la location (20), 6 photos minimum et 5 étapes (16). L'API a une commission configurable (25 % par défaut), un délai de 24 h configurable, 5 photos minimum configurables et 8 étapes.
- **Décision** : commission et délai de versement réglables par l'administration.
- **Implémenté** : `GET /admin/settings`, `PATCH /admin/settings/:key`, historique (`docs/api/MFC-16.md`). Valeurs de départ inchangées : 25 % et 24 h. La commission reste figée à la réservation (RG-PAY-03) ; le délai s'applique à tous les versements pas encore partis. L'écran d'administration viendra avec MFC-13 et MFC-16.
- **Point d'attention** : le délai de contestation est de 48 h (`bookings.disputeWindowHours`). Avec 24 h, le propriétaire peut être payé avant sa fin. 48 h, comme sur Figma, l'évite.
- **Reste ouvert** : 5 photos et 8 étapes gardées (Figma : 6 et 5).
- **Date** : 2026-12-30

## Hérité du README v2.0 (à valider ou à écarter)

Ces points viennent du README initial. Ils ne sont pas des décisions tant qu'ils ne sont pas copiés dans « Tranchées ».

- Commission 25 %, niveau unique
- Phone-first avec OTP SMS
- KYC manuel en phase 1
- FedaPay comme agrégateur
- Flutter + NestJS + PostgreSQL
- Mistral Nemo via Ollama sur VPS 16 Go : non benchmarké, à valider avant d'engager la phase 2
