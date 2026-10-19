# MFC-07 – Contrats

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-07                                            |
| Domaine     | Contrats & Documents juridiques                   |
| Priorité    | Critique                                          |
| Phase       | MVP puis enrichissements                          |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support  |
| Dépendances | MFC-02 KYC, MFC-05 Réservations, MFC-06 Paiements |

## 2. Objectif

Gérer l'ensemble du cycle de vie des contrats de location, depuis leur génération jusqu'à leur archivage, en garantissant leur conformité juridique, leur intégrité et leur traçabilité.

## 3. Périmètre fonctionnel

- Génération automatique des contrats.

- Personnalisation selon le pays et le type de réservation.

- Signature électronique.

- Gestion des avenants.

- Archivage sécurisé.

- Consultation et téléchargement.

- Gestion des versions.

- Journal d'audit.

## 4. Sous-modules

| Référence | Description                         |
|-----------|-------------------------------------|
| MFC-07A   | Génération automatique des contrats |
| MFC-07B   | Signature électronique              |
| MFC-07C   | Gestion des avenants                |
| MFC-07D   | Archivage et conservation           |
| MFC-07E   | Consultation et téléchargement      |
| MFC-07F   | Modèles de contrats                 |
| MFC-07G   | Conformité juridique et preuves     |

## 5. Workflow principal

1.  Confirmation de la réservation.

2.  Génération du contrat.

3.  Vérification des informations.

4.  Signature électronique des parties.

5.  Archivage du contrat signé.

6.  Mise à disposition des documents et éventuels avenants.

## 6. Règles métier

- Chaque réservation confirmée génère un contrat unique.

- Toute modification majeure génère un avenant.

- Les contrats signés sont immuables.

- Toutes les versions sont historisées.

- Les contrats sont conservés selon les obligations légales.

## 7. Permissions

| Action               | Locataire | Propriétaire | Administrateur |
|----------------------|-----------|--------------|----------------|
| Consulter un contrat | Oui       | Oui          | Oui            |
| Signer               | Oui       | Oui          | Oui            |
| Télécharger          | Oui       | Oui          | Oui            |
| Modifier un modèle   | Non       | Non          | Oui            |

## 8. Exigences non fonctionnelles

- Archivage sécurisé.

- Traçabilité complète.

- Compatibilité avec des prestataires de signature électronique.

- Recherche rapide dans les archives.

## 9. Critères d'acceptation

- Le contrat est généré automatiquement après confirmation.

- Les signatures sont correctement enregistrées.

- Les documents restent accessibles selon les droits.

- Toutes les versions sont historisées.

## 10. KPI

- Nombre de contrats générés.

- Taux de signature.

- Temps moyen de génération.

- Nombre d'avenants.

- Taux d'échec de signature.
