import { pool } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (data: unknown) =>
        controller.enqueue(enc.encode(`event: count\ndata: ${JSON.stringify(data)}\n\n`));

      const init = await pool.query('SELECT count(*)::int AS count FROM waitlist');
      send({ count: Number(init.rows[0].count) });

      const client = await pool.connect();
      const onNotify = async () => {
        try {
          const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
          send({ count: Number(r.rows[0].count) });
        } catch {
          // ignore query errors — client may be disconnecting
        }
      };
      client.on('notification', onNotify);
      await client.query('LISTEN waitlist_inserted');

      const keepalive = setInterval(() => {
        try {
          controller.enqueue(enc.encode(': ping\n\n'));
        } catch {
          cleanup();
        }
      }, 25_000);

      const cleanup = () => {
        clearInterval(keepalive);
        client.removeListener('notification', onNotify);
        client.query('UNLISTEN waitlist_inserted').catch(() => {});
        client.release();
        try { controller.close(); } catch {}
      };

      // Store cleanup so the cancel hook can call it
      (controller as unknown as Record<string, unknown>)._carpoolCleanup = cleanup;
    },
    cancel() {
      // Best-effort cleanup if the runtime invokes cancel
      // (Node's web streams do call this on response close in recent versions)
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
