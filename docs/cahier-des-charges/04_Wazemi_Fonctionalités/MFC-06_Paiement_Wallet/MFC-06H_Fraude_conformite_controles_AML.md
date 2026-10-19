# MFC-06H – Fraude, conformité et contrôles AML

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                   |
|-------------|---------------------------------------------------------------|
| Référence   | MFC-06H                                                       |
| Domaine     | Paiement, Conformité & AML                                    |
| Priorité    | Phase 2                                                       |
| Acteurs     | Utilisateur, Propriétaire, Support Conformité, Administrateur |
| Dépendances | MFC-02 KYC, MFC-06A à MFC-06G, MFC-05                         |

## 2. Objectif

Prévenir, détecter et traiter les fraudes financières ainsi que les risques de blanchiment de capitaux (AML/CFT), tout en assurant la conformité réglementaire et la traçabilité des opérations.

## 3. Périmètre fonctionnel

- Scoring de risque des utilisateurs et transactions.

- Détection des comportements suspects.

- Contrôles AML/CFT et listes de sanctions.

- Surveillance des transactions.

- Gestion des alertes de conformité.

- Gel ou suspension de comptes.

- Journal d'audit conformité.

- Production de rapports réglementaires.

## 4. Contrôles

- Contrôles KYC renforcés.

- Contrôles PEP et listes de sanctions.

- Détection des paiements inhabituels.

- Analyse des connexions, appareils et adresses IP.

- Détection de multi-comptes et d'identités liées.

- Seuils de transactions configurables.

## 5. Workflow principal

1.  Une transaction ou un événement est détecté.

2.  Le moteur de risque attribue un score.

3.  Les règles AML sont exécutées.

4.  Une alerte est créée si nécessaire.

5.  Le support conformité analyse le dossier.

6.  Une décision est appliquée (validation, surveillance, suspension ou déclaration).

## 6. Règles métier

- Les contrôles sont exécutés avant et après certaines transactions.

- Les alertes critiques peuvent bloquer automatiquement une opération.

- Les décisions de conformité sont historisées.

- Les preuves et justificatifs sont conservés conformément à la politique de rétention.

- Les seuils et règles sont paramétrables par pays.

## 7. Statuts

| Statut            | Description                        |
|-------------------|------------------------------------|
| Aucune alerte     | Fonctionnement normal              |
| Sous surveillance | Risque identifié                   |
| En analyse        | Contrôle manuel                    |
| Action requise    | Documents ou informations attendus |
| Compte suspendu   | Blocage temporaire                 |
| Clos              | Analyse terminée                   |

## 8. Cas d'erreur

- Échec de consultation d'une liste de sanctions.

- Faux positif.

- Informations KYC insuffisantes.

- Erreur de scoring.

- Service de conformité indisponible.

## 9. Permissions

| Action                  | Utilisateur | Support | Conformité | Administrateur |
|-------------------------|-------------|---------|------------|----------------|
| Consulter son statut    | Oui         | Oui     | Oui        | Oui            |
| Traiter une alerte      | Non         | Oui     | Oui        | Oui            |
| Suspendre un compte     | Non         | Non     | Oui        | Oui            |
| Modifier les règles AML | Non         | Non     | Non        | Oui            |

## 10. Notifications

- Documents complémentaires requis.

- Transaction mise en attente.

- Compte suspendu ou réactivé.

- Contrôle de conformité terminé.

## 11. Exigences non fonctionnelles

- Journal d'audit infalsifiable.

- Traçabilité complète des décisions.

- Architecture compatible avec des fournisseurs AML externes.

- Protection des données et contrôle strict des accès.

## 12. Critères d'acceptation

- Les transactions à risque sont détectées selon les règles configurées.

- Les alertes sont attribuées et suivies jusqu'à leur clôture.

- Les décisions sont historisées.

- Les rapports de conformité sont exportables.

## 13. KPI

- Nombre d'alertes AML.

- Taux de faux positifs.

- Délai moyen de traitement des alertes.

- Nombre de comptes suspendus.

- Montant des transactions bloquées.
