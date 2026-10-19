# MFC-13C – Tableaux de bord, supervision et monitoring

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                              |
|-------------|----------------------------------------------------------|
| Référence   | MFC-13C                                                  |
| Domaine     | Administration                                           |
| Priorité    | Critique                                                 |
| Acteurs     | Support, Administrateur, Super Administrateur, Direction |
| Dépendances | Tous les modules métiers et techniques                   |

## 2. Objectif

Mettre à disposition des tableaux de bord temps réel et des outils de supervision permettant de piloter l'activité, surveiller la santé de la plateforme et détecter rapidement les anomalies.

## 3. Périmètre fonctionnel

- Tableaux de bord exécutifs et opérationnels.

- Indicateurs métier (réservations, paiements, KYC, litiges).

- Monitoring technique des services et API.

- Suivi des performances et disponibilités.

- Alertes temps réel et escalades.

- Personnalisation des tableaux de bord.

- Exports et reporting.

## 4. Tableaux de bord

| Dashboard  | Indicateurs                                     |
|------------|-------------------------------------------------|
| Direction  | CA, croissance, réservations, taux d'occupation |
| Support    | Tickets, SLA, litiges, temps de réponse         |
| Finance    | Paiements, remboursements, wallet, commissions  |
| Conformité | KYC, AML, fraude                                |
| Technique  | Disponibilité, erreurs, API, performances       |

## 5. Workflow principal

1.  Collecte des données.

2.  Calcul des KPI.

3.  Actualisation des tableaux de bord.

4.  Génération d'alertes.

5.  Analyse et actions correctives.

6.  Archivage des indicateurs.

## 6. Règles métier

- Les KPI sont recalculés automatiquement.

- Les seuils d'alerte sont configurables.

- Les données sont filtrées selon les droits d'accès.

- Les tableaux de bord sont personnalisables par rôle.

- Toutes les alertes sont historisées.

## 7. Statuts

| Statut      | Description                   |
|-------------|-------------------------------|
| Normal      | Fonctionnement nominal        |
| Alerte      | Seuil dépassé                 |
| Critique    | Action immédiate              |
| Maintenance | Service indisponible planifié |
| Résolu      | Incident clôturé              |

## 8. Cas d'erreur

- Données indisponibles.

- KPI incohérent.

- Erreur de rafraîchissement.

- Alerte non distribuée.

- Accès refusé.

## 9. Permissions

| Action                 | Support | Administrateur | Super Admin | Direction |
|------------------------|---------|----------------|-------------|-----------|
| Consulter les tableaux | Oui     | Oui            | Oui         | Oui       |
| Créer un dashboard     | Non     | Oui            | Oui         | Non       |
| Configurer les alertes | Non     | Oui            | Oui         | Non       |
| Exporter les données   | Oui     | Oui            | Oui         | Oui       |

## 10. Exigences non fonctionnelles

- Actualisation temps réel ou quasi temps réel.

- Disponibilité \>99,9 %.

- Temps d'affichage inférieur à 2 secondes.

- Scalabilité et haute performance.

## 11. Critères d'acceptation

- Les KPI sont exacts et actualisés.

- Les alertes sont déclenchées aux seuils définis.

- Les tableaux de bord respectent les droits d'accès.

- Les exports sont cohérents.

## 12. KPI

- Disponibilité de la plateforme.

- Temps moyen de réponse API.

- Taux de réussite des paiements.

- Taux de réussite KYC.

- Réservations par jour.

- Temps moyen de résolution des litiges.

- Nombre d'alertes critiques.
