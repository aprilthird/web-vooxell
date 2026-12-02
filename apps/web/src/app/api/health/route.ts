import { NextResponse } from 'next/server';
import { getPool } from '@/server/db';

export const dynamic = 'force-dynamic';

/** GET /api/health — checks that the app responds and can reach SQL Server. */
export async function GET() {
  try {
    const pool = await getPool();
    await pool.request().query('SELECT 1 AS ok');
    return NextResponse.json({ status: 'ok', database: 'ok' });
  } catch {
    return NextResponse.json({ status: 'degraded', database: 'unreachable' }, { status: 503 });
  }
}
