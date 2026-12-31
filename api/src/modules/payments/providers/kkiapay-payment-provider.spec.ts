import { ProviderStatus } from '../domain/charge-status';
import { KkiapayPaymentProvider } from './kkiapay-payment-provider';
import { ProviderOperation } from './payment-provider';

const SECRET = 'un-secret-de-webhook-partage-tres-long-0001';
const CHARGE_ID = '7a0c8a4e-8a53-4b0e-9d1b-2f6f1e1f0a01';
const remote = (changes: Record<string, unknown> = {}) => ({
  status: 'SUCCESS',
  amount: 120_000,
  fees: 2_280,
  transactionId: 'tx-1',
  partnerId: CHARGE_ID,
  ...changes,
});

describe('KkiapayPaymentProvider', () => {
  let answers: unknown[];
  const calls: { url: string; body: unknown; headers: Record<string, string> }[] = [];
  const http = jest.fn((url: string, init: RequestInit) => {
    calls.push({
      url,
      body: JSON.parse(init.body as string),
      headers: init.headers as Record<string, string>,
    });
    const answer = answers.shift();
    return Promise.resolve({
      ok: true,
      status: 200,
      text: () => Promise.resolve(typeof answer === 'string' ? answer : JSON.stringify(answer)),
    } as Response);
  });
  const desk = { open: jest.fn(), observe: jest.fn() };
  const provider = new KkiapayPaymentProvider(
    {
      publicKey: 'pub',
      privateKey: 'priv',
      secretKey: 'sec',
      webhookSecret: SECRET,
      sandbox: true,
    },
    desk,
    http as unknown as typeof fetch,
  );

  beforeEach(() => {
    calls.length = 0;
    answers = [];
    desk.open.mockReset();
    desk.observe.mockReset();
  });

  it('laisse l’application ouvrir le paiement : aucune référence avant le retour du SDK', async () => {
    const result = await provider.createCharge({
      transactionId: CHARGE_ID,
      amount: 120_000,
      currency: 'XOF',
      payer: { operator: 'MTN', phone: '+2290197000001' },
      description: 'Réservation WAY-1',
      expiresAt: new Date(),
    });
    expect(result).toEqual({ providerReference: null, status: ProviderStatus.Pending });
    expect(provider.checkout()).toEqual({ publicKey: 'pub', sandbox: true });
    expect(calls).toHaveLength(0);
  });

  it('vérifie un encaissement auprès de KKiaPay, avec les trois clés', async () => {
    answers = [remote()];
    await expect(provider.fetch(ProviderOperation.Charge, 'tx-1')).resolves.toEqual({
      status: ProviderStatus.Succeeded,
      amount: 120_000,
      currency: 'XOF',
      fees: 2_280,
      chargeId: CHARGE_ID,
    });
    expect(calls[0]).toMatchObject({
      url: 'https://api-sandbox.kkiapay.me/api/v1/transactions/status',
      body: { transactionId: 'tx-1' },
      headers: { 'x-api-key': 'pub', 'x-private-key': 'priv', 'x-secret-key': 'sec' },
    });
  });

  it.each([
    ['PENDING', ProviderStatus.Pending],
    ['FAILED', ProviderStatus.Failed],
    ['INSUFFICIENT_FUND', ProviderStatus.Failed],
    // Déjà remboursé : l'argent a bien été encaissé avant.
    ['REVERTED', ProviderStatus.Succeeded],
  ])('statut %s', async (status, expected) => {
    answers = [remote({ status })];
    expect((await provider.fetch(ProviderOperation.Charge, 'tx-1')).status).toBe(expected);
  });

  it.each(['TRANSACTION_NOT_FOUND', 'INVALID_TRANSACTION', 'STATUT_INCONNU'])(
    'statut %s : rien n’est conclu',
    async (status) => {
      answers = [remote({ status })];
      await expect(provider.fetch(ProviderOperation.Charge, 'tx-1')).rejects.toThrow();
    },
  );

  const refund = { refundPartId: 'part-1', chargeReference: 'tx-1', currency: 'XOF' as const };

  it('rembourse un encaissement entier par KKiaPay', async () => {
    answers = [remote(), { code: 'REVERTED' }];
    const result = await provider.createRefund({ ...refund, amount: 120_000 });
    expect(result).toEqual({ providerReference: 'RV-tx-1', status: ProviderStatus.Pending });
    expect(calls[1].url).toContain('/transactions/revert');
    expect(desk.open).not.toHaveBeenCalled();

    answers = [remote({ status: 'REVERTED' })];
    await expect(provider.fetch(ProviderOperation.Refund, 'RV-tx-1')).resolves.toMatchObject({
      status: ProviderStatus.Succeeded,
      amount: 120_000,
    });
  });

  it('ne rembourse jamais deux fois : un encaissement déjà rendu n’est pas renvoyé', async () => {
    answers = [remote({ status: 'REVERTED' })];
    await provider.createRefund({ ...refund, amount: 120_000 });
    expect(calls).toHaveLength(1);
  });

  it('remboursement partiel : confié au staff, KKiaPay ne sait pas le faire', async () => {
    answers = [remote()];
    desk.open.mockResolvedValue('MT-part-1');
    const result = await provider.createRefund({ ...refund, amount: 50_000 });
    expect(result.providerReference).toBe('MT-part-1');
    expect(desk.open).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'part-1', amount: 50_000, chargeReference: 'tx-1' }),
    );
    desk.observe.mockResolvedValue({ status: 'SUCCEEDED', amount: 50_000, currency: 'XOF' });
    await provider.fetch(ProviderOperation.Refund, 'MT-part-1');
    expect(desk.observe).toHaveBeenCalledWith('MT-part-1');
  });

  it('versement au propriétaire : confié au staff', async () => {
    desk.open.mockResolvedValue('MT-payout-1');
    const recipient = { operator: 'MTN', phone: '+2290197000002' };
    await provider.createPayout({
      payoutId: 'payout-1',
      amount: 9_000,
      currency: 'XOF',
      recipient,
    });
    expect(desk.open).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'payout-1', amount: 9_000, recipient }),
    );
  });

  describe('webhook', () => {
    const body = (changes = {}) =>
      Buffer.from(
        JSON.stringify({
          transactionId: 'tx-1',
          event: 'transaction.success',
          partnerId: CHARGE_ID,
          ...changes,
        }),
      );

    it('désigne l’encaissement, sans rien conclure', () => {
      expect(provider.parseWebhook(body(), { 'x-kkiapay-secret': SECRET })).toEqual({
        eventId: 'tx-1:transaction.success',
        operation: ProviderOperation.Charge,
        providerReference: 'tx-1',
        chargeId: CHARGE_ID,
      });
    });

    it.each([undefined, 'autre', `${SECRET}x`])('refuse le secret %s', (secret) => {
      expect(() => provider.parseWebhook(body(), { 'x-kkiapay-secret': secret })).toThrow(
        /Signature/,
      );
    });

    it('refuse un contenu illisible', () => {
      const headers = { 'x-kkiapay-secret': SECRET };
      expect(() => provider.parseWebhook(Buffer.from('oups'), headers)).toThrow();
      expect(() => provider.parseWebhook(body({ transactionId: 12 }), headers)).toThrow();
    });
  });
});
