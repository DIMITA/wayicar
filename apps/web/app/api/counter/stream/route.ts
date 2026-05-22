import { Pool } from 'pg';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

declare global {
  // eslint-disable-next-line no-var
  var __carpoolSsePool: Pool | undefined;
}

const ssePool =
  global.__carpoolSsePool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 50,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== 'production') global.__carpoolSsePool = ssePool;

export async function GET() {
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      let closed = false;
      const send = (data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`event: count\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const init = await ssePool.query('SELECT count(*)::int AS count FROM waitlist');
      send({ count: Number(init.rows[0].count) });

      const client = await ssePool.connect();
      const onNotify = async () => {
        try {
          const r = await ssePool.query('SELECT count(*)::int AS count FROM waitlist');
          send({ count: Number(r.rows[0].count) });
        } catch {}
      };
      client.on('notification', onNotify);
      await client.query('LISTEN waitlist_inserted');

      const keepalive = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(': ping\n\n'));
        } catch {
          closed = true;
        }
      }, 25_000);

      cleanup = () => {
        closed = true;
        clearInterval(keepalive);
        client.removeListener('notification', onNotify);
        client.query('UNLISTEN waitlist_inserted').catch(() => {});
        client.release();
        try { controller.close(); } catch {}
      };
    },
    cancel() {
      cleanup?.();
      cleanup = null;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
    },
  });
}
