import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
  return NextResponse.json({ count: Number(r.rows[0].count) }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
