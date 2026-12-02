import { NextResponse } from 'next/server';
import { errorResponse, parseId } from '@/server/http';
import { getRun } from '@/server/repositories/recalculations';

export const dynamic = 'force-dynamic';

/** GET /api/recalculations/:id — point-in-time status (polling alternative to the SSE stream). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (id === null) {
    return NextResponse.json({ code: 'VALIDATION', message: 'Id inválido.' }, { status: 400 });
  }
  try {
    const run = await getRun(id);
    if (!run) {
      return NextResponse.json(
        { code: 'NOT_FOUND', message: 'La ejecución no existe.' },
        { status: 404 },
      );
    }
    return NextResponse.json(run, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
