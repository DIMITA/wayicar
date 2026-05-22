---
name: kyc-verification-manuelle-aof
domain: metier
level: critique
project: WaiPark
description: Vérifier les documents d'identité soumis par les utilisateurs AOF avant l'automatisation Smile Identity en Phase 2. Détecter les fraudes documentaires basiques et respecter les obligations légales locales.
---

# KYC & Vérification Manuelle — AOF

## Objectif du KYC sur WaiPark

Le KYC (Know Your Customer) est le premier filtre de confiance de la plateforme. Il sert à :
1. **Confirmer l'identité** du propriétaire et du locataire avant toute transaction
2. **Vérifier la capacité légale à conduire** (permis valide pour les locataires)
3. **Réduire la fraude** (faux profils, identités usurpées)
4. **Respecter les obligations légales** de lutte anti-blanchiment (LAB)

**Phase 1** : validation manuelle par un agent — SLA 24h
**Phase 2** : automatisation via Smile Identity (sprint 7)

---

## Documents acceptés par pays

### Sénégal
| Document | Type | Éléments de vérification |
|---|---|---|
| CNIE (Carte Nationale d'Identité Électronique) | Identité | Puce RF, bande MRZ, photo laser, hologramme |
| Ancien format CNI (papier) | Identité | Accepté mais indiquer à l'utilisateur de renouveler |
| Passeport biométrique CEDEAO | Identité | Page principale + photo |
| Permis de conduire (format nouveau) | Conduite | 10 catégories, CEDEAO harmonisé depuis 2016 |
| Permis ancien format (carnet rose) | Conduite | Toujours valide — accepter |

### Côte d'Ivoire
| Document | Type | Éléments de vérification |
|---|---|---|
| CNI biométrique | Identité | Puce RF, photo, hologramme, bande MRZ |
| Passeport biométrique | Identité | Page principale |
| Permis de conduire | Conduite | Format CEDEAO harmonisé |

### Bénin, Togo
| Document | Type | Notes |
|---|---|---|
| CNI (format national) | Identité | Formats moins standardisés — tolérance accrue |
| Passeport | Identité | Référence préférée |
| Permis de conduire | Conduite | Format CEDEAO ou national selon l'âge |

---

## Process de vérification manuelle

### Étapes pour chaque soumission

```
1. RÉCEPTION
   - Vérifier que toutes les photos requises sont présentes (recto, verso, selfie)
   - Vérifier la lisibilité (flou, reflet, angle inadéquat) → rejeter si illisible
   - Vérifier que le document n'est pas expiré

2. VÉRIFICATION IDENTITÉ (CNI/Passeport)
   a. Cohérence des données : nom, prénom, date de naissance lisibles
   b. Photo du document vs selfie : même personne ? (similarité visuelle)
   c. Signes évidents de falsification numérique :
      - Flou localisé sur la photo ou le texte
      - Pixels de couleur différente autour de la photo
      - Bordures non rectilignes
      - Police incohérente sur une zone
   d. Date d'expiration valide

3. VÉRIFICATION PERMIS (locataires uniquement)
   a. Catégorie B présente (véhicule léger)
   b. Date d'émission et d'expiration lisibles
   c. Numéro de permis visible
   d. Cohérence photo permis vs selfie

4. SELFIE LIVENESS CHECK (manuel)
   a. Visage visible et centré
   b. Lumière suffisante (pas trop sombre)
   c. Correspondance approximative avec la photo du document
   d. Pas une photo de photo (vérifier la texture et la profondeur)

5. DÉCISION
   ✓ VALIDÉ → changer statut en "kyc_verified" + notifier WhatsApp
   ✗ REJETÉ → changer statut en "kyc_rejected" + envoyer motif précis + permettre resoumettre
   ? DOUTEUX → escalader à un second agent avant décision
```

### Motifs de rejet standard (copier-coller dans WhatsApp)

```
PHOTO_ILLISIBLE :
"Votre [document] n'est pas lisible sur la photo envoyée.
Merci de prendre une nouvelle photo : bonne luminosité, document
posé à plat, sans reflet ni flou. Réessayez depuis l'app."

DOCUMENT_EXPIRE :
"Votre [document] est expiré (date de fin : [DATE]).
Veuillez soumettre un document en cours de validité."

SELFIE_NON_CONFORME :
"La photo de vous-même (selfie) n'est pas conforme.
Merci de prendre la photo en bonne lumière, visage bien visible,
sans lunettes de soleil."

DOCUMENT_INCOMPLET :
"Il manque la photo [recto / verso] de votre document.
Merci de soumettre les deux faces."

FRAUDE_SUSPECTEE :
"Nous ne pouvons pas valider votre document à ce stade.
Merci de contacter notre support : [numéro WhatsApp]."
(Ne jamais mentionner explicitement la suspicion de fraude dans le message)
```

---

## Détection de fraude documentaire basique

### Signaux d'alerte (rejeter et escalader)

**Sur la photo du document :**
- Zone floue localisée sur le nom ou la photo (masquage d'une information)
- Pixels de couleur différente autour de la photo d'identité (photo collée numériquement)
- Bordures non rectilignes sur un document qui devrait être rectangulaire parfait
- Police différente sur une zone du document (ex : le nom en Arial alors que le reste est en OCR-B)
- Hologramme absent sur un document qui devrait en avoir un

**Sur le selfie :**
- Photo de photo (reflet brillant, pixellisation uniforme, bords visibles d'un écran)
- Visage non centré, yeux fermés, flou excessif
- Luminosité si faible que le visage n'est pas identifiable

**Incohérences cross-documents :**
- Nom différent entre la CNI et le permis
- Date de naissance incohérente
- Photo qui ne correspond manifestement pas à la même personne

### Ce que le KYC manuel NE détecte PAS

- Les faux documents de haute qualité (impression offset, hologrammes reproduits)
- Le vol d'identité avec vrais documents
- Les permis suspendus (pas d'accès aux bases de données officielles)

Ces cas sont couverts partiellement par Smile Identity en Phase 2 et par le système de reviews/réputation sur la durée.

---

## Conformité légale

### Conservation des données

```
Documents d'identité : 5 ans après la dernière transaction
Décisions KYC (validé/rejeté) : 5 ans
Logs d'accès aux documents : 2 ans

Stockage : bucket Cloudinary privé (signed URLs uniquement)
Accès : restreint aux agents KYC + admin plateforme
Chiffrement : AES-256 at rest, TLS 1.3 in transit
```

### Droit à l'effacement (RGPD / lois AOF)

Si un utilisateur demande la suppression de son compte :
1. Documents KYC anonymisés (métadonnées conservées, fichiers supprimés) sauf si obligation légale de conservation
2. Délai : 30 jours maximum après la demande
3. Confirmation écrite à l'utilisateur

### Références légales
- **Sénégal** : Loi n°2008-12 du 25 janvier 2008 sur la protection des données personnelles — Commission de Protection des Données Personnelles (CDP)
- **Côte d'Ivoire** : Loi n°2013-450 du 19 juin 2013 — Autorité de Régulation des Télécommunications/TIC de Côte d'Ivoire (ARTCI)
- **Cadre UEMOA** : Directive sur la lutte contre le blanchiment de capitaux

---

## SLA et métriques

| Métrique | Cible Phase 1 | Alerte |
|---|---|---|
| Délai moyen de validation | < 24h | > 48h |
| Taux de validation au premier essai | > 70% | < 50% |
| Taux de rejet pour photo illisible | < 20% | > 40% (problème UX app) |
| Faux positifs (vrais docs rejetés) | < 2% | > 5% |

**Si le taux de rejet pour photo illisible dépasse 30%** : le problème est dans l'overlay caméra de l'app, pas chez les utilisateurs. Faire remonter au PM.

---

## Transition vers Smile Identity (Phase 2)

À l'activation de Smile Identity :
1. Les nouvelles soumissions passent par l'API automatisée
2. Les soumissions déjà validées manuellement conservent leur statut `kyc_verified`
3. Les soumissions en score 60-80% reviennent à la file de validation manuelle
4. Maintenir une équipe de validation manuelle réduite (fallback)
