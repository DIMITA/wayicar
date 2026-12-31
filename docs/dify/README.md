# Assistant : installer Dify

Wayicar parle à un serveur [Dify](https://github.com/langgenius/dify) installé par vos soins. Sans lui, l'assistant, les résumés, les traductions et le contrôle des avis restent fermés ; le reste fonctionne.

## Installer

1. Installez Dify sur votre serveur (guide officiel : https://docs.dify.ai, « Docker Compose »).
2. Dans « Paramètres › Fournisseur de modèles », ajoutez le modèle de langage choisi.
3. Créez les deux applications ci-dessous et publiez-les.
4. Dans chacune, « Accès API » donne une clé. Renseignez `api/.env` :

```
DIFY_BASE_URL=https://dify.exemple.com/v1
DIFY_CHAT_KEY=<clé de l'application 1>
DIFY_WORKFLOW_KEY=<clé de l'application 2>
```

## Application 1 : l'assistant

Type **Chatflow** ou **Chatbot**. Pas « Agent » : l'API attend une réponse en un bloc, ce que ce type ne permet pas.

| Entrée | Type | Contenu envoyé |
|---|---|---|
| `instructions` | paragraphe | Consignes de Wayicar |
| `context` | paragraphe | Règles et données utiles à la question |

Message système du modèle : `{{instructions}}`, puis `{{context}}`. Les deux entrées sont facultatives et sans limite de longueur basse (prévoyez 20 000 caractères).

## Application 2 : les tâches

Type **Workflow** : Début → LLM → Fin. Elle sert aux résumés, aux traductions et au contrôle des avis.

| Élément | Nom | Rôle |
|---|---|---|
| Entrée | `instructions` | Message système du modèle |
| Entrée | `content` | Message utilisateur du modèle |
| Sortie | `result` | Texte produit par le modèle |

## Données personnelles

- Dify ne connaît une personne que par une empreinte, jamais par son nom ni son numéro.
- Les textes (questions, messages à résumer ou à traduire, dossiers de litige, avis) partent chez le fournisseur du modèle choisi. Dites-le dans votre politique de confidentialité, ou utilisez un modèle hébergé chez vous.
- Dans Dify, réglez la durée de conservation des journaux.

## État

Le branchement est testé contre un faux serveur Dify. Il n'a pas encore été essayé sur une vraie installation.
