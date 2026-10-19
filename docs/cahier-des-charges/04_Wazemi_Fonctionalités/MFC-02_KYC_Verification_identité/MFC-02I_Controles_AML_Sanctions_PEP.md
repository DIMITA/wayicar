# MFC-02I – Contrôles AML, sanctions et PEP (Phase 2)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                      |
|-------------|------------------------------------------------------------------|
| Référence   | MFC-02I                                                          |
| Domaine     | Conformité AML/CFT                                               |
| Priorité    | Phase 2                                                          |
| Acteurs     | Utilisateur, Administrateur Conformité, Support, Fournisseur AML |
| Dépendances | MFC-02A à MFC-02H                                                |

## 2. Objectif

Renforcer la conformité de Wayicar par des contrôles de lutte contre le blanchiment de capitaux (AML/CFT), le filtrage des listes de sanctions et l'identification des Personnes Politiquement Exposées (PEP).

## 3. Périmètre

- Contrôle des listes de sanctions internationales.

- Détection des PEP et proches associés.

- Contrôle des personnes morales et représentants légaux.

- Évaluation du niveau de risque AML.

- Revue manuelle des alertes.

- Recontrôle périodique des utilisateurs.

## 4. Sources de contrôle

- Listes de sanctions des autorités compétentes.

- Listes PEP.

- Bases de données AML de fournisseurs spécialisés.

- Listes internes de surveillance.

## 5. Workflow

1.  Déclenchement après validation KYC.

2.  Recherche sur les listes AML, sanctions et PEP.

3.  Attribution d'un score de risque.

4.  Décision automatique ou revue conformité.

5.  Validation, surveillance renforcée ou refus.

6.  Recontrôles périodiques et lors de changements significatifs.

## 6. Niveaux de risque

| Niveau   | Traitement                         |
|----------|------------------------------------|
| Faible   | Validation automatique             |
| Moyen    | Contrôles complémentaires          |
| Élevé    | Revue conformité obligatoire       |
| Critique | Blocage et décision administrative |

## 7. Règles métier

- Une correspondance potentielle ne vaut pas confirmation et doit être analysée.

- Les décisions doivent être documentées et historisées.

- Les faux positifs doivent pouvoir être levés après revue.

- Le niveau de risque peut limiter certaines fonctionnalités.

- Les recontrôles sont exécutés selon une fréquence définie par la politique de conformité.

## 8. Statuts

| Statut                 | Description                             |
|------------------------|-----------------------------------------|
| Non contrôlé           | Contrôle non lancé                      |
| En analyse             | Filtrage en cours                       |
| Revue conformité       | Analyse manuelle                        |
| Conforme               | Aucune alerte confirmée                 |
| Surveillance renforcée | Risque nécessitant un suivi             |
| Bloqué                 | Compte restreint en attente de décision |

## 9. Permissions

| Action                | Utilisateur | Support | Admin conformité |
|-----------------------|-------------|---------|------------------|
| Consulter son statut  | Oui         | Oui     | Oui              |
| Traiter une alerte    | Non         | Non     | Oui              |
| Lever un faux positif | Non         | Non     | Oui              |
| Bloquer un compte     | Non         | Non     | Oui              |

## 10. Notifications

- Contrôles complémentaires requis.

- Validation conformité.

- Compte placé sous revue.

- Restrictions appliquées lorsque nécessaire.

## 11. Exigences non fonctionnelles

- Traçabilité complète des contrôles.

- Protection des données personnelles.

- Contrôle d'accès strict aux informations de conformité.

- Architecture compatible avec des fournisseurs AML externes.

## 12. Critères d'acceptation

- Chaque utilisateur concerné est filtré selon la politique AML.

- Les alertes sont routées vers une revue conformité.

- Les décisions sont historisées.

- Les recontrôles peuvent être exécutés automatiquement.

## 13. KPI

- Nombre de contrôles AML réalisés.

- Taux d'alertes.

- Nombre de faux positifs.

- Délai moyen de traitement.

- Nombre de comptes sous surveillance renforcée.
