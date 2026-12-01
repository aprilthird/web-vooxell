import { NextResponse } from 'next/server';
import { obtenerPool } from '@/server/db';

export const dynamic = 'force-dynamic';

/** GET /api/health — verifica que la app responde y que hay conexión con SQL Server. */
export async function GET() {
  try {
    const pool = await obtenerPool();
    await pool.request().query('SELECT 1 AS ok');
    return NextResponse.json({ estado: 'ok', baseDeDatos: 'ok' });
  } catch {
    return NextResponse.json({ estado: 'degradado', baseDeDatos: 'sin conexión' }, { status: 503 });
  }
}
