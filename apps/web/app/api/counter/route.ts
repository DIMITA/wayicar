import { NextResponse } from 'next/server';
import { pool } from '@carpool/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
    return NextResponse.json({ count: Number(r.rows[0].count) }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    // DB unreachable — return 0 so the client UI degrades gracefully
    return NextResponse.json({ count: 0 }, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
