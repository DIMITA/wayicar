import { DomainError } from '../../../common/errors/domain-error';
import { ProviderStatus } from '../domain/charge-status';
import { FakePaymentProvider } from './fake-payment-provider';
import { ProviderOperation } from './payment-provider';

const SECRET = 'fake-webhook-secret-with-32-characters!!';
const payer = { operator: 'MTN', phone: '+2290190000001' };

const chargeOf = (provider: FakePaymentProvider, transactionId = 't1') =>
  provider.createCharge({
    transactionId,
    amount: 120_000,
    currency: 'XOF',
    payer,
    description: 'Réservation WC-1',
    expiresAt: new Date(Date.now() + 3_600_000),
  });

describe('FakePaymentProvider (développement et tests, D-007)', () => {
  let provider: FakePaymentProvider;
  beforeEach(() => {
    provider = new FakePaymentProvider(SECRET);
  });

  it('ouvre une session en attente, idempotente par transaction', async () => {
    const first = await chargeOf(provider);
    const again = await chargeOf(provider);
    expect(first).toMatchObject({ status: ProviderStatus.Pending });
    expect(again.providerReference).toBe(first.providerReference);
  });

  it('renvoie le statut fixé par la simulation à la vérification', async () => {
    const { providerReference } = await chargeOf(provider);
    provider.settle(providerReference, ProviderStatus.Succeeded);
    await expect(provider.fetch(ProviderOperation.Charge, providerReference)).resolves.toEqual({
      status: ProviderStatus.Succeeded,
      amount: 120_000,
      currency: 'XOF',
    });
  });

  it('peut simuler un montant encaissé incohérent', async () => {
    const { providerReference } = await chargeOf(provider);
    provider.settle(providerReference, ProviderStatus.Succeeded, { amount: 1 });
    await expect(
      provider.fetch(ProviderOperation.Charge, providerReference),
    ).resolves.toMatchObject({
      amount: 1,
    });
  });

  it('une session annulée échoue', async () => {
    const { providerReference } = await chargeOf(provider);
    await provider.cancelCharge(providerReference);
    await expect(
      provider.fetch(ProviderOperation.Charge, providerReference),
    ).resolves.toMatchObject({
      status: ProviderStatus.Failed,
    });
  });

  it('rembourse et verse en attente de confirmation', async () => {
    const { providerReference } = await chargeOf(provider);
    const refund = await provider.createRefund({
      refundPartId: 'r1',
      chargeReference: providerReference,
      amount: 20_000,
      currency: 'XOF',
    });
    const payout = await provider.createPayout({
      payoutId: 'p1',
      amount: 50_000,
      currency: 'XOF',
      recipient: payer,
    });
    expect(refund.status).toBe(ProviderStatus.Pending);
    expect(payout.status).toBe(ProviderStatus.Pending);
    await expect(
      provider.fetch(ProviderOperation.Payout, payout.providerReference),
    ).resolves.toEqual({
      status: ProviderStatus.Pending,
      amount: 50_000,
      currency: 'XOF',
    });
  });

  it('refuse de vérifier une référence inconnue', async () => {
    await expect(provider.fetch(ProviderOperation.Charge, 'FAKE-CH-inconnu')).rejects.toMatchObject(
      {
        code: 'PROVIDER_REFERENCE_UNKNOWN',
      },
    );
  });

  describe('webhooks signés', () => {
    it('lit une notification correctement signée', async () => {
      const { providerReference } = await chargeOf(provider);
      const { rawBody, headers } = provider.signedWebhook(
        'evt-1',
        ProviderOperation.Charge,
        providerReference,
      );
      expect(provider.parseWebhook(rawBody, headers)).toEqual({
        eventId: 'evt-1',
        operation: ProviderOperation.Charge,
        providerReference,
      });
    });

    it('rejette une signature absente ou fausse', () => {
      const { rawBody, headers } = provider.signedWebhook('evt-1', ProviderOperation.Charge, 'x');
      const tampered = Buffer.from(rawBody.toString().replace('evt-1', 'evt-2'));
      for (const attempt of [
        () => provider.parseWebhook(tampered, headers),
        () => provider.parseWebhook(rawBody, {}),
        () => provider.parseWebhook(rawBody, { 'x-fake-signature': 'abc' }),
        () =>
          new FakePaymentProvider('autre-secret-de-32-caracteres-au-moins').parseWebhook(
            rawBody,
            headers,
          ),
      ]) {
        expect(attempt).toThrow(DomainError);
        try {
          attempt();
        } catch (error) {
          expect((error as DomainError).code).toBe('WEBHOOK_SIGNATURE_INVALID');
        }
      }
    });

    it('rejette un corps illisible même signé', () => {
      const rawBody = Buffer.from('pas du json');
      const headers = { 'x-fake-signature': provider.sign(rawBody) };
      expect(() => provider.parseWebhook(rawBody, headers)).toThrow(DomainError);
    });
  });
});
