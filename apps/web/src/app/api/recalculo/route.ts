import { after, NextResponse, type NextRequest } from 'next/server';
import { ErrorNegocio } from '@/server/errores';
import { respuestaError } from '@/server/http';
import { listarEjecuciones, obtenerEjecucionActiva } from '@/server/repositorios/recalculo';
import { lanzarRecalculo } from '@/server/recalculo/servicio';

export const dynamic = 'force-dynamic';

/**
 * POST /api/recalculo
 * Inicia el recálculo y responde 202 Accepted con la ejecución (id incluido) SIN esperar
 * a que termine. El trabajo largo se agenda con after(): Next.js lo ejecuta después de
 * enviar la respuesta.
 * 409 si ya hay una ejecución en curso (garantizado en BD con applock + índice único
 * filtrado); en ese caso se devuelve también la ejecución activa para monitorearla.
 */
export async function POST() {
  try {
    const ejecucion = await lanzarRecalculo((tarea) => after(tarea));
    return NextResponse.json(ejecucion, {
      status: 202,
      headers: { Location: `/api/recalculo/${ejecucion.id}` },
    });
  } catch (error) {
    if (error instanceof ErrorNegocio && error.codigo === 'RECALCULO_EN_CURSO') {
      const activa = await obtenerEjecucionActiva().catch(() => null);
      return NextResponse.json(
        { codigo: error.codigo, mensaje: error.message, activa },
        { status: 409 },
      );
    }
    return respuestaError(error);
  }
}

/** GET /api/recalculo?pagina=1&tamano=10 — historial de ejecuciones. */
export async function GET(request: NextRequest) {
  try {
    const pagina = Math.max(1, Number(request.nextUrl.searchParams.get('pagina')) || 1);
    const tamano = Math.min(
      100,
      Math.max(1, Number(request.nextUrl.searchParams.get('tamano')) || 10),
    );
    return NextResponse.json(await listarEjecuciones(pagina, tamano));
  } catch (error) {
    return respuestaError(error);
  }
}
