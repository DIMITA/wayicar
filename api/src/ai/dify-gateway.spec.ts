import { DifyGateway } from './dify-gateway';
import { reviewVerdict } from './prompts';

type Call = { url: string; key: string; body: Record<string, unknown> };

function gateway(...replies: { status?: number; body?: unknown }[]) {
  const calls: Call[] = [];
  const http = ((url: string, init: RequestInit) => {
    const headers = init.headers as Record<string, string>;
    calls.push({
      url,
      key: headers.authorization,
      body: JSON.parse(init.body as string) as Record<string, unknown>,
    });
    const reply = replies.shift();
    if (!reply) return Promise.reject(new TypeError('fetch failed'));
    return Promise.resolve(
      new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 }),
    );
  }) as typeof fetch;
  const config = { baseUrl: 'https://dify.test/v1', chatKey: 'chat', workflowKey: 'work' };
  return { ai: new DifyGateway(config, http), calls };
}

const TASK = { instructions: 'Traduis', content: 'Hello', userId: 'u1' };
const QUESTION = { question: 'Bonjour', instructions: 'i', context: 'c', userId: 'u1' };

describe('DifyGateway (D-107)', () => {
  it('lance le workflow sans révéler l’identifiant de la personne', async () => {
    const { ai, calls } = gateway({
      body: { data: { status: 'succeeded', outputs: { result: ' Bonjour ' } } },
    });
    await expect(ai.complete(TASK)).resolves.toBe('Bonjour');
    expect(calls[0]).toMatchObject({
      url: 'https://dify.test/v1/workflows/run',
      key: 'Bearer work',
      body: { inputs: { instructions: 'Traduis', content: 'Hello' }, response_mode: 'blocking' },
    });
    expect(calls[0].body.user).toMatch(/^[0-9a-f]{32}$/);
  });

  it.each([
    ['workflow en échec', { body: { data: { status: 'failed', outputs: null } } }],
    ['réponse vide', { body: { data: { status: 'succeeded', outputs: { result: ' ' } } } }],
    ['clé refusée', { status: 401 }],
    ['quota dépassé', { status: 429 }],
  ])('%s : assistant indisponible', async (_, reply) => {
    await expect(gateway(reply).ai.complete(TASK)).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
    });
  });

  it('serveur injoignable : assistant indisponible', async () => {
    await expect(gateway().ai.complete(TASK)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
  });

  it('garde le fil de la conversation', async () => {
    const { ai, calls } = gateway({ body: { answer: 'Oui.', conversation_id: 'c1' } });
    await expect(ai.ask({ ...QUESTION, conversationId: 'c1' })).resolves.toEqual({
      answer: 'Oui.',
      conversationId: 'c1',
    });
    expect(calls[0]).toMatchObject({ key: 'Bearer chat', body: { conversation_id: 'c1' } });
  });

  it('ouvre une nouvelle conversation si l’ancienne est introuvable', async () => {
    const { ai, calls } = gateway(
      { status: 404 },
      { body: { answer: 'Bonjour.', conversation_id: 'c2' } },
    );
    await expect(ai.ask({ ...QUESTION, conversationId: 'c1' })).resolves.toMatchObject({
      conversationId: 'c2',
    });
    expect(calls[1].body.conversation_id).toBe('');
  });
});

describe('verdict sur un avis', () => {
  it.each([
    ['RAS', null],
    ['Je ne sais pas.', null],
    ['SIGNALER : insulte', 'insulte'],
    ['signaler: numéro de téléphone', 'numéro de téléphone'],
    ['SIGNALER', 'Contenu à vérifier'],
  ])('%s', (reply, verdict) => expect(reviewVerdict(reply)).toBe(verdict));
});
