# MFC-08 – États des lieux

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                            |
|-------------|------------------------------------------------------------------------|
| Référence   | MFC-08                                                                 |
| Domaine     | États des lieux                                                        |
| Priorité    | Critique                                                               |
| Phase       | MVP puis enrichissements                                               |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support                       |
| Dépendances | MFC-03 Véhicules, MFC-05 Réservation, MFC-07 Contrats, MFC-05H Litiges |

## 2. Objectif

Gérer les états des lieux d'entrée et de sortie afin de documenter précisément l'état du véhicule, de limiter les litiges et de fournir des preuves fiables avant et après chaque location.

## 3. Périmètre fonctionnel

- État des lieux d'entrée (check-in).

- État des lieux de sortie (check-out).

- Photos, vidéos et annotations.

- Relevé kilométrique et niveau de carburant/batterie.

- Inventaire des accessoires.

- Signature des parties.

- Comparaison des états et génération des écarts.

- Archivage des preuves.

## 4. Sous-modules

| Référence | Description                                     |
|-----------|-------------------------------------------------|
| MFC-08A   | État des lieux d'entrée                         |
| MFC-08B   | État des lieux de sortie                        |
| MFC-08C   | Photos, vidéos et preuves                       |
| MFC-08D   | Comparaison automatique et détection des écarts |
| MFC-08E   | Gestion des dommages et réserves                |
| MFC-08F   | Archivage et historique des états des lieux     |

## 5. Workflow principal

1.  Préparation de la réservation.

2.  Réalisation de l'état des lieux d'entrée.

3.  Signature des parties.

4.  Location.

5.  État des lieux de sortie.

6.  Comparaison des états.

7.  Clôture ou ouverture d'un litige.

## 6. Règles métier

- Un état des lieux d'entrée est requis avant le début de la location.

- Chaque état est lié à une réservation unique.

- Les médias sont horodatés et géolocalisés lorsque possible.

- Les écarts détectés peuvent déclencher un litige.

- Les états validés sont immuables.

## 7. Permissions

| Action                    | Locataire | Propriétaire | Administrateur |
|---------------------------|-----------|--------------|----------------|
| Créer un état des lieux   | Oui       | Oui          | Oui            |
| Signer                    | Oui       | Oui          | Oui            |
| Consulter                 | Oui       | Oui          | Oui            |
| Modifier après validation | Non       | Non          | Oui            |

## 8. Exigences non fonctionnelles

- Fonctionnement sur mobile.

- Synchronisation sécurisée des médias.

- Journal d'audit complet.

- Compatibilité avec la détection automatique des dommages (Phase 2).

## 9. Critères d'acceptation

- Chaque réservation possède un état des lieux d'entrée et de sortie.

- Les preuves sont archivées.

- Les signatures sont enregistrées.

- Les écarts sont identifiés et historisés.

## 10. KPI

- Taux de réalisation des états des lieux.

- Nombre moyen de photos par état.

- Taux de litiges liés aux dommages.

- Temps moyen de réalisation.

- Taux d'états des lieux signés.
