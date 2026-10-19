# MFC-11C – Instruction et médiation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                 |
|-------------|-------------------------------------------------------------|
| Référence   | MFC-11C                                                     |
| Domaine     | Litiges                                                     |
| Priorité    | Critique                                                    |
| Acteurs     | Locataire, Propriétaire, Support, Médiateur, Administrateur |
| Dépendances | MFC-11A, MFC-11B, MFC-06 Paiements, MFC-09 Notifications    |

## 2. Objectif

Encadrer l'instruction des dossiers de litige, organiser les échanges entre les parties et permettre une résolution amiable avant toute décision administrative ou financière.

## 3. Périmètre fonctionnel

- Prise en charge du dossier.

- Analyse des preuves.

- Demandes de compléments d'information.

- Messagerie sécurisée entre les parties.

- Médiation par un agent ou médiateur.

- Gestion des SLA et escalades.

- Recommandation de décision.

- Traçabilité complète des échanges.

## 4. Phases d'instruction

- Analyse préliminaire.

- Collecte d'informations complémentaires.

- Échanges contradictoires.

- Médiation.

- Recommandation.

- Transmission pour décision.

## 5. Workflow principal

1.  Le dossier est affecté à un gestionnaire.

2.  Analyse des preuves existantes.

3.  Demandes de pièces complémentaires si nécessaire.

4.  Organisation de la médiation entre les parties.

5.  Formulation d'une recommandation motivée.

6.  Transmission au module de décision et indemnisation.

## 6. Règles métier

- Chaque action est horodatée et journalisée.

- Les délais de réponse sont pilotés par des SLA configurables.

- Les échanges restent rattachés au dossier.

- Les recommandations sont motivées et non modifiables après validation.

- Les escalades sont automatiques en cas de dépassement des SLA.

## 7. Statuts

| Statut                    | Description                            |
|---------------------------|----------------------------------------|
| En instruction            | Analyse en cours                       |
| En attente d'informations | Compléments demandés                   |
| En médiation              | Échanges entre les parties             |
| Recommandation émise      | Prêt pour décision                     |
| Suspendu                  | Instruction temporairement interrompue |

## 8. Cas d'erreur

- Preuves insuffisantes.

- Absence de réponse d'une partie.

- Conflit d'affectation.

- Échéance SLA dépassée.

- Accès non autorisé.

## 9. Permissions

| Action                | Locataire | Propriétaire | Support | Administrateur |
|-----------------------|-----------|--------------|---------|----------------|
| Répondre aux demandes | Oui       | Oui          | Oui     | Oui            |
| Consulter le dossier  | Oui       | Oui          | Oui     | Oui            |
| Conduire la médiation | Non       | Non          | Oui     | Oui            |
| Réaffecter le dossier | Non       | Non          | Oui     | Oui            |
| Modifier les SLA      | Non       | Non          | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Journal d'audit complet.

- Messagerie sécurisée.

- Gestion des délais en temps réel.

- Historique infalsifiable.

- Architecture évolutive.

## 11. Critères d'acceptation

- L'instruction suit le workflow défini.

- Les échanges sont tracés.

- Les recommandations sont motivées.

- Les SLA sont respectés ou les escalades sont déclenchées.

## 12. KPI

- Temps moyen d'instruction.

- Taux de résolution amiable.

- Respect des SLA.

- Nombre de dossiers escaladés.

- Délai moyen de réponse des parties.
