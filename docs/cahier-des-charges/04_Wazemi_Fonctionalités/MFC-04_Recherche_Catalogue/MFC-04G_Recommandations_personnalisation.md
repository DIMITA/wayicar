# MFC-04G – Recommandations et personnalisation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                           |
|-------------|---------------------------------------|
| Référence   | MFC-04G                               |
| Domaine     | Recherche & Personnalisation          |
| Priorité    | Phase 2                               |
| Acteurs     | Visiteur, Utilisateur, Administrateur |
| Dépendances | MFC-04A à MFC-04F, MFC-03, MFC-05     |

## 2. Objectif

Personnaliser l'expérience de recherche en proposant des véhicules pertinents selon les préférences, le comportement et le contexte de l'utilisateur, tout en conservant la transparence et le contrôle de celui-ci.

## 3. Périmètre fonctionnel

- Recommandations personnalisées de véhicules.

- Suggestions basées sur les recherches récentes.

- Suggestions basées sur les favoris et réservations passées.

- Recommandations selon la localisation et les dates.

- Mise en avant d'offres promotionnelles pertinentes.

- Personnalisation de la page d'accueil.

- Possibilité de désactiver la personnalisation.

## 4. Sources utilisées

- Historique des recherches.

- Historique des réservations.

- Favoris.

- Préférences utilisateur.

- Disponibilité des véhicules.

- Popularité des annonces.

- Données contextuelles (saison, localisation, événements locaux).

## 5. Workflow principal

1.  Connexion de l'utilisateur ou détection d'un visiteur.

2.  Collecte des préférences disponibles.

3.  Calcul des recommandations.

4.  Affichage des suggestions dans le catalogue et la page d'accueil.

5.  Mise à jour continue selon les interactions.

## 6. Règles métier

- Les recommandations ne proposent que des véhicules disponibles.

- Les utilisateurs peuvent consulter des résultats non personnalisés.

- Les données utilisées respectent les règles de confidentialité.

- Les recommandations sont recalculées régulièrement.

- Les contenus sponsorisés sont clairement identifiés.

## 7. Types de recommandations

- Pour vous.

- Véhicules similaires.

- Recommandés près de vous.

- Les plus populaires.

- Nouveautés.

- Meilleur rapport qualité/prix.

- Promotions du moment.

## 8. Permissions

| Action                          | Visiteur         | Utilisateur | Administrateur |
|---------------------------------|------------------|-------------|----------------|
| Recevoir des recommandations    | Oui (génériques) | Oui         | Oui            |
| Personnaliser les préférences   | Non              | Oui         | Oui            |
| Désactiver la personnalisation  | Non              | Oui         | Oui            |
| Configurer les règles du moteur | Non              | Non         | Oui            |

## 9. Notifications

- Nouvelle recommandation pertinente.

- Promotion correspondant aux préférences.

- Véhicule favori de nouveau disponible.

## 10. Exigences non fonctionnelles

- Temps de calcul compatible avec un affichage en temps réel.

- Architecture évolutive pour intégrer des modèles IA.

- Explicabilité des recommandations lorsque possible.

- Respect des réglementations sur la protection des données.

## 11. Critères d'acceptation

- Les recommandations affichent uniquement des véhicules éligibles.

- Les préférences utilisateur influencent les suggestions.

- La désactivation de la personnalisation est prise en compte immédiatement.

- Les recommandations sont mises à jour après des interactions significatives.

## 12. KPI

- Taux de clic sur les recommandations.

- Taux de conversion Recommandation → Réservation.

- Nombre moyen de recommandations consultées.

- Taux d'utilisation de la personnalisation.

- Précision perçue des recommandations (feedback utilisateur).
