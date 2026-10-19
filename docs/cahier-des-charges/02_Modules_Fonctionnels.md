**Wayicar**

**Cahier des charges fonctionnel succinct**

**MODULES FONCTIONNELS**

*Objectifs · Fonctionnalités · Workflows · Règles métier · Permissions*

Version 1.0 · Août 2026

# Mode d’emploi

Ce document fournit au développeur une vue fonctionnelle concise des modules à construire pour Wayicar. Chaque module précise le résultat attendu, les fonctions minimales, le parcours principal, les règles métier et les droits d’accès. Les choix de Phase 1 privilégient le « stack de confiance » identifié dans le benchmark : KYC, preuves photo, réputation et circulation rapide de l’argent via Mobile Money.

## Priorisation

| **Phase** | **Finalité**                              | **Exemples**                                                                             |
|-----------|-------------------------------------------|------------------------------------------------------------------------------------------|
| MVP       | Lancer une location complète et sécurisée | KYC, annonce, recherche, réservation, paiement, contrat, états des lieux, avis, litiges. |
| Phase 2   | Améliorer conversion et revenu moyen      | Prix suggéré, livraison, wallet, promotions, demi-journée, tableau de bord avancé.       |
| Phase 3   | Industrialiser et étendre                 | Flottes, assurance intégrée, API partenaires, scoring, détection de fraude.              |

## Cartographie des modules

- 1\. Comptes, authentification et profils — MVP

- 2\. KYC et vérification des utilisateurs — MVP

- 3\. Gestion et publication des véhicules — MVP

- 4\. Recherche, découverte et fiche véhicule — MVP

- 5\. Réservation et calendrier — MVP

- 6\. Paiement, caution et reversement propriétaire — MVP

- 7\. Contrat et documents de location — MVP

- 8\. Départ, état des lieux et retour — MVP

- 9\. Messagerie et notifications — MVP

- 10\. Avis, notation et badges de confiance — MVP

- 11\. Support, incidents et litiges — MVP

- 12\. Tableau de bord propriétaire et revenus — MVP enrichi / Phase 2

- 13\. Administration, modération et paramétrage — MVP

- 14\. Reporting, sécurité et traçabilité — MVP puis évolutif

Source de cadrage : benchmark mondial carPool, juillet 2026, notamment la matrice de transposition au Bénin et la synthèse du « stack de confiance ».

# 1. Comptes, authentification et profils

**Phase cible : MVP**

## Objectif

Permettre à une personne de créer un compte unique, de s’authentifier et de basculer entre les usages conducteur et propriétaire sans multiplier les comptes.

## Fonctionnalités

- Inscription par numéro de téléphone avec code OTP.

- Connexion et déconnexion.

- Récupération d’accès par OTP.

- Création et mise à jour du profil : nom, photo, téléphone, e-mail, langue et adresse.

- Bascule de rôle Conducteur / Propriétaire dans une application unifiée.

- Acceptation des CGU et de la politique de confidentialité.

- Suspension et suppression du compte.

## Workflow principal

1.  L’utilisateur saisit son numéro de téléphone.

2.  Le système envoie un OTP par SMS, avec possibilité de secours via WhatsApp.

3.  L’utilisateur valide l’OTP et complète son profil minimal.

4.  Le système crée le compte avec le rôle Conducteur par défaut.

5.  L’utilisateur peut activer ultérieurement le rôle Propriétaire.

## Règles métier

| **ID**     | **Règle métier**                                                                       |
|------------|----------------------------------------------------------------------------------------|
| RG-AUTH-01 | Un numéro de téléphone ne peut être lié qu’à un seul compte actif.                     |
| RG-AUTH-02 | Les opérations sensibles nécessitent une session authentifiée récente.                 |
| RG-AUTH-03 | La suppression du compte est bloquée lorsqu’une réservation ou un litige est en cours. |
| RG-AUTH-04 | Le changement de numéro de téléphone exige une double vérification.                    |

## Permissions

| **Acteur**     | **Accès**                                                          | **Limites**                                      |
|----------------|--------------------------------------------------------------------|--------------------------------------------------|
| Visiteur       | Créer un compte et consulter le catalogue public.                  | Aucune réservation ni publication.               |
| Utilisateur    | Gérer son propre profil.                                           | Aucun accès aux données d’un tiers.              |
| Support        | Consulter les informations nécessaires au traitement d’un dossier. | Pas de modification d’identité sans traçabilité. |
| Administrateur | Suspendre, réactiver ou anonymiser un compte.                      | Toute action doit être journalisée.              |

# 2. KYC et vérification des utilisateurs

**Phase cible : MVP**

## Objectif

Verrouiller l’accès aux réservations et à la publication tant que l’identité, le permis et les justificatifs requis ne sont pas validés.

## Fonctionnalités

- Collecte d’une pièce d’identité.

- Collecte du permis de conduire pour les conducteurs.

- Selfie de contrôle.

- Contrôle de lisibilité, validité et cohérence des données.

- Statuts : non démarré, en cours, à corriger, validé, rejeté, expiré.

- Relance automatique avant expiration des documents.

- Revue manuelle par un opérateur habilité.

## Workflow principal

6.  L’utilisateur démarre la vérification depuis son profil.

7.  Il photographie ou téléverse les documents requis.

8.  Il réalise un selfie.

9.  Le système vérifie la complétude et transmet le dossier au moteur KYC ou à l’opérateur.

10. Le dossier est validé, retourné pour correction ou rejeté.

11. L’utilisateur reçoit une notification et ses droits sont mis à jour.

## Règles métier

| **ID**    | **Règle métier**                                                             |
|-----------|------------------------------------------------------------------------------|
| RG-KYC-01 | Le KYC conducteur doit être validé avant la première demande de réservation. |
| RG-KYC-02 | Le propriétaire doit être vérifié avant publication effective d’un véhicule. |
| RG-KYC-03 | Un permis expiré ou non compatible bloque toute nouvelle location.           |
| RG-KYC-04 | Les documents KYC ne sont visibles que par les rôles habilités.              |
| RG-KYC-05 | Toute décision manuelle doit comporter un motif.                             |

## Permissions

| **Acteur**     | **Accès**                                             | **Limites**                             |
|----------------|-------------------------------------------------------|-----------------------------------------|
| Conducteur     | Soumettre et consulter son statut KYC.                | Ne peut pas valider son propre dossier. |
| Propriétaire   | Soumettre son identité et les justificatifs requis.   | Ne peut pas publier avant validation.   |
| Opérateur KYC  | Consulter, approuver, demander correction ou rejeter. | Accès limité aux dossiers affectés.     |
| Administrateur | Configurer les documents et superviser les décisions. | Actions auditées.                       |

## Notes de réalisation

- Prévoir la reprise d’un téléversement interrompu et la compression des images pour réseau instable.

# 3. Gestion et publication des véhicules

**Phase cible : MVP**

## Objectif

Permettre au propriétaire de créer une annonce fiable, complète et vérifiable avant sa mise en ligne.

## Fonctionnalités

- Création d’un brouillon véhicule.

- Saisie : marque, modèle, année, catégorie, transmission, carburant, places, kilométrage.

- Téléversement de la carte grise et des justificatifs exigés.

- Ajout et ordre des photos.

- Définition du prix, de la caution, du kilométrage inclus et des conditions.

- Définition du lieu de remise et des options de livraison.

- Calendrier de disponibilité.

- Soumission à modération, publication, suspension et archivage.

## Workflow principal

12. Le propriétaire crée une annonce brouillon.

13. Il complète les informations, documents, photos, prix et disponibilités.

14. Le système contrôle les champs obligatoires.

15. Le propriétaire soumet l’annonce.

16. Un modérateur valide ou retourne l’annonce pour correction.

17. L’annonce validée devient visible dans la recherche.

## Règles métier

| **ID**    | **Règle métier**                                                                    |
|-----------|-------------------------------------------------------------------------------------|
| RG-VEH-01 | Un véhicule ne peut être publié sans propriétaire KYC validé.                       |
| RG-VEH-02 | La carte grise et l’identité du déclarant doivent être cohérentes ou justifiées.    |
| RG-VEH-03 | Une annonce publiée doit contenir un minimum de photos défini par l’administration. |
| RG-VEH-04 | Le propriétaire ne peut pas rendre disponible un créneau déjà réservé.              |
| RG-VEH-05 | Toute modification sensible peut déclencher une nouvelle modération.                |

## Permissions

| **Acteur**     | **Accès**                                                        | **Limites**                               |
|----------------|------------------------------------------------------------------|-------------------------------------------|
| Propriétaire   | Créer, modifier, soumettre, suspendre et archiver ses véhicules. | Aucun accès aux véhicules d’un tiers.     |
| Modérateur     | Valider, rejeter ou demander correction.                         | Ne peut pas modifier le prix sans accord. |
| Administrateur | Configurer catégories, critères et statuts.                      | Actions journalisées.                     |
| Conducteur     | Consulter les annonces publiées.                                 | Aucun accès aux documents internes.       |

# 4. Recherche, découverte et fiche véhicule

**Phase cible : MVP**

## Objectif

Permettre au conducteur de trouver rapidement un véhicule disponible et de comprendre le prix, les conditions et le niveau de confiance avant de réserver.

## Fonctionnalités

- Recherche par ville ou zone et dates.

- Filtres : prix, catégorie, transmission, carburant, places, livraison, réservation instantanée.

- Tri : pertinence, prix, note, distance.

- Carte et liste.

- Favoris.

- Sections éditorialisées : véhicules populaires, mieux notés, hôtes vérifiés.

- Fiche véhicule : photos, prix détaillé, caution, règles, avis, badge propriétaire et disponibilité.

## Workflow principal

18. Le conducteur renseigne le lieu et les dates.

19. Le système retourne uniquement les véhicules compatibles et disponibles.

20. Le conducteur applique des filtres ou trie les résultats.

21. Il ouvre une fiche véhicule.

22. Le système affiche le prix total estimé et les conditions.

23. Le conducteur poursuit vers la réservation.

## Règles métier

| **ID**     | **Règle métier**                                                                                    |
|------------|-----------------------------------------------------------------------------------------------------|
| RG-SRCH-01 | Un véhicule suspendu, non validé ou indisponible ne doit jamais apparaître comme réservable.        |
| RG-SRCH-02 | Le prix affiché avant paiement doit distinguer location, frais, options et caution.                 |
| RG-SRCH-03 | Les résultats doivent rester utilisables en réseau dégradé à partir des dernières données chargées. |
| RG-SRCH-04 | Les avis visibles doivent provenir de locations clôturées.                                          |

## Permissions

| **Acteur**     | **Accès**                                       | **Limites**                               |
|----------------|-------------------------------------------------|-------------------------------------------|
| Visiteur       | Rechercher et consulter les annonces publiques. | Ne peut pas réserver.                     |
| Conducteur     | Ajouter aux favoris et initier une réservation. | KYC requis pour finaliser.                |
| Propriétaire   | Prévisualiser ses annonces.                     | Ne peut pas altérer les avis.             |
| Administrateur | Gérer les mises en avant et catégories.         | Aucune modification opaque du classement. |

# 5. Réservation et calendrier

**Phase cible : MVP**

## Objectif

Gérer la demande, l’acceptation, la réservation instantanée et les changements de statut jusqu’au démarrage de la location.

## Fonctionnalités

- Demande de réservation.

- Réservation instantanée activable par véhicule.

- Contrôle automatique de disponibilité.

- Acceptation ou refus par le propriétaire.

- Expiration automatique des demandes.

- Modification des dates avant paiement selon règles.

- Annulation par le conducteur ou le propriétaire.

- Prolongation pendant la location sous réserve de disponibilité.

- Historique et statuts de réservation.

## Workflow principal

24. Le conducteur choisit les dates et options.

25. Le système vérifie KYC, disponibilité, prix et conditions.

26. En mode instantané, la réservation passe directement au paiement ; sinon, une demande est envoyée au propriétaire.

27. Le propriétaire accepte ou refuse dans le délai imparti.

28. Le conducteur paie.

29. Le système confirme la réservation et bloque le calendrier.

## Règles métier

| **ID**     | **Règle métier**                                                                                   |
|------------|----------------------------------------------------------------------------------------------------|
| RG-BOOK-01 | Deux réservations confirmées ne peuvent pas se chevaucher pour un même véhicule.                   |
| RG-BOOK-02 | Une demande non traitée expire automatiquement après le délai configuré.                           |
| RG-BOOK-03 | Le blocage définitif du créneau intervient à la confirmation du paiement.                          |
| RG-BOOK-04 | La réservation instantanée reste un choix du propriétaire.                                         |
| RG-BOOK-05 | Toute modification de date entraîne un recalcul du prix et une nouvelle acceptation si nécessaire. |
| RG-BOOK-06 | Les politiques d’annulation et remboursements sont paramétrables et visibles avant paiement.       |

## Permissions

| **Acteur**     | **Accès**                                                            | **Limites**                                  |
|----------------|----------------------------------------------------------------------|----------------------------------------------|
| Conducteur     | Créer, annuler ou demander une modification de ses réservations.     | Ne peut agir sur une réservation d’un tiers. |
| Propriétaire   | Accepter, refuser, annuler selon les règles et gérer son calendrier. | Ne peut confirmer sans disponibilité.        |
| Support        | Intervenir en cas d’incident documenté.                              | Toute dérogation doit être motivée.          |
| Administrateur | Configurer délais, statuts et politiques.                            | Ne doit pas effacer l’historique.            |

# 6. Paiement, caution et reversement propriétaire

**Phase cible : MVP**

## Objectif

Sécuriser les flux financiers, encaisser le conducteur, immobiliser la caution et reverser rapidement le propriétaire après clôture.

## Fonctionnalités

- Paiement Mobile Money.

- Paiement par carte en Phase 2.

- Calcul de commission et frais.

- Caution immobilisée ou débitée selon le prestataire.

- Gestion des échecs, reprises et doubles notifications.

- Remboursement total ou partiel.

- Reversement propriétaire ciblé sous 24 h après fin de location sans litige.

- Historique financier et reçus.

- Rapprochement des transactions par identifiant fournisseur.

## Workflow principal

30. Le système calcule le montant total et la caution.

31. Le conducteur choisit un moyen de paiement.

32. Le prestataire confirme ou refuse la transaction.

33. En cas de succès, la réservation est confirmée et un reçu est généré.

34. À la fin de la location, la caution est libérée si aucun litige n’est ouvert.

35. Le revenu net est reversé au propriétaire.

## Règles métier

| **ID**    | **Règle métier**                                                                                       |
|-----------|--------------------------------------------------------------------------------------------------------|
| RG-PAY-01 | La réservation n’est confirmée qu’après confirmation serveur du prestataire de paiement.               |
| RG-PAY-02 | Les callbacks de paiement doivent être idempotents.                                                    |
| RG-PAY-03 | La commission Wayicar est calculée selon la configuration applicable à la date de réservation.          |
| RG-PAY-04 | La caution n’est libérée qu’après état des lieux retour validé ou expiration du délai de contestation. |
| RG-PAY-05 | Un litige financier gèle les montants concernés.                                                       |
| RG-PAY-06 | Aucune donnée sensible de paiement ne doit être stockée hors des mécanismes autorisés du prestataire.  |

## Permissions

| **Acteur**      | **Accès**                                                         | **Limites**                                        |
|-----------------|-------------------------------------------------------------------|----------------------------------------------------|
| Conducteur      | Payer, consulter ses reçus et remboursements.                     | Ne peut déclencher un remboursement unilatéral.    |
| Propriétaire    | Consulter ses revenus et reversements.                            | Ne voit pas les données de paiement du conducteur. |
| Finance/Support | Initier un remboursement ou geler un reversement selon procédure. | Double contrôle recommandé.                        |
| Administrateur  | Configurer commissions et superviser les rapprochements.          | Actions auditées.                                  |

## Notes de réalisation

- Le benchmark recommande Mobile Money natif et paiement rapide des hôtes comme avantage majeur au Bénin.

# 7. Contrat et documents de location

**Phase cible : MVP**

## Objectif

Générer une trace contractuelle claire, accessible et archivée pour chaque location confirmée.

## Fonctionnalités

- Génération automatique d’un contrat à partir des données de réservation.

- Insertion des identités, véhicule, dates, prix, caution, kilométrage et règles.

- Acceptation électronique par les parties.

- Versionnage du contrat.

- Archivage et téléchargement.

- Ajout des états des lieux et annexes au dossier de location.

## Workflow principal

36. Après paiement, le système génère le contrat.

37. Le conducteur et le propriétaire consultent et acceptent le document.

38. Le système horodate les acceptations.

39. Le contrat devient verrouillé et téléchargeable.

40. Toute modification ultérieure produit un avenant ou une nouvelle version.

## Règles métier

| **ID**    | **Règle métier**                                                                          |
|-----------|-------------------------------------------------------------------------------------------|
| RG-DOC-01 | Le contrat doit refléter les données validées au moment de la confirmation.               |
| RG-DOC-02 | Une version acceptée ne peut pas être modifiée silencieusement.                           |
| RG-DOC-03 | Chaque acceptation doit être horodatée et liée à l’utilisateur authentifié.               |
| RG-DOC-04 | Les documents doivent rester accessibles pendant la durée légale de conservation définie. |

## Permissions

| **Acteur**     | **Accès**                                        | **Limites**                                        |
|----------------|--------------------------------------------------|----------------------------------------------------|
| Conducteur     | Consulter, accepter et télécharger ses contrats. | Aucun accès aux contrats d’un tiers.               |
| Propriétaire   | Consulter, accepter et télécharger ses contrats. | Aucune modification après signature.               |
| Support        | Consulter les contrats pour traiter un dossier.  | Accès justifié et journalisé.                      |
| Administrateur | Gérer les modèles.                               | Ne peut modifier rétroactivement un contrat signé. |

# 8. Départ, état des lieux et retour

**Phase cible : MVP**

## Objectif

Produire une preuve fiable et partagée de l’état du véhicule avant et après chaque location, y compris en réseau instable.

## Fonctionnalités

- Checklist départ et retour.

- Photos obligatoires avec horodatage serveur.

- Capture kilométrage, carburant, dommages visibles et accessoires.

- Commentaires des deux parties.

- Signature ou validation numérique.

- Mode hors ligne avec téléversement différé.

- Comparaison avant/après.

- Ouverture immédiate d’un incident depuis l’état des lieux retour.

## Workflow principal

41. Les parties se retrouvent au lieu convenu.

42. Le propriétaire lance l’état des lieux départ.

43. Les photos et valeurs obligatoires sont saisies.

44. Le conducteur valide ou ajoute une réserve.

45. Au retour, le même processus est répété.

46. Le système compare les dossiers et déclenche la libération de caution ou l’ouverture d’un litige.

## Règles métier

| **ID**     | **Règle métier**                                                                                   |
|------------|----------------------------------------------------------------------------------------------------|
| RG-TRIP-01 | L’état des lieux départ doit être finalisé avant activation de la location.                        |
| RG-TRIP-02 | Les photos originales doivent être conservées avec métadonnées et empreinte technique.             |
| RG-TRIP-03 | Le mode hors ligne doit empêcher la modification rétroactive de l’horodatage local sans trace.     |
| RG-TRIP-04 | Une réserve explicite doit être conservée même si l’autre partie ne l’accepte pas.                 |
| RG-TRIP-05 | Sans retour validé, la caution reste bloquée jusqu’au traitement ou à l’expiration du délai prévu. |

## Permissions

| **Acteur**      | **Accès**                                                 | **Limites**                                 |
|-----------------|-----------------------------------------------------------|---------------------------------------------|
| Conducteur      | Ajouter photos, réserves et validation sur ses locations. | Uniquement pendant les fenêtres autorisées. |
| Propriétaire    | Créer et valider les états des lieux de ses véhicules.    | Ne peut supprimer les preuves.              |
| Support/Litiges | Consulter les preuves originales.                         | Aucune altération.                          |
| Administrateur  | Configurer checklist et délais.                           | Accès aux preuves journalisé.               |

## Notes de réalisation

- Cette fonction est le principal mécanisme anti-litige recommandé dans le benchmark.

# 9. Messagerie et notifications

**Phase cible : MVP**

## Objectif

Fluidifier la coordination entre les parties tout en conservant une trace utile dans l’application et en utilisant WhatsApp comme canal de relais.

## Fonctionnalités

- Messagerie liée à une réservation.

- Masquage des coordonnées avant confirmation si nécessaire.

- Notifications push, SMS, e-mail et WhatsApp selon événement.

- Modèles de notification administrables.

- Rappels : acceptation, paiement, départ, retour, document expirant.

- Signalement d’un message.

- Journal d’envoi et statut de livraison.

## Workflow principal

47. Un événement métier est généré.

48. Le moteur sélectionne le canal selon urgence et préférences.

49. Le message est envoyé et journalisé.

50. L’utilisateur ouvre la notification et accède au bon écran.

51. En cas d’échec, un canal de secours peut être utilisé.

## Règles métier

| **ID**    | **Règle métier**                                                                                    |
|-----------|-----------------------------------------------------------------------------------------------------|
| RG-MSG-01 | La messagerie liée à une réservation doit rester accessible après clôture pendant la durée définie. |
| RG-MSG-02 | Les notifications transactionnelles critiques ne peuvent pas être désactivées.                      |
| RG-MSG-03 | Les messages signalés peuvent être consultés par le support habilité.                               |
| RG-MSG-04 | Les canaux et préférences doivent respecter le consentement applicable.                             |
| RG-MSG-05 | Les liens contenus dans les notifications doivent ouvrir un écran authentifié et sécurisé.          |

## Permissions

| **Acteur**              | **Accès**                                                          | **Limites**                                                         |
|-------------------------|--------------------------------------------------------------------|---------------------------------------------------------------------|
| Conducteur/Propriétaire | Échanger dans leurs propres réservations.                          | Aucun accès aux conversations d’un tiers.                           |
| Support                 | Consulter une conversation uniquement pour traiter un signalement. | Accès journalisé.                                                   |
| Administrateur          | Configurer modèles et canaux.                                      | Ne peut envoyer des communications commerciales sans base légitime. |

# 10. Avis, notation et badges de confiance

**Phase cible : MVP**

## Objectif

Construire une réputation bidirectionnelle durable à partir des locations effectivement réalisées.

## Fonctionnalités

- Note du conducteur par le propriétaire.

- Note du propriétaire et du véhicule par le conducteur.

- Commentaire et critères structurés.

- Publication après double notation ou fin du délai.

- Droit de réponse encadré.

- Signalement et modération.

- Badges : Hôte vérifié, Hôte fondateur, Super Hôte, Conducteur fiable.

- Historique et score agrégé.

## Workflow principal

52. Après clôture, les deux parties reçoivent une demande d’avis.

53. Chaque partie soumet une note et un commentaire.

54. Les avis restent masqués jusqu’à la double réponse ou à l’expiration du délai.

55. Le système publie les avis et recalcule les scores et badges.

56. Un avis signalé passe en modération sans être supprimé automatiquement.

## Règles métier

| **ID**    | **Règle métier**                                                                               |
|-----------|------------------------------------------------------------------------------------------------|
| RG-REV-01 | Seules les locations clôturées permettent de publier un avis.                                  |
| RG-REV-02 | Un utilisateur ne peut déposer qu’un avis par rôle et par réservation.                         |
| RG-REV-03 | La modification est possible uniquement pendant une courte période et reste tracée.            |
| RG-REV-04 | Les critères des badges sont objectifs, documentés et recalculables.                           |
| RG-REV-05 | La modération ne doit supprimer qu’un contenu contraire aux règles, pas une critique légitime. |

## Permissions

| **Acteur**     | **Accès**                                                  | **Limites**                              |
|----------------|------------------------------------------------------------|------------------------------------------|
| Conducteur     | Évaluer propriétaire et véhicule.                          | Uniquement pour ses locations clôturées. |
| Propriétaire   | Évaluer le conducteur.                                     | Uniquement pour ses locations clôturées. |
| Modérateur     | Masquer, restaurer ou demander correction selon politique. | Motif obligatoire.                       |
| Administrateur | Configurer critères de badges et seuils.                   | Pas d’attribution opaque sans trace.     |

# 11. Support, incidents et litiges

**Phase cible : MVP**

## Objectif

Centraliser les incidents, préserver les preuves et permettre un traitement humain structuré jusqu’à la décision.

## Fonctionnalités

- Création d’un ticket depuis une réservation.

- Catégories : retard, panne, dommage, paiement, comportement, document, autre.

- Ajout de photos, vidéos et documents.

- Priorité et SLA.

- Affectation à un agent.

- Conversation support.

- Gel de caution ou reversement.

- Décision motivée et clôture.

- Escalade assurance ou assistance en Phase 2/3.

## Workflow principal

57. Une partie déclare un incident et sélectionne la réservation.

58. Elle décrit le problème et ajoute les preuves.

59. Le système ouvre un ticket et applique les mesures conservatoires prévues.

60. Un agent analyse les éléments et demande des compléments.

61. L’agent propose ou applique une décision selon ses droits.

62. Les parties sont notifiées et le dossier est archivé.

## Règles métier

| **ID**    | **Règle métier**                                                                       |
|-----------|----------------------------------------------------------------------------------------|
| RG-LIT-01 | Tout litige doit être rattaché à une réservation et à un type défini.                  |
| RG-LIT-02 | L’ouverture dans le délai prévu peut geler la caution et le reversement.               |
| RG-LIT-03 | Chaque décision doit comporter un motif, un auteur et un horodatage.                   |
| RG-LIT-04 | Les preuves originales ne peuvent pas être supprimées par les parties.                 |
| RG-LIT-05 | Les agents ne peuvent pas statuer sur un dossier présentant un conflit d’intérêt.      |
| RG-LIT-06 | Les montants de remboursement ou retenue doivent respecter les limites d’habilitation. |

## Permissions

| **Acteur**              | **Accès**                                                    | **Limites**                                  |
|-------------------------|--------------------------------------------------------------|----------------------------------------------|
| Conducteur/Propriétaire | Créer un ticket, répondre et fournir des preuves.            | Uniquement sur leurs réservations.           |
| Agent support           | Traiter les demandes générales.                              | Pas de décision financière au-delà du seuil. |
| Gestionnaire litiges    | Décider, geler ou proposer remboursement selon habilitation. | Motif obligatoire.                           |
| Administrateur          | Configurer SLA, catégories et niveaux d’habilitation.        | Ne doit pas effacer l’audit.                 |

# 12. Tableau de bord propriétaire et revenus

**Phase cible : MVP enrichi / Phase 2**

## Objectif

Permettre au propriétaire de piloter son activité, ses disponibilités, ses réservations et ses revenus comme un micro-entrepreneur.

## Fonctionnalités

- Vue synthèse des véhicules et statuts.

- Calendrier multi-véhicules.

- Demandes à traiter.

- Revenus bruts, commissions, revenus nets et reversements.

- Taux d’occupation, note et classement local.

- Blocage de créneaux et durée minimale.

- Promotions et prix par période en Phase 2.

- Calculatrice de revenus publique et personnalisée.

## Workflow principal

63. Le propriétaire ouvre son tableau de bord.

64. Le système affiche les alertes et actions prioritaires.

65. Il traite les demandes, ajuste le calendrier ou consulte les revenus.

66. Les modifications sont répercutées sur la recherche.

67. Les indicateurs sont recalculés à partir des réservations confirmées et clôturées.

## Règles métier

| **ID**     | **Règle métier**                                                                        |
|------------|-----------------------------------------------------------------------------------------|
| RG-HOST-01 | Les revenus affichés doivent distinguer montants estimés, encaissés, gelés et reversés. |
| RG-HOST-02 | Le blocage manuel d’un créneau ne peut annuler une réservation confirmée.               |
| RG-HOST-03 | Les indicateurs utilisent des définitions stables et documentées.                       |
| RG-HOST-04 | La calculatrice de revenus fournit une estimation non contractuelle.                    |

## Permissions

| **Acteur**           | **Accès**                                                      | **Limites**                                                |
|----------------------|----------------------------------------------------------------|------------------------------------------------------------|
| Propriétaire         | Consulter et gérer uniquement sa flotte et ses revenus.        | Aucun accès aux données d’un autre propriétaire.           |
| Loueur professionnel | Gérer plusieurs véhicules et utilisateurs délégués en Phase 3. | Droits par rôle interne.                                   |
| Administrateur       | Superviser agrégats et anomalies.                              | Ne doit pas exposer les données individuelles sans besoin. |

# 13. Administration, modération et paramétrage

**Phase cible : MVP**

## Objectif

Fournir à l’équipe Wayicar les outils nécessaires pour exploiter la plateforme sans intervention directe en base de données.

## Fonctionnalités

- Tableau de bord opérationnel.

- Gestion utilisateurs, KYC, véhicules et réservations.

- Modération annonces et avis.

- Gestion paiements, remboursements et rapprochements.

- Gestion litiges et support.

- Configuration : commissions, cautions, délais, catégories, zones et modèles de messages.

- Journal d’audit.

- Gestion des rôles internes et habilitations.

- Exports contrôlés.

## Workflow principal

68. Un agent se connecte avec authentification renforcée.

69. Il accède aux écrans autorisés par son rôle.

70. Il recherche un dossier et réalise une action.

71. Le système contrôle l’habilitation et demande un motif si requis.

72. L’action est exécutée et inscrite au journal d’audit.

## Règles métier

| **ID**    | **Règle métier**                                                                  |
|-----------|-----------------------------------------------------------------------------------|
| RG-ADM-01 | Le principe du moindre privilège s’applique à tous les rôles internes.            |
| RG-ADM-02 | Les actions sensibles exigent authentification renforcée et journalisation.       |
| RG-ADM-03 | Les suppressions métier sont logiques et non physiques sauf obligation contraire. |
| RG-ADM-04 | Les exports contenant des données personnelles sont limités, tracés et protégés.  |
| RG-ADM-05 | Les paramètres financiers sont versionnés avec date d’effet.                      |

## Permissions

| **Acteur**           | **Accès**                                 | **Limites**                          |
|----------------------|-------------------------------------------|--------------------------------------|
| Support              | Accès aux tickets et données minimales.   | Aucun paramétrage financier.         |
| KYC/Modération       | Accès à leur périmètre.                   | Pas d’accès aux paiements complets.  |
| Finance              | Paiements, remboursements, rapprochement. | Pas de modification KYC.             |
| Super administrateur | Gestion des rôles et paramètres globaux.  | Compte réservé et fortement protégé. |

# 14. Reporting, sécurité et traçabilité

**Phase cible : MVP puis évolutif**

## Objectif

Mesurer l’activité, détecter les anomalies et garantir une exploitation traçable et résiliente.

## Fonctionnalités

- KPI : inscriptions, KYC validés, véhicules actifs, taux de conversion, réservations, GMV, commission, taux d’annulation, litiges.

- Journalisation des événements sensibles.

- Alertes fraude et comportements atypiques.

- Suivi des échecs de paiement et notifications.

- Exports agrégés.

- Sauvegardes et restauration.

- Gestion des consentements et durées de conservation.

- Scoring et détection avancée en Phase 3.

## Workflow principal

73. Les modules métiers émettent des événements.

74. Les événements sont stockés dans un journal technique ou métier.

75. Les tableaux de bord agrègent les données selon des définitions validées.

76. Les seuils déclenchent des alertes.

77. Les équipes habilitées analysent et documentent les actions correctives.

## Règles métier

| **ID**    | **Règle métier**                                                                             |
|-----------|----------------------------------------------------------------------------------------------|
| RG-RPT-01 | Les KPI doivent être calculés à partir de sources identifiées et réconciliables.             |
| RG-RPT-02 | Les journaux sensibles sont non modifiables par les utilisateurs standards.                  |
| RG-RPT-03 | Les données personnelles ne doivent pas apparaître dans les rapports agrégés sans nécessité. |
| RG-RPT-04 | Les durées de conservation sont configurables selon la catégorie de données.                 |
| RG-RPT-05 | Les sauvegardes doivent être testées périodiquement.                                         |
| RG-RPT-06 | Toute décision automatisée future doit rester explicable et révisable par un humain.         |

## Permissions

| **Acteur**              | **Accès**                                                     | **Limites**                             |
|-------------------------|---------------------------------------------------------------|-----------------------------------------|
| Direction produit       | Consulter les KPI agrégés.                                    | Pas d’accès automatique aux pièces KYC. |
| Opérations              | Consulter les indicateurs opérationnels.                      | Périmètre limité.                       |
| Sécurité/Administrateur | Consulter les journaux et alertes.                            | Accès fortement tracé.                  |
| Développeur             | Accès aux journaux techniques anonymisés selon environnement. | Aucun accès de production par défaut.   |

# Checklist de couverture MVP

- [ ] Un utilisateur peut créer et vérifier son compte.

- [ ] Un propriétaire vérifié peut publier un véhicule validé.

- [ ] Un conducteur vérifié peut rechercher et réserver.

- [ ] Le paiement Mobile Money confirme la réservation sans doublon.

- [ ] Le contrat et les états des lieux sont archivés.

- [ ] La caution et le reversement suivent le statut de la location et des litiges.

- [ ] Les deux parties peuvent se noter.

- [ ] Le support peut traiter un incident avec preuves et audit.

- [ ] L’administration peut exploiter la plateforme sans intervention en base.
