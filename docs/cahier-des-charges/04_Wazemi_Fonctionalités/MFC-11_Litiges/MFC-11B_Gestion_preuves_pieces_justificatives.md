# MFC-11B – Gestion des preuves et pièces justificatives

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                            |
|-------------|------------------------------------------------------------------------|
| Référence   | MFC-11B                                                                |
| Domaine     | Litiges                                                                |
| Priorité    | Critique                                                               |
| Acteurs     | Locataire, Propriétaire, Support, Médiateur, Administrateur            |
| Dépendances | MFC-07 Contrats, MFC-08 États des lieux, MFC-09 Notifications, MFC-11A |

## 2. Objectif

Permettre la collecte, la validation, le stockage sécurisé et l'exploitation de toutes les preuves et pièces justificatives nécessaires au traitement des litiges.

## 3. Périmètre fonctionnel

- Ajout de photos, vidéos et documents.

- Import des contrats et états des lieux.

- Association des paiements et transactions.

- Collecte des échanges de messagerie.

- Horodatage et géolocalisation des preuves.

- Validation et classement des pièces.

- Historique des versions.

- Consultation et téléchargement selon les droits.

## 4. Types de preuves

- Photos et vidéos.

- Contrats signés.

- États des lieux d'entrée et de sortie.

- Factures et devis.

- Reçus et transactions.

- Captures de conversation.

- Rapports d'expertise.

- Documents d'assurance.

## 5. Workflow principal

1.  Création du litige.

2.  Ajout ou import des preuves.

3.  Contrôle de complétude et de qualité.

4.  Validation des pièces.

5.  Mise à disposition des intervenants autorisés.

6.  Archivage sécurisé à la clôture du dossier.

## 6. Règles métier

- Chaque preuve est liée à un dossier de litige.

- Les fichiers sont horodatés et leur intégrité est garantie.

- Les pièces validées deviennent immuables.

- Les accès sont contrôlés selon les rôles.

- Toutes les consultations et téléchargements sont journalisés.

## 7. Statuts

| Statut     | Description                   |
|------------|-------------------------------|
| En attente | Pièce reçue mais non vérifiée |
| Validée    | Exploitable dans le dossier   |
| Rejetée    | Non conforme ou incomplète    |
| Archivée   | Conservée après clôture       |
| Supprimée  | Suppression logique tracée    |

## 8. Cas d'erreur

- Format non supporté.

- Fichier corrompu.

- Téléversement incomplet.

- Doublon détecté.

- Accès non autorisé.

## 9. Permissions

| Action                   | Locataire | Propriétaire | Support | Administrateur |
|--------------------------|-----------|--------------|---------|----------------|
| Ajouter une preuve       | Oui       | Oui          | Oui     | Oui            |
| Consulter les preuves    | Oui       | Oui          | Oui     | Oui            |
| Valider une preuve       | Non       | Non          | Oui     | Oui            |
| Supprimer définitivement | Non       | Non          | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Chiffrement des données au repos et en transit.

- Empreinte cryptographique des fichiers.

- Recherche rapide et indexation.

- Sauvegarde redondante et reprise après sinistre.

## 11. Critères d'acceptation

- Toutes les preuves sont rattachées au bon dossier.

- Les validations sont tracées.

- L'intégrité des fichiers est garantie.

- Les droits d'accès sont respectés.

## 12. KPI

- Nombre moyen de preuves par litige.

- Taux de preuves validées.

- Délai moyen de validation.

- Taux d'échec de téléversement.

- Volume de stockage utilisé.
