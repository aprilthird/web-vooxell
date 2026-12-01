import { configAmbiente } from '@/config/ambientes';
import { ejecucionActiva } from '@/lib/dominio';
import { parsearId } from '@/server/http';
import { obtenerEjecucion } from '@/server/repositorios/recalculo';

export const dynamic = 'force-dynamic';

/**
 * GET /api/recalculo/:id/eventos — Server-Sent Events.
 *
 * El stream lee el estado desde la BD (fuente de verdad) cada `intervaloMonitoreoMs`
 * y emite:
 *   event: progreso  -> cuando el estado cambió
 *   event: fin       -> estado final (OK / ERROR); luego se cierra el stream
 *   event: fallo     -> la ejecución no existe o falló la lectura (no se usa "error": choca con el evento nativo de EventSource)
 *   ": ping"         -> comentario keep-alive cuando no hubo cambios
 * Leer desde la BD (y no de memoria) permite varias instancias de la app y que
 * un cliente que recarga la página retome el monitoreo.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parsearId((await params).id);
  if (id === null) return new Response('Id inválido', { status: 400 });

  const intervaloMs = configAmbiente().intervaloMonitoreoMs;
  const encoder = new TextEncoder();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let cerrado = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const escribir = (texto: string) => {
        if (!cerrado) controller.enqueue(encoder.encode(texto));
      };
      const enviar = (evento: string, datos: unknown) =>
        escribir(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);
      const cerrar = () => {
        if (cerrado) return;
        cerrado = true;
        clearTimeout(temporizador);
        controller.close();
      };

      request.signal.addEventListener('abort', cerrar);
      escribir('retry: 3000\n\n'); // el navegador reintenta a los 3 s si se corta la conexión

      let ultimoEnviado = '';
      const consultar = async () => {
        if (cerrado) return;
        try {
          const ejecucion = await obtenerEjecucion(id);
          if (!ejecucion) {
            enviar('fallo', { mensaje: 'La ejecución no existe.' });
            return cerrar();
          }
          const serializado = JSON.stringify(ejecucion);
          if (serializado !== ultimoEnviado) {
            ultimoEnviado = serializado;
            enviar('progreso', ejecucion);
          } else {
            escribir(': ping\n\n');
          }
          if (!ejecucionActiva(ejecucion.estado)) {
            enviar('fin', ejecucion);
            return cerrar();
          }
        } catch (error) {
          console.error(`[sse recalculo #${id}]`, error);
          enviar('fallo', { mensaje: 'No fue posible leer el estado del recálculo.' });
          return cerrar();
        }
        temporizador = setTimeout(consultar, intervaloMs);
      };

      await consultar();
    },
    cancel() {
      cerrado = true;
      clearTimeout(temporizador);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // evita buffering en proxies tipo nginx
    },
  });
}
