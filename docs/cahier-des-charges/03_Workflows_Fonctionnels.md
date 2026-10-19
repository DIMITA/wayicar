*Cahier des charges fonctionnel succinct - Guide développeur  
Version 1.0 - Août 2026*

| **Produit**             | Carpool-Wayicar                       |
|-------------------------|--------------------------------------|
| **Périmètre**           | MVP, Phase 2 et Phase 3              |
| **Nombre de workflows** | 40                                   |
| **Référence**           | Benchmark mondial P2P - juillet 2026 |

# 1. Objet et conventions

Ce document décrit les parcours fonctionnels nécessaires au développement de Wayicar. Il privilégie les flux métier, les statuts, les règles de décision et les cas d’exception. Les choix MVP s’appuient sur le benchmark joint : KYC obligatoire, états des lieux photo horodatés, avis bidirectionnels, paiement rapide via Mobile Money, calculatrice de revenus et réservation instantanée optionnelle. Le keyless et la location à la minute sont volontairement exclus du MVP.

## 1.1 Légende

| **Élément** | **Signification**        | **Exemple**       | **Attendu développeur**                                |
|-------------|--------------------------|-------------------|--------------------------------------------------------|
| Étape       | Action ou état successif | Paiement confirmé | Implémenter l’écran ou le traitement                   |
| Décision    | Condition avec branches  | KYC validé ?      | Prévoir les statuts et retours                         |
| Exception   | Échec ou cas alternatif  | OTP expiré        | Message, reprise et journalisation                     |
| Phase       | Priorité produit         | MVP               | Ne pas bloquer la Phase 1 avec une fonction ultérieure |

## 1.2 Statuts transverses recommandés

Compte : brouillon, actif, KYC_en_attente, vérifié, suspendu, fermé.  
Annonce : brouillon, en_revue, publiée, en_pause, suspendue, archivée.  
Réservation : demandée, acceptée, paiement_en_attente, confirmée, en_cours, terminée, annulée, litigieuse, clôturée.  
Paiement : initié, en_attente, réussi, échoué, expiré, remboursé, partiellement_remboursé.  
Litige : ouvert, preuves_en_attente, en_analyse, décision_rendue, exécuté, clôturé.

# 2. Cartographie des workflows

| **ID** | **Workflow**                                        | **Acteur principal**                | **Phase** |
|--------|-----------------------------------------------------|-------------------------------------|-----------|
| WF-01  | Création de compte utilisateur                      | Visiteur                            | MVP       |
| WF-02  | Connexion et récupération d’accès                   | Utilisateur                         | MVP       |
| WF-03  | Bascule Conducteur / Propriétaire                   | Utilisateur                         | MVP       |
| WF-04  | KYC conducteur                                      | Conducteur                          | MVP       |
| WF-05  | KYC propriétaire                                    | Propriétaire                        | MVP       |
| WF-06  | Création d’une annonce véhicule                     | Propriétaire                        | MVP       |
| WF-07  | Modification, pause ou archivage d’une annonce      | Propriétaire                        | MVP       |
| WF-08  | Recherche de véhicule                               | Conducteur                          | MVP       |
| WF-09  | Consultation d’une fiche véhicule                   | Conducteur                          | MVP       |
| WF-10  | Ajout aux favoris                                   | Conducteur                          | MVP       |
| WF-11  | Demande de réservation avec validation propriétaire | Conducteur / Propriétaire           | MVP       |
| WF-12  | Réservation instantanée                             | Conducteur                          | MVP       |
| WF-13  | Paiement de la réservation                          | Conducteur                          | MVP       |
| WF-14  | Gestion de la caution                               | Conducteur / Wayicar                 | MVP       |
| WF-15  | Génération et acceptation du contrat                | Conducteur / Propriétaire           | MVP       |
| WF-16  | Messagerie avant remise du véhicule                 | Conducteur / Propriétaire           | MVP       |
| WF-17  | État des lieux de départ                            | Conducteur / Propriétaire           | MVP       |
| WF-18  | Remise des clés et démarrage                        | Conducteur / Propriétaire           | MVP       |
| WF-19  | Suivi d’une location en cours                       | Conducteur / Propriétaire           | MVP       |
| WF-20  | Demande de prolongation                             | Conducteur / Propriétaire           | MVP       |
| WF-21  | Annulation par le conducteur                        | Conducteur                          | MVP       |
| WF-22  | Annulation par le propriétaire                      | Propriétaire                        | MVP       |
| WF-23  | État des lieux de retour                            | Conducteur / Propriétaire           | MVP       |
| WF-24  | Clôture normale et paiement propriétaire            | Wayicar / Propriétaire               | MVP       |
| WF-25  | Déclaration d’incident pendant la location          | Conducteur                          | MVP       |
| WF-26  | Ouverture et traitement d’un litige                 | Conducteur / Propriétaire / Support | MVP       |
| WF-27  | Avis bidirectionnels                                | Conducteur / Propriétaire           | MVP       |
| WF-28  | Attribution de badges de réputation                 | Système / Admin                     | MVP       |
| WF-29  | Support WhatsApp et ticketing                       | Utilisateur / Support               | MVP       |
| WF-30  | Administration KYC                                  | Agent KYC / Admin                   | MVP       |
| WF-31  | Modération d’une annonce                            | Admin / Support                     | MVP       |
| WF-32  | Gestion d’un remboursement                          | Support / Finance                   | MVP       |
| WF-33  | Calculatrice de revenus propriétaire                | Visiteur / Propriétaire             | MVP       |
| WF-34  | Suggestion de prix                                  | Propriétaire                        | Phase 2   |
| WF-35  | Livraison à domicile ou aéroport                    | Conducteur / Propriétaire / Agent   | Phase 2   |
| WF-36  | Gestion multi-véhicules                             | Propriétaire professionnel          | Phase 2   |
| WF-37  | Parrainage et coupon                                | Utilisateur                         | Phase 2   |
| WF-38  | Gestion d’un traceur GPS optionnel                  | Propriétaire / Support              | Phase 2   |
| WF-39  | Scoring fraude et revue renforcée                   | Système / Risque                    | Phase 3   |
| WF-40  | Gestion de flotte entreprise                        | Entreprise / Admin                  | Phase 3   |

# WF-01 - Création de compte utilisateur

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Visiteur             | MVP       | À implémenter           |

## Workflow nominal

1.  Ouvrir l’application

2.  Choisir « Créer un compte »

3.  Saisir téléphone et/ou e-mail

4.  Recevoir et saisir l’OTP

5.  Créer le mot de passe

6.  Accepter CGU et politique de confidentialité

7.  Créer le profil minimal

8.  Accéder à l’accueil

## Décisions et exceptions

- OTP expiré ou incorrect : nouvelle tentative limitée

- Téléphone/e-mail déjà utilisé : proposer la connexion

- CGU non acceptées : blocage de la création

## Résultat attendu

Le workflow « Création de compte utilisateur » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-02 - Connexion et récupération d’accès

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Utilisateur          | MVP       | À implémenter           |

## Workflow nominal

9.  Saisir identifiant

10. Saisir mot de passe ou demander OTP

11. Vérifier les informations

12. Ouvrir la session

13. En cas d’oubli : demander réinitialisation

14. Valider OTP

15. Définir un nouveau mot de passe

## Décisions et exceptions

- Après plusieurs échecs : verrouillage temporaire

- Compte suspendu : accès refusé avec message support

## Résultat attendu

Le workflow « Connexion et récupération d’accès » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-03 - Bascule Conducteur / Propriétaire

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Utilisateur          | MVP       | À implémenter           |

## Workflow nominal

16. Ouvrir le profil

17. Choisir le mode Conducteur ou Propriétaire

18. Vérifier les prérequis du rôle

19. Afficher le tableau de bord correspondant

## Décisions et exceptions

- Un même compte peut cumuler les deux rôles

- Le mode Propriétaire exige au moins un véhicule publié ou en brouillon

## Résultat attendu

Le workflow « Bascule Conducteur / Propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-04 - KYC conducteur

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

20. Démarrer la vérification

21. Téléverser pièce d’identité

22. Téléverser permis de conduire

23. Prendre un selfie

24. Contrôle de lisibilité et cohérence

25. Soumettre le dossier

26. Revue automatique ou manuelle

27. Valider, rejeter ou demander correction

## Décisions et exceptions

- Réservation impossible tant que le KYC n’est pas validé

- Document expiré : rejet

- Nom incohérent : revue manuelle

## Résultat attendu

Le workflow « KYC conducteur » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-05 - KYC propriétaire

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Propriétaire         | MVP       | À implémenter           |

## Workflow nominal

28. Démarrer la vérification

29. Téléverser pièce d’identité

30. Fournir coordonnées de paiement Mobile Money

31. Soumettre

32. Contrôle

33. Valider ou demander correction

## Décisions et exceptions

- Publication possible en brouillon avant validation

- Mise en ligne et paiement propriétaire interdits sans KYC validé

## Résultat attendu

Le workflow « KYC propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-06 - Création d’une annonce véhicule

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Propriétaire         | MVP       | À implémenter           |

## Workflow nominal

34. Choisir « Ajouter un véhicule »

35. Saisir immatriculation et caractéristiques

36. Téléverser carte grise et documents requis

37. Ajouter photos

38. Définir prix, caution, kilométrage et règles

39. Définir localisation et disponibilités

40. Choisir réservation instantanée ou sur demande

41. Prévisualiser

42. Soumettre à validation

43. Publier

## Décisions et exceptions

- Annonce non publiable si informations obligatoires manquantes

- Documents expirés : blocage

- Photos insuffisantes : blocage

## Résultat attendu

Le workflow « Création d’une annonce véhicule » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-07 - Modification, pause ou archivage d’une annonce

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Propriétaire         | MVP       | À implémenter           |

## Workflow nominal

44. Ouvrir l’annonce

45. Modifier contenu ou disponibilité

46. Enregistrer

47. Revalider si champ sensible modifié

48. Publier la mise à jour, mettre en pause ou archiver

## Décisions et exceptions

- Une réservation confirmée ne peut pas être rendue indisponible

- Modification du prix sans effet sur les réservations déjà confirmées

## Résultat attendu

Le workflow « Modification, pause ou archivage d’une annonce » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-08 - Recherche de véhicule

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

49. Saisir lieu, dates et heures

50. Lancer la recherche

51. Afficher véhicules disponibles

52. Appliquer filtres

53. Trier les résultats

54. Ouvrir une fiche véhicule

## Décisions et exceptions

- Afficher uniquement les véhicules compatibles avec les dates

- Réseau faible : conserver les derniers résultats et indiquer leur fraîcheur

## Résultat attendu

Le workflow « Recherche de véhicule » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-09 - Consultation d’une fiche véhicule

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

55. Afficher photos et caractéristiques

56. Afficher prix total estimé

57. Afficher conditions, caution et kilométrage

58. Afficher note et badges du propriétaire

59. Vérifier disponibilité

60. Choisir dates et lancer la réservation

## Décisions et exceptions

- Le prix total inclut frais obligatoires avant confirmation

- Les coordonnées privées du propriétaire restent masquées avant confirmation

## Résultat attendu

Le workflow « Consultation d’une fiche véhicule » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-10 - Ajout aux favoris

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

61. Ouvrir une fiche

62. Cliquer sur « Favori »

63. Enregistrer dans la liste personnelle

64. Retirer si nécessaire

## Décisions et exceptions

- Fonction réservée aux utilisateurs connectés

## Résultat attendu

Le workflow « Ajout aux favoris » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-11 - Demande de réservation avec validation propriétaire

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

65. Conducteur sélectionne véhicule et dates

66. Système vérifie KYC et disponibilité

67. Calcul du prix et de la caution

68. Conducteur envoie la demande

69. Propriétaire reçoit notification

70. Propriétaire accepte ou refuse avant échéance

71. Si acceptée : passage au paiement

72. Si refusée/expirée : clôture et proposition d’alternatives

## Décisions et exceptions

- Créneau bloqué temporairement pendant la décision

- Acceptation expirée si paiement non réalisé dans le délai

## Résultat attendu

Le workflow « Demande de réservation avec validation propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-12 - Réservation instantanée

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

73. Sélectionner véhicule éligible

74. Vérifier KYC, disponibilité et règles

75. Calculer prix et caution

76. Confirmer les conditions

77. Passer directement au paiement

78. Confirmer la réservation

## Décisions et exceptions

- Disponible uniquement si activée par le propriétaire

- Blocage automatique si critères de risque non respectés

## Résultat attendu

Le workflow « Réservation instantanée » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-13 - Paiement de la réservation

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

79. Choisir Mobile Money

80. Saisir ou confirmer le numéro

81. Initier la transaction

82. Recevoir confirmation opérateur

83. Vérifier le statut via prestataire

84. Confirmer la réservation

85. Générer reçu

## Décisions et exceptions

- Statut unique : en attente, réussi, échoué ou expiré

- Aucune confirmation sans retour positif du prestataire

- Double débit : détection et traitement automatique ou support

## Résultat attendu

Le workflow « Paiement de la réservation » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-14 - Gestion de la caution

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur / Wayicar  | MVP       | À implémenter           |

## Workflow nominal

86. Calculer le montant

87. Afficher les conditions

88. Autoriser ou collecter la caution

89. Placer la somme en séquestre selon le montage retenu

90. Maintenir jusqu’à clôture

91. Libérer totalement ou partiellement

92. Notifier les parties

## Décisions et exceptions

- Caution séparée du revenu propriétaire

- Toute retenue doit être justifiée par un dossier de litige

## Résultat attendu

Le workflow « Gestion de la caution » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-15 - Génération et acceptation du contrat

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

93. Paiement confirmé

94. Générer contrat avec données de la réservation

95. Présenter le document

96. Chaque partie accepte ou signe

97. Horodater et archiver

98. Rendre le contrat téléchargeable

## Décisions et exceptions

- Contrat immuable après signature

- Toute modification crée un avenant

## Résultat attendu

Le workflow « Génération et acceptation du contrat » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-16 - Messagerie avant remise du véhicule

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

99. Réservation confirmée

100. Ouvrir la conversation

101. Échanger sur lieu et heure de remise

102. Partager informations autorisées

103. Recevoir rappels automatiques

## Décisions et exceptions

- Conserver l’historique pour support

- Bloquer ou masquer les contenus interdits si nécessaire

## Résultat attendu

Le workflow « Messagerie avant remise du véhicule » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-17 - État des lieux de départ

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

104. Ouvrir la réservation le jour du départ

105. Vérifier identité des parties

106. Saisir kilométrage et carburant

107. Prendre photos guidées

108. Signaler dommages existants

109. Horodater et géolocaliser

110. Les deux parties valident

111. Démarrer la location

## Décisions et exceptions

- Impossible de démarrer sans état des lieux complet

- Mode hors ligne : stockage local puis synchronisation différée

- Les photos originales doivent être conservées côté serveur

## Résultat attendu

Le workflow « État des lieux de départ » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-18 - Remise des clés et démarrage

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

112. État des lieux validé

113. Remettre les clés en main propre

114. Confirmer la remise dans l’application

115. Passer la réservation au statut « En cours »

## Décisions et exceptions

- Pas de keyless en MVP

- La remise humaine est le point de contrôle final

## Résultat attendu

Le workflow « Remise des clés et démarrage » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-19 - Suivi d’une location en cours

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

116. Afficher temps restant

117. Accéder au contrat et à l’assistance

118. Envoyer un message

119. Déclarer incident ou demander prolongation

120. Recevoir rappels de restitution

## Décisions et exceptions

- Les données GPS ne sont utilisées que si un dispositif et un consentement valides existent

## Résultat attendu

Le workflow « Suivi d’une location en cours » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-20 - Demande de prolongation

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

121. Conducteur choisit nouvelle date/heure

122. Système vérifie la disponibilité

123. Calculer le supplément

124. Envoyer la demande

125. Propriétaire accepte ou refuse

126. Si acceptée : paiement complémentaire

127. Mettre à jour contrat et calendrier

## Décisions et exceptions

- Prolongation impossible si réservation suivante incompatible

- Aucune prolongation sans paiement confirmé

## Résultat attendu

Le workflow « Demande de prolongation » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-21 - Annulation par le conducteur

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

128. Ouvrir la réservation

129. Choisir « Annuler »

130. Afficher frais et remboursement estimé

131. Confirmer le motif

132. Calculer remboursement

133. Libérer le créneau

134. Notifier le propriétaire

## Décisions et exceptions

- Politique variable selon délai avant départ

- Les frais déjà engagés peuvent rester non remboursables

## Résultat attendu

Le workflow « Annulation par le conducteur » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-22 - Annulation par le propriétaire

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Propriétaire         | MVP       | À implémenter           |

## Workflow nominal

135. Ouvrir la réservation

136. Choisir « Annuler »

137. Saisir motif

138. Confirmer

139. Rembourser le conducteur

140. Déclencher recherche d’alternative

141. Appliquer éventuelle pénalité au propriétaire

## Décisions et exceptions

- Annulations répétées affectent le badge et le classement

- Cas de force majeure soumis au support

## Résultat attendu

Le workflow « Annulation par le propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-23 - État des lieux de retour

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

142. Ouvrir la réservation

143. Saisir kilométrage et carburant

144. Prendre photos guidées

145. Comparer avec état initial

146. Signaler nouveaux dommages ou frais

147. Valider par les parties

148. Clôturer sans réserve ou ouvrir un litige

## Décisions et exceptions

- Mode hors ligne autorisé avec synchronisation différée

- Toute divergence doit rester documentée

## Résultat attendu

Le workflow « État des lieux de retour » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-24 - Clôture normale et paiement propriétaire

| **Acteur principal**  | **Phase** | **Statut de référence** |
|-----------------------|-----------|-------------------------|
| Wayicar / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

149. Retour validé sans litige

150. Calculer revenu net et commission

151. Libérer la caution

152. Initier le reversement Mobile Money

153. Confirmer le paiement

154. Émettre relevé de transaction

155. Inviter aux avis

## Décisions et exceptions

- Objectif de reversement : moins de 24 h après la fin du trajet

- Paiement bloqué si compte propriétaire non vérifié

## Résultat attendu

Le workflow « Clôture normale et paiement propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-25 - Déclaration d’incident pendant la location

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Conducteur           | MVP       | À implémenter           |

## Workflow nominal

156. Ouvrir « Assistance »

157. Choisir type d’incident

158. Décrire les faits

159. Ajouter photos, vidéo ou documents

160. Partager localisation si autorisée

161. Recevoir consignes

162. Créer ticket support

## Décisions et exceptions

- Urgence corporelle : afficher les numéros d’urgence avant toute autre étape

- Les preuves sont horodatées

## Résultat attendu

Le workflow « Déclaration d’incident pendant la location » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-26 - Ouverture et traitement d’un litige

| **Acteur principal**                | **Phase** | **Statut de référence** |
|-------------------------------------|-----------|-------------------------|
| Conducteur / Propriétaire / Support | MVP       | À implémenter           |

## Workflow nominal

163. Une partie ouvre le litige

164. Choisir motif et montant contesté

165. Déposer preuves

166. Notifier l’autre partie

167. Permettre réponse contradictoire

168. Support analyse le dossier

169. Décider : rejet, accord, retenue ou remboursement

170. Exécuter la décision

171. Clôturer et archiver

## Décisions et exceptions

- Délai maximal d’ouverture défini après le retour

- Aucune retenue sur caution sans décision documentée

- Journal d’audit obligatoire

## Résultat attendu

Le workflow « Ouverture et traitement d’un litige » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-27 - Avis bidirectionnels

| **Acteur principal**      | **Phase** | **Statut de référence** |
|---------------------------|-----------|-------------------------|
| Conducteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

172. Location clôturée

173. Chaque partie reçoit une invitation

174. Attribuer note et commentaire

175. Soumettre

176. Masquer les avis jusqu’à la réponse ou expiration du délai

177. Publier simultanément

178. Mettre à jour la réputation

## Décisions et exceptions

- Avis uniquement après une location réelle

- Contenu signalable et modérable

- Une seule modification possible dans un délai limité

## Résultat attendu

Le workflow « Avis bidirectionnels » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-28 - Attribution de badges de réputation

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Système / Admin      | MVP       | À implémenter           |

## Workflow nominal

179. Calcul périodique des critères

180. Vérifier nombre de locations, note, annulations et réactivité

181. Attribuer, maintenir ou retirer le badge

182. Notifier l’utilisateur

183. Afficher sur le profil et les annonces

## Décisions et exceptions

- Critères transparents et versionnés

- Retrait possible en cas de fraude ou suspension

## Résultat attendu

Le workflow « Attribution de badges de réputation » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-29 - Support WhatsApp et ticketing

| **Acteur principal**  | **Phase** | **Statut de référence** |
|-----------------------|-----------|-------------------------|
| Utilisateur / Support | MVP       | À implémenter           |

## Workflow nominal

184. Utilisateur clique sur assistance

185. Choisir sujet

186. Basculer vers WhatsApp ou formulaire interne

187. Créer un ticket avec contexte

188. Agent traite

189. Demander informations complémentaires

190. Résoudre et clôturer

191. Mesurer satisfaction

## Décisions et exceptions

- Les données sensibles ne doivent pas être demandées en clair sans nécessité

- Le ticket conserve le lien avec la réservation

## Résultat attendu

Le workflow « Support WhatsApp et ticketing » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-30 - Administration KYC

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Agent KYC / Admin    | MVP       | À implémenter           |

## Workflow nominal

192. Afficher dossiers en attente

193. Consulter documents

194. Comparer données

195. Valider, rejeter ou demander correction

196. Journaliser la décision

197. Notifier l’utilisateur

## Décisions et exceptions

- Séparation des rôles recommandée

- Toute décision manuelle est tracée

## Résultat attendu

Le workflow « Administration KYC » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-31 - Modération d’une annonce

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Admin / Support      | MVP       | À implémenter           |

## Workflow nominal

198. Détection automatique ou signalement

199. Mettre l’annonce en revue

200. Contrôler documents et contenu

201. Demander correction, suspendre ou valider

202. Notifier le propriétaire

## Décisions et exceptions

- Suspension immédiate possible en cas de risque grave

- Conserver les preuves et motifs

## Résultat attendu

Le workflow « Modération d’une annonce » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-32 - Gestion d’un remboursement

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Support / Finance    | MVP       | À implémenter           |

## Workflow nominal

203. Identifier transaction

204. Calculer montant remboursable

205. Obtenir validation si seuil dépassé

206. Initier remboursement

207. Suivre statut prestataire

208. Notifier utilisateur

209. Archiver justificatif

## Décisions et exceptions

- Pas de remboursement supérieur au montant encaissé

- Double validation au-delà d’un seuil

## Résultat attendu

Le workflow « Gestion d’un remboursement » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-33 - Calculatrice de revenus propriétaire

| **Acteur principal**    | **Phase** | **Statut de référence** |
|-------------------------|-----------|-------------------------|
| Visiteur / Propriétaire | MVP       | À implémenter           |

## Workflow nominal

210. Choisir modèle/catégorie de véhicule

211. Saisir ville et disponibilité mensuelle

212. Appliquer hypothèses de prix et taux d’occupation

213. Afficher estimation brute, commission et net

214. Inviter à publier le véhicule

## Décisions et exceptions

- Résultat présenté comme estimation non garantie

- Hypothèses visibles et modifiables

## Résultat attendu

Le workflow « Calculatrice de revenus propriétaire » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-34 - Suggestion de prix

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Propriétaire         | Phase 2   | À implémenter           |

## Workflow nominal

215. Saisir véhicule, zone et dates

216. Analyser catégorie, saison et demande

217. Afficher fourchette recommandée

218. Propriétaire accepte ou modifie

219. Enregistrer le prix

## Décisions et exceptions

- La décision finale appartient au propriétaire

- Commencer par règles simples avant IA dynamique

## Résultat attendu

Le workflow « Suggestion de prix » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-35 - Livraison à domicile ou aéroport

| **Acteur principal**              | **Phase** | **Statut de référence** |
|-----------------------------------|-----------|-------------------------|
| Conducteur / Propriétaire / Agent | Phase 2   | À implémenter           |

## Workflow nominal

220. Conducteur sélectionne l’option

221. Choisir lieu et horaire

222. Calculer frais

223. Propriétaire ou agent confirme

224. Ajouter au paiement

225. Organiser la remise

226. Confirmer la livraison

## Décisions et exceptions

- Zone de service limitée

- Frais visibles avant paiement

- Agent Wayicar soumis à habilitation

## Résultat attendu

Le workflow « Livraison à domicile ou aéroport » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-36 - Gestion multi-véhicules

| **Acteur principal**       | **Phase** | **Statut de référence** |
|----------------------------|-----------|-------------------------|
| Propriétaire professionnel | Phase 2   | À implémenter           |

## Workflow nominal

227. Ouvrir tableau de bord flotte

228. Ajouter ou importer véhicules

229. Affecter disponibilités et prix

230. Consulter réservations

231. Bloquer des créneaux

232. Exporter revenus et performance

## Décisions et exceptions

- Permissions par gestionnaire

- Chaque véhicule conserve son dossier documentaire

## Résultat attendu

Le workflow « Gestion multi-véhicules » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-37 - Parrainage et coupon

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Utilisateur          | Phase 2   | À implémenter           |

## Workflow nominal

233. Partager code

234. Nouveau membre s’inscrit

235. Vérifier conditions

236. Créditer avantage après événement déclencheur

237. Utiliser coupon lors d’un paiement

## Décisions et exceptions

- Interdiction de l’auto-parrainage

- Une seule attribution par nouveau compte vérifié

## Résultat attendu

Le workflow « Parrainage et coupon » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-38 - Gestion d’un traceur GPS optionnel

| **Acteur principal**   | **Phase** | **Statut de référence** |
|------------------------|-----------|-------------------------|
| Propriétaire / Support | Phase 2   | À implémenter           |

## Workflow nominal

238. Propriétaire demande installation

239. Enregistrer identifiant du traceur

240. Recueillir consentements requis

241. Activer pour les locations éligibles

242. Consulter position selon règles

243. Désactiver ou retirer

## Décisions et exceptions

- Pas de suivi secret

- Accès journalisé et limité aux finalités autorisées

## Résultat attendu

Le workflow « Gestion d’un traceur GPS optionnel » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-39 - Scoring fraude et revue renforcée

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Système / Risque     | Phase 3   | À implémenter           |

## Workflow nominal

244. Analyser signaux de compte, paiement et réservation

245. Calculer score de risque

246. Autoriser, bloquer ou soumettre à revue

247. Agent décide

248. Mettre à jour le modèle et le dossier

## Décisions et exceptions

- Le score ne doit pas être l’unique base d’une sanction définitive

- Traçabilité et droit de contestation

## Résultat attendu

Le workflow « Scoring fraude et revue renforcée » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.

# WF-40 - Gestion de flotte entreprise

| **Acteur principal** | **Phase** | **Statut de référence** |
|----------------------|-----------|-------------------------|
| Entreprise / Admin   | Phase 3   | À implémenter           |

## Workflow nominal

249. Créer compte entreprise

250. Ajouter gestionnaires et conducteurs

251. Définir politiques de réservation

252. Centraliser facturation

253. Suivre dépenses et usages

254. Exporter rapports

## Décisions et exceptions

- Séparation des budgets et permissions

- Accès limité aux données de l’entreprise

## Résultat attendu

Le workflow « Gestion de flotte entreprise » doit produire un état final explicite, une notification aux acteurs concernés et une trace d’audit pour les opérations sensibles.

## Points d’implémentation

Prévoir : validation côté client et serveur, idempotence des opérations critiques, gestion des reprises réseau, journalisation, notifications et contrôle des permissions.
