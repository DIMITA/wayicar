---
name: whatsapp-business-api
domain: dev
level: critique
project: WayiCar
description: Intégrer WhatsApp Business API (Meta) pour les notifications transactionnelles, le support client, et les confirmations critiques — canal principal de communication avec les utilisateurs AOF.
---

# WhatsApp Business API — WayiCar

## Pourquoi WhatsApp est le canal principal

En AOF, WhatsApp est l'application la plus utilisée sur smartphone, devant les SMS et les emails. Les utilisateurs WayiCar s'attendent à recevoir leurs confirmations et alertes sur WhatsApp. Ignorer ce canal = notifications manquées = litiges évitables.

**Règle** : tous les événements critiques (confirmation réservation, rappel remise, litige ouvert, caution libérée) passent par WhatsApp en priorité. Les push notifications sont en complément, pas en remplacement.

---

## Prérequis Meta

1. **Compte Meta Business** vérifié
2. **Application Meta for Developers** créée
3. **WhatsApp Business Account (WABA)** associé
4. **Numéro de téléphone** dédié WayiCar (pas un numéro personnel)
5. **Templates de messages** soumis et approuvés par Meta (délai 1-3 jours ouvrés)

---

## Templates de messages approuvés

Meta exige que tous les messages initiés par l'entreprise utilisent des templates pré-approuvés. Les messages en réponse à un message utilisateur (24h window) peuvent être libres.

### Templates WayiCar à soumettre

```
TEMPLATE 1 : booking_confirmed
Catégorie : UTILITY
Langue : fr

Corps :
"Bonjour {{1}}, votre réservation du {{2}} au {{3}} pour le {{4}} est confirmée !
📍 Adresse de remise : {{5}}
🕐 Heure convenue : {{6}}

Votre code de confirmation : {{7}}
Pour toute question : [lien support]"

Variables :
{{1}} = prénom locataire
{{2}} = date début
{{3}} = date fin
{{4}} = véhicule (marque modèle)
{{5}} = adresse exacte remise (débloquée après confirmation)
{{6}} = heure de remise
{{7}} = code de confirmation numérique
```

```
TEMPLATE 2 : booking_reminder_24h
Catégorie : UTILITY

Corps :
"Rappel WayiCar : votre location de {{1}} commence demain à {{2}}.
📍 {{3}}

Pensez à effectuer le check-in dans l'app au moment de la remise 📱"
```

```
TEMPLATE 3 : kyc_validated
Catégorie : UTILITY

Corps :
"✅ Votre vérification d'identité WayiCar a été validée.
Vous pouvez maintenant réserver des véhicules.
Bonne location !"
```

```
TEMPLATE 4 : kyc_rejected
Catégorie : UTILITY

Corps :
"Votre soumission de documents WayiCar a été refusée.
Motif : {{1}}

Vous pouvez soumettre à nouveau depuis l'application.
Besoin d'aide ? Répondez à ce message."
```

```
TEMPLATE 5 : deposit_released
Catégorie : UTILITY

Corps :
"✅ Votre caution de {{1}} FCFA a été libérée.
Les fonds seront disponibles sur votre compte {{2}} sous 24-48h.

Merci d'avoir utilisé WayiCar !"

Variables : {{1}} = montant, {{2}} = opérateur Mobile Money
```

```
TEMPLATE 6 : dispute_opened
Catégorie : UTILITY

Corps :
"Un litige a été ouvert concernant votre location du {{1}}.
Référence : {{2}}

Notre équipe vous contactera dans les 2 heures.
Vous pouvez soumettre vos preuves dans l'application."
```

```
TEMPLATE 7 : new_booking_request (pour le propriétaire)
Catégorie : UTILITY

Corps :
"🚗 Nouvelle demande de location !
Locataire : {{1}} (⭐ {{2}})
Dates : {{3}} au {{4}}
Montant : {{5}} FCFA

Vous avez 4h pour accepter ou refuser.
Répondez dans l'app : {{6}}"
```

---

## Intégration NestJS

### Service WhatsApp

```typescript
// src/modules/notifications/whatsapp.service.ts

import axios from 'axios';

@Injectable()
export class WhatsAppService {
  private readonly baseUrl = 'https://graph.facebook.com/v18.0';
  private readonly phoneNumberId: string;
  private readonly token: string;

  constructor(private readonly config: ConfigService) {
    this.phoneNumberId = config.get('WHATSAPP_PHONE_NUMBER_ID');
    this.token = config.get('WHATSAPP_TOKEN');
  }

  // Envoi d'un template
  async sendTemplate(
    to: string,
    templateName: string,
    parameters: string[],
    languageCode = 'fr',
  ): Promise<void> {
    const payload = {
      messaging_product: 'whatsapp',
      to: this.formatPhone(to),
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components: [
          {
            type: 'body',
            parameters: parameters.map((text) => ({ type: 'text', text })),
          },
        ],
      },
    };

    try {
      await axios.post(
        `${this.baseUrl}/${this.phoneNumberId}/messages`,
        payload,
        { headers: { Authorization: `Bearer ${this.token}` } },
      );
    } catch (error) {
      // Log l'erreur mais ne pas faire crasher l'app
      // Le push notification sert de fallback
      this.logger.warn(`WhatsApp send failed for ${to}: ${error.message}`);
    }
  }

  // Réponse libre (dans la fenêtre 24h après un message utilisateur)
  async sendText(to: string, message: string): Promise<void> {
    const payload = {
      messaging_product: 'whatsapp',
      to: this.formatPhone(to),
      type: 'text',
      text: { body: message },
    };

    await axios.post(
      `${this.baseUrl}/${this.phoneNumberId}/messages`,
      payload,
      { headers: { Authorization: `Bearer ${this.token}` } },
    );
  }

  // Normaliser le numéro de téléphone (supprimer le + si présent)
  private formatPhone(phone: string): string {
    return phone.replace(/^\+/, '');
  }
}
```

### Service de notifications centralisé

```typescript
// src/modules/notifications/notifications.service.ts

@Injectable()
export class NotificationsService {
  constructor(
    private readonly whatsapp: WhatsAppService,
    private readonly fcm: FcmService,
    private readonly usersService: UsersService,
  ) {}

  async sendBookingConfirmed(bookingId: string, guestId: string) {
    const [booking, guest] = await Promise.all([
      this.bookingService.findById(bookingId),
      this.usersService.findById(guestId),
    ]);

    // WhatsApp (priorité)
    if (guest.whatsappOptIn && guest.phone) {
      await this.whatsapp.sendTemplate(guest.phone, 'booking_confirmed', [
        guest.firstName,
        booking.startDate.toLocaleDateString('fr-FR'),
        booking.endDate.toLocaleDateString('fr-FR'),
        `${booking.vehicle.brand} ${booking.vehicle.model}`,
        booking.pickupAddress,
        booking.pickupTime.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        booking.confirmationCode,
      ]);
    }

    // Push notification (fallback / complément)
    if (guest.fcmToken) {
      await this.fcm.send(guest.fcmToken, {
        title: 'Réservation confirmée ! 🎉',
        body: `Votre ${booking.vehicle.brand} vous attend le ${booking.startDate.toLocaleDateString('fr-FR')}`,
        data: { type: 'booking_confirmed', bookingId },
      });
    }
  }

  async sendKycResult(userId: string, status: KycStatus, notes?: string) {
    const user = await this.usersService.findById(userId);

    if (status === KycStatus.VERIFIED) {
      await this.whatsapp.sendTemplate(user.phone, 'kyc_validated', []);
    } else if (status === KycStatus.REJECTED) {
      const motif = this.translateRejectionReason(notes);
      await this.whatsapp.sendTemplate(user.phone, 'kyc_rejected', [motif]);
    }
    // MANUAL_REVIEW → pas de notification (agent va contacter)
  }

  async sendDepositReleased(userId: string, amount: number, operator: string) {
    const user = await this.usersService.findById(userId);
    await this.whatsapp.sendTemplate(user.phone, 'deposit_released', [
      amount.toLocaleString('fr-FR'),
      operator,
    ]);
  }

  private translateRejectionReason(notes?: string): string {
    const translations: Record<string, string> = {
      'photo_blurry': 'Photo du document illisible (flou)',
      'selfie_mismatch': 'Le selfie ne correspond pas au document',
      'document_expired': 'Document expiré',
      'document_incomplete': 'Document incomplet (recto ou verso manquant)',
    };
    return translations[notes ?? ''] ?? 'Document non conforme';
  }
}
```

### Webhook entrant (messages des utilisateurs)

```typescript
// src/modules/notifications/whatsapp-webhook.controller.ts

@Controller('notifications/whatsapp')
export class WhatsAppWebhookController {
  @Get('webhook')
  @Public()
  verifyWebhook(@Query() query: any): string {
    // Vérification du token Meta lors de la configuration du webhook
    const verifyToken = this.config.get('WHATSAPP_VERIFY_TOKEN');
    if (query['hub.verify_token'] === verifyToken) {
      return query['hub.challenge'];
    }
    throw new UnauthorizedException();
  }

  @Post('webhook')
  @Public()
  async handleIncomingMessage(@Body() body: any): Promise<void> {
    const entries = body.entry ?? [];
    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const messages = change.value?.messages ?? [];
        for (const message of messages) {
          await this.supportService.handleIncomingWhatsApp({
            from: message.from,
            text: message.text?.body,
            timestamp: message.timestamp,
          });
        }
      }
    }
  }
}
```

---

## Gestion des opt-in

```typescript
// Lors de l'inscription — expliquer à l'utilisateur
// que les notifications WayiCar passeront par WhatsApp

// En base : users.whatsapp_opt_in = boolean
// Modifiable dans les paramètres du compte

// Règle : ne jamais envoyer de WhatsApp si opt-in = false
// Fallback automatique vers push notification
```

---

## Tests en développement

```bash
# Tester un template sans compter sur l'API Meta (mock)
# Utiliser Webhook.site ou ngrok pour recevoir les webhooks

# ngrok pour exposer localhost:3000
ngrok http 3000

# Configurer l'URL de webhook dans Meta Developer Console :
# https://<ngrok-id>.ngrok.io/notifications/whatsapp/webhook
```

---

## Limites et quotas Meta

| Limite | Valeur | Gestion |
|---|---|---|
| Messages par numéro/jour | Tier 1 : 1000 | Suffisant en Phase 1 |
| Templates max par WABA | 250 | Ne pas créer de templates inutiles |
| Délai d'approbation template | 1-3 jours ouvrés | Soumettre 1 semaine avant le lancement |
| Perte de qualité template | Si trop de blocages utilisateurs | Surveiller le dashboard Meta |

**Règle** : surveiller le taux de lecture et de signalement dans le dashboard Meta Business — un template signalé trop souvent est désactivé par Meta.

---

## Sprint 00 — Twilio sandbox (bridge to Meta direct)

Pour la landing pre-launch (Sprint 00), la confirmation waitlist utilise le **sandbox WhatsApp de Twilio** plutôt que Meta Cloud API en direct. Cela débloque la timeline du sprint (pas d'attente de vérification Meta Business) tout en préparant l'intégration Meta en parallèle.

### Pourquoi Twilio d'abord

- La vérification Meta Business peut prendre 3 à 10 jours ouvrés (obligatoire pour Meta Cloud API en production).
- Le sandbox Twilio est disponible immédiatement ; les utilisateurs s'y connectent en envoyant un code à un numéro Twilio partagé.
- Twilio gère aussi le fallback SMS dans le même appel SDK — utile si l'utilisateur n'a pas rejoint le sandbox WhatsApp.

### Code Twilio (`apps/web/lib/twilio.ts`)

```typescript
import Twilio from 'twilio';

const client = Twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);

await client.messages.create({
  from: process.env.TWILIO_WHATSAPP_FROM, // "whatsapp:+14155238886"
  to: `whatsapp:${e164Phone}`,
  body: 'Bonjour ! 🎉 Vous êtes sur la liste d\'attente carPool…',
});
```

Le wrapper complet avec fallback SMS est dans `apps/web/lib/twilio.ts`. La fonction exposée est `sendWaitlistConfirmation({ phone, locale, city })` — elle tente WhatsApp en premier, bascule sur SMS si l'envoi échoue.

### Migration vers Meta direct (Sprint 1)

Une fois la vérification Meta Business obtenue et les templates approuvés, la migration suit ces étapes :

1. Acheter un numéro dédié WayiCar (séparé du sandbox Twilio partagé).
2. Soumettre les templates listés dans la section principale de ce document (`booking_confirmed`, `kyc_validated`, etc.) — et ajouter `waitlist_confirm_fr` / `waitlist_confirm_en` pour la parité avec la landing.
3. Remplacer l'implémentation : conserver la même interface `sendWaitlistConfirmation({ phone, locale, city })`, changer le corps de `apps/web/lib/twilio.ts` pour appeler Meta Cloud API. La dépendance Twilio est supprimée.
4. Mettre à jour les variables d'environnement (`META_WABA_ID`, `META_PHONE_NUMBER_ID`, `META_ACCESS_TOKEN`).
5. Conserver Twilio SMS uniquement pour le fallback (pas de dépendance à Meta, pas de template requis).

Le contrat d'interface `sendWaitlistConfirmation({ phone, locale, city })` ne change pas — seule l'implémentation est swappée.
