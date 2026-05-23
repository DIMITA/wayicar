import { Pool, type PoolClient } from 'pg';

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
    connectionTimeoutMillis: 2_000,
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

      // Initial count — fail gracefully if DB unreachable
      let initialCount = 0;
      try {
        const init = await ssePool.query('SELECT count(*)::int AS count FROM waitlist');
        initialCount = Number(init.rows[0].count);
      } catch {
        send({ count: 0 });
        try { controller.close(); } catch {}
        closed = true;
        return;
      }
      send({ count: initialCount });

      // Subscribe to pg_notify — also handle failure gracefully
      let client: PoolClient | null = null;
      try {
        client = await ssePool.connect();
        await client.query('LISTEN waitlist_inserted');
      } catch {
        try { controller.close(); } catch {}
        closed = true;
        if (client) try { client.release(); } catch {}
        return;
      }

      const onNotify = async () => {
        try {
          const r = await ssePool.query('SELECT count(*)::int AS count FROM waitlist');
          send({ count: Number(r.rows[0].count) });
        } catch {}
      };
      client.on('notification', onNotify);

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
        if (client) {
          client.removeListener('notification', onNotify);
          client.query('UNLISTEN waitlist_inserted').catch(() => {});
          client.release();
        }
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
