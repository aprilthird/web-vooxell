import { environmentConfig } from '@/config/environments';
import { isRunActive } from '@/lib/domain';
import { parseId } from '@/server/http';
import { getRun } from '@/server/repositories/recalculations';

export const dynamic = 'force-dynamic';

/**
 * GET /api/recalculations/:id/events — Server-Sent Events.
 *
 * The stream reads the status from the database (source of truth) every
 * `monitorIntervalMs` and emits:
 *   event: progress -> when the status changed
 *   event: done     -> final status (OK / ERROR); then the stream is closed
 *   event: failure  -> the run does not exist or reading failed (not "error": it clashes
 *                      with EventSource's native error event)
 *   ": ping"        -> keep-alive comment when nothing changed
 * Reading from the database (not from memory) supports several app instances and lets
 * a client that reloads the page resume monitoring.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (id === null) return new Response('Id inválido', { status: 400 });

  const intervalMs = environmentConfig().monitorIntervalMs;
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      const send = (event: string, data: unknown) =>
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const close = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        controller.close();
      };

      request.signal.addEventListener('abort', close);
      write('retry: 3000\n\n'); // the browser reconnects after 3 s if the connection drops

      let lastSent = '';
      const poll = async () => {
        if (closed) return;
        try {
          const run = await getRun(id);
          if (!run) {
            send('failure', { message: 'La ejecución no existe.' });
            return close();
          }
          const serialized = JSON.stringify(run);
          if (serialized !== lastSent) {
            lastSent = serialized;
            send('progress', run);
          } else {
            write(': ping\n\n');
          }
          if (!isRunActive(run.status)) {
            send('done', run);
            return close();
          }
        } catch (error) {
          console.error(`[sse recalculation #${id}]`, error);
          send('failure', { message: 'No fue posible leer el estado del recálculo.' });
          return close();
        }
        timer = setTimeout(poll, intervalMs);
      };

      await poll();
    },
    cancel() {
      closed = true;
      clearTimeout(timer);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // avoids buffering in nginx-like proxies
    },
  });
}
