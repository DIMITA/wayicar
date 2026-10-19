# 06. Toutes les règles métier (Version initiale)

Ce document présente une première version synthétique des principales règles métier de la plateforme Wayicar. Il constitue une base de travail qui sera enrichie dans un Business Rules Catalogue détaillé.

## BR-01 Comptes & Authentification

- Un utilisateur ne peut posséder qu'un seul compte actif par adresse e-mail.

- La vérification de l'adresse e-mail est obligatoire avant toute réservation.

- Le KYC est requis avant de publier un véhicule ou de finaliser une location.

## BR-02 Véhicules

- Un véhicule ne peut être publié qu'avec tous les documents obligatoires valides.

- Un véhicule en maintenance est automatiquement indisponible.

- Les informations du véhicule doivent rester cohérentes avec les documents fournis.

## BR-03 Réservations

- Une réservation ne peut être créée que si le véhicule est disponible.

- Deux réservations ne peuvent jamais se chevaucher pour un même véhicule.

- Le propriétaire peut accepter ou refuser une demande dans le délai défini par la plateforme.

## BR-04 Paiements

- Le paiement doit être autorisé avant le début de la location.

- La commission de la plateforme est calculée automatiquement.

- La caution est bloquée, libérée ou retenue selon les règles applicables.

## BR-05 États des lieux

- Un état des lieux est réalisé au départ et au retour.

- Les photos sont horodatées et associées à la réservation.

- Les signatures électroniques sont conservées.

## BR-06 Avis & Réputation

- Seuls les utilisateurs ayant effectué une location peuvent publier un avis.

- La note moyenne est recalculée automatiquement après chaque nouvel avis.

- Les avis peuvent être signalés pour modération.

## BR-07 Litiges

- Tout litige est rattaché à une réservation.

- Les pièces justificatives sont conservées jusqu'à la clôture du dossier.

- Les décisions sont historisées.

## BR-08 Notifications

- Les événements critiques génèrent des notifications automatiques.

- Les préférences utilisateur sont respectées sauf pour les alertes obligatoires.

## BR-09 Administration & Sécurité

- Toutes les actions sensibles sont enregistrées dans un journal d'audit.

- Les permissions sont gérées par rôles.

- Les données personnelles sont protégées conformément aux exigences réglementaires.

## Principes généraux

- Les règles métier priment sur les préférences utilisateur en cas de conflit.

- Chaque opération critique est traçable.

- Les règles sont centralisées et versionnées.

- Les évolutions sont validées avant mise en production.
