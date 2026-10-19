# MFC-07A – Génération automatique des contrats

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-07A                                           |
| Domaine     | Contrats                                          |
| Priorité    | Critique                                          |
| Acteurs     | Locataire, Propriétaire, Administrateur           |
| Dépendances | MFC-05 Réservations, MFC-02 KYC, MFC-06 Paiements |

## 2. Objectif

Générer automatiquement un contrat de location complet, cohérent et juridiquement exploitable à partir des informations validées de la réservation.

## 3. Périmètre fonctionnel

- Génération automatique à la confirmation de réservation.

- Fusion des données utilisateur, véhicule et réservation.

- Personnalisation selon le pays et la langue.

- Numéro unique du contrat.

- Génération PDF.

- Prévisualisation avant signature.

- Gestion des versions.

## 4. Données intégrées

- Identité des parties.

- Informations KYC.

- Description du véhicule.

- Dates et lieux de location.

- Prix, caution, frais et taxes.

- Conditions générales applicables.

- État des lieux de référence.

## 5. Workflow principal

1.  Réservation confirmée.

2.  Validation des données obligatoires.

3.  Fusion avec le modèle de contrat.

4.  Génération du document PDF.

5.  Mise à disposition pour relecture et signature.

6.  Archivage de la version générée.

## 6. Règles métier

- Un contrat est généré pour chaque réservation confirmée.

- Le contrat est en lecture seule après génération.

- Toute modification de réservation produit un avenant ou une nouvelle version.

- Chaque version possède un identifiant et un horodatage.

- Les modèles sont gérés uniquement par les administrateurs.

## 7. Statuts

| Statut         | Description               |
|----------------|---------------------------|
| En préparation | Génération en cours       |
| Généré         | Disponible                |
| À signer       | En attente des signatures |
| Signé          | Contrat exécutoire        |
| Archivé        | Conservé                  |

## 8. Cas d'erreur

- Données obligatoires manquantes.

- Échec de génération PDF.

- Modèle indisponible.

- Incohérence des données de réservation.

- Erreur d'archivage.

## 9. Permissions

| Action             | Locataire | Propriétaire | Administrateur |
|--------------------|-----------|--------------|----------------|
| Consulter          | Oui       | Oui          | Oui            |
| Télécharger        | Oui       | Oui          | Oui            |
| Régénérer          | Non       | Non          | Oui            |
| Modifier un modèle | Non       | Non          | Oui            |

## 10. Notifications

- Contrat généré.

- Contrat disponible pour signature.

- Nouvelle version générée.

- Erreur de génération.

## 11. Exigences non fonctionnelles

- Génération en moins de 5 secondes.

- PDF/A et intégrité garantie.

- Traçabilité complète.

- Architecture multi-pays et multilingue.

## 12. Critères d'acceptation

- Le contrat est généré automatiquement après confirmation.

- Toutes les données sont correctement fusionnées.

- Le document est téléchargeable.

- Chaque version est historisée.

## 13. KPI

- Temps moyen de génération.

- Taux d'échec.

- Nombre de contrats générés.

- Nombre de régénérations.

- Taux de contrats signés.
