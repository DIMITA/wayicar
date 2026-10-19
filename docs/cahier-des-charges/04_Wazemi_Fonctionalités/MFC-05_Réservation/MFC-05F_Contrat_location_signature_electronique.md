# MFC-05F – Contrat de location et signature électronique

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                     |
|-------------|-------------------------------------------------|
| Référence   | MFC-05F                                         |
| Domaine     | Réservations / Contrats                         |
| Priorité    | Critique                                        |
| Acteurs     | Locataire, Propriétaire, Administrateur         |
| Dépendances | MFC-05A à MFC-05E, MFC-07 Paiements, MFC-02 KYC |

## 2. Objectif

Générer automatiquement un contrat de location conforme, le faire signer électroniquement par les parties et assurer son archivage avec une valeur probante adaptée aux exigences légales applicables.

## 3. Périmètre fonctionnel

- Génération automatique du contrat.

- Personnalisation selon le pays et la réglementation.

- Signature électronique des parties.

- Archivage sécurisé du contrat signé.

- Versionnement et avenants.

- Téléchargement et partage du contrat.

- Journal d'audit des signatures.

## 4. Contenu du contrat

- Identité du propriétaire et du locataire.

- Identification du véhicule.

- Dates, lieux et durée de location.

- Détail des tarifs, caution et frais.

- Conditions d'utilisation et d'assurance.

- Politique d'annulation.

- État des lieux de référence.

- Clauses légales et responsabilités.

## 5. Workflow principal

1.  Confirmation de la réservation.

2.  Génération automatique du contrat.

3.  Mise à disposition pour relecture.

4.  Signature électronique des parties.

5.  Archivage du document signé.

6.  Distribution d'une copie à chaque partie.

## 6. Règles métier

- Le contrat est généré à partir des données validées de la réservation.

- Toute modification importante génère un avenant ou une nouvelle version.

- Le contrat signé est non modifiable.

- Les signatures sont horodatées et liées à l'identité du signataire.

- Les contrats sont conservés selon la politique de rétention documentaire.

## 7. Statuts

| Statut              | Description                                     |
|---------------------|-------------------------------------------------|
| Brouillon           | Contrat en préparation                          |
| À signer            | En attente d'une ou plusieurs signatures        |
| Partiellement signé | Une seule partie a signé                        |
| Signé               | Toutes les signatures requises sont recueillies |
| Archivé             | Contrat clôturé et conservé                     |

## 8. Cas d'erreur

- Échec de génération du contrat.

- Signature refusée ou interrompue.

- Document introuvable.

- Version obsolète.

- Échec d'archivage.

## 9. Permissions

| Action                  | Locataire | Propriétaire | Administrateur |
|-------------------------|-----------|--------------|----------------|
| Consulter le contrat    | Oui       | Oui          | Oui            |
| Signer électroniquement | Oui       | Oui          | Oui            |
| Télécharger             | Oui       | Oui          | Oui            |
| Régénérer une version   | Non       | Non          | Oui            |

## 10. Notifications

- Contrat disponible.

- Signature requise.

- Contrat signé.

- Avenant généré.

- Archivage terminé.

## 11. Exigences non fonctionnelles

- Archivage sécurisé et chiffré.

- Traçabilité complète des signatures.

- Compatibilité avec des fournisseurs de signature électronique.

- Disponibilité permanente des contrats archivés selon les droits d'accès.

## 12. Critères d'acceptation

- Le contrat est généré automatiquement à partir de la réservation.

- Les signatures sont correctement enregistrées et horodatées.

- Le contrat signé est disponible au téléchargement.

- Chaque version et avenant est historisé.

## 13. KPI

- Temps moyen de génération du contrat.

- Taux de signature électronique.

- Délai moyen avant signature complète.

- Nombre d'avenants générés.

- Taux d'échec de signature.
