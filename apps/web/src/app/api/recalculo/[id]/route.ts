import { NextResponse } from 'next/server';
import { parsearId, respuestaError } from '@/server/http';
import { obtenerEjecucion } from '@/server/repositorios/recalculo';

export const dynamic = 'force-dynamic';

/** GET /api/recalculo/:id — estado puntual (alternativa de sondeo al stream SSE). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parsearId((await params).id);
  if (id === null) {
    return NextResponse.json({ codigo: 'VALIDACION', mensaje: 'Id inválido.' }, { status: 400 });
  }
  try {
    const ejecucion = await obtenerEjecucion(id);
    if (!ejecucion) {
      return NextResponse.json(
        { codigo: 'NO_ENCONTRADO', mensaje: 'La ejecución no existe.' },
        { status: 404 },
      );
    }
    return NextResponse.json(ejecucion, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return respuestaError(error);
  }
}
