---
name: FedaPay-integration
domain: dev
level: critique
project: WayiCar
description: Intégrer FedaPay pour les paiements Mobile Money et carte bancaire — SDK Flutter côté client, Node.js Admin SDK côté backend NestJS, machine d'état robuste pour les états asynchrones, webhooks idempotents, et virements automatiques propriétaires.
---

# FedaPay — Intégration complète WayiCar

## Pourquoi FedaPay sur WayiCar

FedaPay est natif AOF — conçu par des développeurs béninois pour les marchés d'Afrique de l'Ouest. Avantages concrets :

- **SDK Flutter officiel** — `FedaPay_flutter_sdk` sur pub.dev, actif en 2025
- **Couverture** : Wave (SN/CI), Orange Money (SN/CI/BJ/TG), MTN MoMo (CI/BJ), Moov Money (BJ/TG), carte bancaire Visa/Mastercard
- **Paramètre `countries`** — affiche automatiquement les opérateurs disponibles selon le pays de l'utilisateur
- **Node.js Admin SDK** — `@FedaPay-org/nodejs-sdk` pour les opérations serveur (verify, refund, payout)
- **Mode sandbox** complet — aucun besoin de vrais comptes Mobile Money en développement

---

## Architecture paiement WayiCar

```
┌─────────────────┐         ┌──────────────────┐        ┌────────────────┐
│   Flutter App   │         │   NestJS Backend  │        │   FedaPay API  │
└────────┬────────┘         └────────┬──────────┘        └───────┬────────┘
         │                           │                            │
         │ 1. createBooking()        │                            │
         │ ─────────────────────────>│                            │
         │                           │ 2. INSERT booking PENDING  │
         │ 3. { bookingId, amount }  │                            │
         │ <─────────────────────────│                            │
         │                           │                            │
         │ 4. FedaPayWebview         │                            │
         │    (amount, apikey,       │                            │
         │     reason: bookingId)    │                            │
         │                           │                            │
         │ 5. Utilisateur paie       │──────────────── 6. Paiement│
         │    sur l'interface FedaPay│                   initié   │
         │                           │                            │
         │ 7. PAYMENT_SUCCESS        │ 8. POST /payments/webhook  │
         │    { transactionId }      │ <──────────────────────────│
         │                           │                            │
         │                           │ 9. verify(transactionId)   │
         │                           │ ──────────────────────────>│
         │                           │ 10. { status: "SUCCESS" }  │
         │                           │ <──────────────────────────│
         │                           │                            │
         │                           │ 11. UPDATE booking CONFIRMED│
         │                           │     SCHEDULE virement J+1  │
         │ 12. Notification confirmat│ion                         │
         │ <─────────────────────────│                            │
```

---

## Côté Flutter — SDK Client

### Installation

```yaml
# pubspec.yaml
dependencies:
  FedaPay_flutter_sdk: ^2.0.0
```

### Machine d'état paiement

```dart
// features/payment/domain/models/payment_state.dart

enum PaymentStatus {
  idle,
  initiated,
  pending,
  success,
  failed,
  cancelled,
  timeout,
  refunded,
}

class PaymentState {
  final PaymentStatus status;
  final String? transactionId;
  final String? errorMessage;
  final int amount;

  const PaymentState({
    required this.status,
    required this.amount,
    this.transactionId,
    this.errorMessage,
  });

  bool get isTerminal => [
    PaymentStatus.success,
    PaymentStatus.failed,
    PaymentStatus.cancelled,
    PaymentStatus.timeout,
  ].contains(status);
}
```

### Provider paiement

```dart
// features/payment/presentation/providers/payment_provider.dart

final paymentProvider = StateNotifierProvider<PaymentNotifier, PaymentState>((ref) {
  return PaymentNotifier(ref.watch(paymentServiceProvider));
});

class PaymentNotifier extends StateNotifier<PaymentState> {
  final PaymentService _service;

  PaymentNotifier(this._service) : super(const PaymentState(
    status: PaymentStatus.idle,
    amount: 0,
  ));

  void handleFedaPayCallback(Map<String, dynamic> response, BuildContext context) {
    final status = response['status'] as String?;
    final transactionId = response['transactionId'] as String?;

    switch (status) {
      case PAYMENT_SUCCESS:
        state = PaymentState(
          status: PaymentStatus.success,
          amount: state.amount,
          transactionId: transactionId,
        );
        // Notifier le backend pour vérification
        _service.confirmPayment(transactionId!);
        break;

      case PAYMENT_CANCELLED:
        state = PaymentState(
          status: PaymentStatus.cancelled,
          amount: state.amount,
          errorMessage: 'Paiement annulé',
        );
        break;

      case PENDING_PAYMENT:
        state = PaymentState(
          status: PaymentStatus.pending,
          amount: state.amount,
          errorMessage: 'En attente de confirmation...',
        );
        break;

      default:
        state = PaymentState(
          status: PaymentStatus.failed,
          amount: state.amount,
          errorMessage: 'Une erreur est survenue. Réessayez.',
        );
    }
  }
}
```

### Écran de paiement

```dart
// features/payment/presentation/screens/payment_screen.dart

class PaymentScreen extends ConsumerStatefulWidget {
  final String bookingId;
  final int amount;         // montant tarif en FCFA
  final int depositAmount;  // montant caution en FCFA
  final String userPhone;

  const PaymentScreen({
    required this.bookingId,
    required this.amount,
    required this.depositAmount,
    required this.userPhone,
  });

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {

  void _launchPayment() {
    // IMPORTANT : deux appels séparés — tarif + caution
    // En phase 1, on les regroupe en un seul montant pour simplifier
    // la caution est gérée logiquement en base (pas comme un vrai escrow séparé)
    final totalAmount = widget.amount + widget.depositAmount;

    final FedaPay = FedaPay(
      amount: totalAmount,
      apikey: AppConfig.FedaPayPublicKey,
      sandbox: AppConfig.isDebug,
      phone: widget.userPhone,
      reason: widget.bookingId, // important : identifier la transaction
      data: jsonEncode({
        'bookingId': widget.bookingId,
        'tariff': widget.amount,
        'deposit': widget.depositAmount,
      }),
      countries: ['SN', 'CI', 'BJ', 'TG'], // ajuster selon déploiement
      paymentMethods: ['momo', 'card'],
      theme: '#F97316', // couleur WayiCar
      callback: (response, context) {
        ref.read(paymentProvider.notifier)
            .handleFedaPayCallback(response, context);
      },
    );

    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => FedaPayWebview(FedaPay)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final paymentState = ref.watch(paymentProvider);

    return switch (paymentState.status) {
      PaymentStatus.idle => _PaymentSummary(
          amount: widget.amount,
          deposit: widget.depositAmount,
          onConfirm: _launchPayment,
        ),
      PaymentStatus.pending => const _PaymentPending(),
      PaymentStatus.success => _PaymentSuccess(
          transactionId: paymentState.transactionId!,
        ),
      PaymentStatus.failed || PaymentStatus.cancelled => _PaymentError(
          message: paymentState.errorMessage ?? 'Erreur de paiement',
          onRetry: _launchPayment,
        ),
      _ => const _PaymentPending(),
    };
  }
}
```

---

## Côté NestJS — Admin SDK

### Installation et configuration

```bash
npm install @FedaPay-org/nodejs-sdk
```

```typescript
// src/payments/FedaPay.service.ts

import { FedaPay } from '@FedaPay-org/nodejs-sdk';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FedaPayService {
  private readonly client;

  constructor(private readonly config: ConfigService) {
    this.client = FedaPay({
      privatekey: config.get('FedaPay_PRIVATE_KEY'),
      publickey: config.get('FedaPay_PUBLIC_KEY'),
      secretkey: config.get('FedaPay_SECRET_KEY'),
      sandbox: config.get('NODE_ENV') !== 'production',
    });
  }

  async verify(transactionId: string) {
    return this.client.verify(transactionId);
  }

  async refund(transactionId: string) {
    return this.client.refund(transactionId);
  }

  async setupPayout(destinationPhone: string, amount: number) {
    return this.client.setup_payout({
      algorithm: 'roof',
      send_notification: true,
      destination_type: 'MOBILE_MONEY',
      roof_amount: amount.toString(),
      destination: destinationPhone,
    });
  }
}
```

### Machine d'état paiement côté backend

```typescript
// src/payments/payment-state.machine.ts

export enum PaymentDbStatus {
  INITIATED = 'INITIATED',
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  TIMEOUT = 'TIMEOUT',
  REFUNDED = 'REFUNDED',
}

// Transitions autorisées
const VALID_TRANSITIONS: Record<PaymentDbStatus, PaymentDbStatus[]> = {
  [PaymentDbStatus.INITIATED]: [PaymentDbStatus.PENDING, PaymentDbStatus.TIMEOUT],
  [PaymentDbStatus.PENDING]: [PaymentDbStatus.SUCCESS, PaymentDbStatus.FAILED, PaymentDbStatus.TIMEOUT],
  [PaymentDbStatus.SUCCESS]: [PaymentDbStatus.REFUNDED],
  [PaymentDbStatus.FAILED]: [],
  [PaymentDbStatus.TIMEOUT]: [PaymentDbStatus.REFUNDED],
  [PaymentDbStatus.REFUNDED]: [],
};

export function canTransition(from: PaymentDbStatus, to: PaymentDbStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
```

### Webhook FedaPay — idempotence critique

```typescript
// src/payments/payments.controller.ts

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly FedaPayService: FedaPayService,
  ) {}

  @Post('webhook')
  async handleWebhook(@Body() body: any, @Headers() headers: any) {
    const transactionId = body.transactionId;

    if (!transactionId) {
      throw new BadRequestException('transactionId manquant');
    }

    // IDEMPOTENCE : vérifier si ce webhook a déjà été traité
    const existingPayment = await this.paymentsService.findByTransactionId(transactionId);
    if (existingPayment?.status === PaymentDbStatus.SUCCESS) {
      // Déjà traité — répondre 200 sans rien faire
      return { received: true, duplicate: true };
    }

    // VÉRIFICATION côté serveur — ne jamais faire confiance au corps du webhook seul
    let verificationResult;
    try {
      verificationResult = await this.FedaPayService.verify(transactionId);
    } catch (e) {
      // FedaPay API temporairement down → retry via BullMQ
      await this.paymentsService.scheduleVerificationRetry(transactionId);
      return { received: true, pending_verification: true };
    }

    if (verificationResult.status === 'SUCCESS') {
      await this.paymentsService.confirmPayment(transactionId, verificationResult);
    } else {
      await this.paymentsService.markAsFailed(transactionId);
    }

    return { received: true };
  }
}
```

### Service paiement avec transactions ACID

```typescript
// src/payments/payments.service.ts

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    private readonly dataSource: DataSource,
    private readonly bullQueue: Queue,
    private readonly FedaPayService: FedaPayService,
  ) {}

  async confirmPayment(transactionId: string, verificationResult: any) {
    // Transaction ACID : paiement + réservation atomiques
    await this.dataSource.transaction(async (manager) => {
      // 1. Mettre à jour le paiement
      await manager.update(Payment,
        { transactionId },
        { status: PaymentDbStatus.SUCCESS, confirmedAt: new Date() }
      );

      // 2. Confirmer la réservation associée
      const payment = await manager.findOne(Payment, { where: { transactionId } });
      await manager.update(Booking,
        { id: payment.bookingId },
        { status: BookingStatus.CONFIRMED }
      );

      // 3. Débloquer l'adresse exacte du véhicule pour le locataire
      await manager.update(Booking,
        { id: payment.bookingId },
        { addressUnlocked: true }
      );
    });

    // 4. Programmer le virement propriétaire J+1 (hors transaction)
    await this.bullQueue.add('schedule-payout', {
      bookingId: (await this.paymentRepo.findOne({ where: { transactionId } })).bookingId,
    }, {
      delay: 24 * 60 * 60 * 1000, // 24h après confirmation
    });

    // 5. Notifications (hors transaction)
    await this.bullQueue.add('send-booking-confirmation', { transactionId });
  }

  async triggerPayout(bookingId: string) {
    const booking = await this.bookingRepo.findOne({
      where: { id: bookingId },
      relations: ['host', 'payment'],
    });

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new Error(`Cannot payout booking ${bookingId} — not completed`);
    }

    if (booking.hasActiveLitige) {
      throw new Error(`Cannot payout booking ${bookingId} — active dispute`);
    }

    const netAmount = this.calculateNetAmount(booking.payment.amount);

    await this.FedaPayService.setupPayout(
      booking.host.mobileMoneyPhone,
      netAmount,
    );

    await this.bookingRepo.update(bookingId, { payoutTriggeredAt: new Date() });
  }

  private calculateNetAmount(grossAmount: number): number {
    const COMMISSION_RATE = 0.25; // 25% de commission
    return Math.floor(grossAmount * (1 - COMMISSION_RATE));
  }
}
```

---

## Remboursement automatique

```typescript
// Déclenché par BullMQ quand le propriétaire ne répond pas dans les 4h

@Processor('bookings')
export class BookingProcessor {
  @Process('auto-cancel-on-timeout')
  async handleAutoCancel(job: Job<{ bookingId: string }>) {
    const { bookingId } = job.data;
    const booking = await this.bookingService.findById(bookingId);

    if (booking.status !== BookingStatus.PENDING_HOST_CONFIRMATION) {
      return; // déjà traité
    }

    const payment = await this.paymentService.findByBookingId(bookingId);

    // Rembourser via FedaPay
    await this.FedaPayService.refund(payment.transactionId);

    // Mettre à jour les statuts
    await this.paymentService.markAsRefunded(payment.id);
    await this.bookingService.cancelBooking(bookingId, 'host_timeout');

    // Notifier le locataire
    await this.notificationService.sendRefundConfirmation(booking.guestId);
  }
}
```

---

## Variables d'environnement

```bash
# .env.production (ne jamais committer)
FedaPay_PUBLIC_KEY=your_public_key_here
FedaPay_PRIVATE_KEY=your_private_key_here
FedaPay_SECRET_KEY=your_secret_key_here
NODE_ENV=production

# .env.development
FedaPay_PUBLIC_KEY=sandbox_public_key
FedaPay_PRIVATE_KEY=sandbox_private_key
FedaPay_SECRET_KEY=sandbox_secret_key
NODE_ENV=development
```

```dart
// lib/core/config/app_config.dart
class AppConfig {
  static const FedaPayPublicKey = String.fromEnvironment(
    'FedaPay_PUBLIC_KEY',
    defaultValue: 'sandbox_key_here', // uniquement en debug
  );
  static const isDebug = bool.fromEnvironment('DEBUG', defaultValue: false);
}
```

---

## Tests

### Flutter — test des statuts FedaPay

```dart
void main() {
  group('PaymentNotifier', () {
    test('PAYMENT_SUCCESS → state.status = success', () {
      final container = ProviderContainer();
      final notifier = container.read(paymentProvider.notifier);

      notifier.handleFedaPayCallback({
        'status': PAYMENT_SUCCESS,
        'transactionId': 'txn_test_123',
      }, MockBuildContext());

      expect(container.read(paymentProvider).status, equals(PaymentStatus.success));
      expect(container.read(paymentProvider).transactionId, equals('txn_test_123'));
    });

    test('PAYMENT_CANCELLED → state.status = cancelled', () {
      final container = ProviderContainer();
      final notifier = container.read(paymentProvider.notifier);

      notifier.handleFedaPayCallback({'status': PAYMENT_CANCELLED}, MockBuildContext());

      expect(container.read(paymentProvider).status, equals(PaymentStatus.cancelled));
    });
  });
}
```

### NestJS — test idempotence webhook

```typescript
describe('PaymentsController.handleWebhook', () => {
  it('should ignore duplicate webhook', async () => {
    mockPaymentsService.findByTransactionId.mockResolvedValue({
      transactionId: 'txn_123',
      status: PaymentDbStatus.SUCCESS,
    });

    const result = await controller.handleWebhook({ transactionId: 'txn_123' }, {});

    expect(result).toEqual({ received: true, duplicate: true });
    expect(mockFedaPayService.verify).not.toHaveBeenCalled();
  });
});
```

---

## Checklist avant mise en production

```
Sandbox :
- [ ] Tous les statuts testés : SUCCESS, CANCELLED, PENDING
- [ ] Webhook reçu et traité correctement
- [ ] Remboursement automatique fonctionnel (timeout 4h simulé)
- [ ] Virement propriétaire déclenché après check-out

Production :
- [ ] Clés prod (pas sandbox) dans les secrets GitHub Actions
- [ ] Endpoint webhook accessible publiquement (pas derrière firewall)
- [ ] Logs de chaque webhook reçu avec transactionId
- [ ] Alerte Sentry si verify() échoue 3 fois de suite
- [ ] Test de bout en bout avec un vrai compte Wave sandbox (1 FCFA)
```
