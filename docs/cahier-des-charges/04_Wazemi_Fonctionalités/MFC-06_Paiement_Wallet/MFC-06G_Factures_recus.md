# MFC-06G – Factures et reçus

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-06G                                               |
| Domaine     | Paiement & Wallet                                     |
| Priorité    | Élevée                                                |
| Acteurs     | Locataire, Propriétaire, Administrateur, Comptabilité |
| Dépendances | MFC-06A à MFC-06F, MFC-05 Réservations                |

## 2. Objectif

Générer automatiquement les factures, reçus, avoirs et justificatifs financiers liés aux réservations, paiements et remboursements, tout en garantissant leur conformité, leur traçabilité et leur archivage.

## 3. Périmètre fonctionnel

- Factures de réservation.

- Reçus de paiement.

- Avoirs et notes de crédit.

- Factures de commissions.

- Numérotation automatique.

- Téléchargement PDF.

- Envoi par e-mail.

- Archivage sécurisé.

## 4. Documents générés

- Facture client.

- Facture propriétaire.

- Reçu de paiement.

- Avoir.

- Reçu de remboursement.

- Justificatif de versement.

## 5. Workflow principal

1.  Validation d'un paiement ou d'un remboursement.

2.  Création automatique du document.

3.  Attribution d'un numéro unique.

4.  Archivage sécurisé.

5.  Mise à disposition dans l'espace utilisateur.

6.  Envoi automatique si configuré.

## 6. Règles métier

- Chaque document possède un identifiant unique et une numérotation chronologique.

- Les documents émis ne sont pas modifiables.

- Une correction s'effectue via un avoir ou un nouveau document.

- Les informations proviennent des données validées de la réservation et du paiement.

- Les documents sont conservés selon les obligations légales et fiscales.

## 7. Statuts

| Statut        | Description                             |
|---------------|-----------------------------------------|
| En génération | Création en cours                       |
| Disponible    | Téléchargeable                          |
| Envoyé        | Transmis au destinataire                |
| Archivé       | Conservé en historique                  |
| Annulé        | Remplacé par un avoir ou une correction |

## 8. Cas d'erreur

- Échec de génération du PDF.

- Numéro de facture indisponible.

- Document introuvable.

- Erreur d'envoi par e-mail.

- Informations fiscales incomplètes.

## 9. Permissions

| Action                  | Utilisateur | Support | Administrateur |
|-------------------------|-------------|---------|----------------|
| Consulter les documents | Oui         | Oui     | Oui            |
| Télécharger             | Oui         | Oui     | Oui            |
| Renvoyer un document    | Non         | Oui     | Oui            |
| Annuler / Corriger      | Non         | Non     | Oui            |

## 10. Notifications

- Facture disponible.

- Reçu généré.

- Avoir émis.

- Document envoyé.

- Erreur de génération.

## 11. Exigences non fonctionnelles

- PDF/A pour l'archivage longue durée.

- Horodatage et intégrité des documents.

- Recherche rapide dans les archives.

- Conservation conforme aux exigences fiscales.

## 12. Critères d'acceptation

- La facture est générée automatiquement après l'événement déclencheur.

- Les montants correspondent aux transactions enregistrées.

- Chaque document est téléchargeable et archivé.

- Les avoirs référencent la facture d'origine.

## 13. KPI

- Nombre de factures générées.

- Temps moyen de génération.

- Taux d'échec de génération.

- Nombre de téléchargements.

- Nombre d'avoirs émis.
