'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button, IconRefresh, ProgressBar } from '@vooxell/ui-kit';
import { Notice } from '@/components/Notice';
import { RecalculationBadge } from '@/components/Badges';
import { isRunActive, type RecalculationRun } from '@/lib/domain';
import { formatDateTime, formatDuration } from '@/lib/format';
import styles from './recalculation.module.scss';

interface RecalculationPanelProps {
  /** Active run when the page loads (or the latest one, if none is active). */
  initialRun: RecalculationRun | null;
  timeZone: string;
}

/**
 * Text for the aria-live region. It only changes at milestones (status change or
 * every 25% of progress) to inform without flooding the screen reader with one
 * announcement per second. Derived during render: no effect needed.
 */
export function announcementText(run: RecalculationRun | null): string {
  if (!run) return '';
  switch (run.status) {
    case 'PENDIENTE':
      return `Recálculo número ${run.id} iniciado. Preparando el proceso.`;
    case 'EN_CURSO':
      return `Recálculo en curso: ${Math.floor(run.progress / 25) * 25}% completado.`;
    case 'OK':
      return `Recálculo finalizado correctamente. ${run.message ?? ''}`;
    case 'ERROR':
      return `El recálculo terminó con error. ${run.message ?? ''}`;
  }
}

export function RecalculationPanel({ initialRun, timeZone }: RecalculationPanelProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [run, setRun] = useState<RecalculationRun | null>(initialRun);
  const [monitoredId, setMonitoredId] = useState<number | null>(
    initialRun && isRunActive(initialRun.status) ? initialRun.id : null,
  );
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [connectionLost, setConnectionLost] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = run !== null && isRunActive(run.status);
  const busy = active || launching;

  // Near real-time monitoring with Server-Sent Events (EventSource).
  useEffect(() => {
    if (monitoredId === null) return;
    const source = new EventSource(`/api/recalculations/${monitoredId}/events`);
    const update = (event: MessageEvent<string>) => {
      setRun(JSON.parse(event.data) as RecalculationRun);
      setConnectionLost(false);
    };
    source.addEventListener('progress', update);
    source.addEventListener('done', (event) => {
      update(event);
      source.close(); // otherwise EventSource would reconnect automatically
      setMonitoredId(null);
      router.refresh(); // refreshes the run history (Server Component)
    });
    source.addEventListener('failure', (event) => {
      const { message } = JSON.parse(event.data) as { message: string };
      setError(message);
      source.close();
      setConnectionLost(true);
    });
    source.onerror = () => {
      // CONNECTING = the browser retries by itself; CLOSED = it gave up.
      if (source.readyState === EventSource.CLOSED) setConnectionLost(true);
    };
    return () => source.close();
  }, [monitoredId, connectionAttempt, router]);

  const openConfirmation = () => {
    setError(null);
    dialogRef.current?.showModal(); // native modal: traps focus and closes with Esc
  };

  const closeConfirmation = () => dialogRef.current?.close();

  const launch = async () => {
    closeConfirmation();
    setLaunching(true);
    setError(null);
    try {
      const response = await fetch('/api/recalculations', { method: 'POST' });

      if (response.status === 202) {
        // 202 Accepted: the run was registered; progress arrives through SSE.
        const created = (await response.json()) as RecalculationRun;
        setRun(created);
        setMonitoredId(created.id);
      } else {
        const body = (await response.json()) as {
          message?: string;
          activeRun?: RecalculationRun | null;
        };
        setError(body.message ?? 'No fue posible iniciar el recálculo.');
        if (response.status === 409 && body.activeRun) {
          // Someone else had already launched it: monitor that run instead.
          setRun(body.activeRun);
          setMonitoredId(body.activeRun.id);
        }
      }
    } catch {
      setError('No fue posible iniciar el recálculo. Revisa tu conexión e intenta nuevamente.');
    } finally {
      setLaunching(false);
    }
  };

  const reconnect = () => {
    setError(null);
    setConnectionLost(false);
    if (run) setMonitoredId(run.id);
    setConnectionAttempt((n) => n + 1);
  };

  const progressTone =
    run?.status === 'ERROR' ? 'danger' : run?.status === 'OK' ? 'success' : 'info';

  return (
    <section className={styles.panel} aria-labelledby="panel-title">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="panel-title" className={styles.subtitle}>
            Ejecución {active ? 'en curso' : 'más reciente'}
          </h2>
          <p className={styles.muted}>
            Recalcula los precios de todos los productos activos aplicando las promociones vigentes.
          </p>
        </div>
        <div className={styles.launch}>
          <Button
            onClick={openConfirmation}
            disabled={busy}
            loading={launching}
            iconStart={<IconRefresh />}
            aria-describedby={active ? 'disabled-reason' : undefined}
          >
            Recalcular precios
          </Button>
          {active && (
            <p id="disabled-reason" className={styles.muted}>
              Hay un recálculo en curso. Podrás lanzar otro cuando termine.
            </p>
          )}
        </div>
      </div>

      {/* Live region: announces process milestones to screen readers */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcementText(run)}
      </p>

      {error && (
        <Notice tone="error" role="alert">
          <p>{error}</p>
        </Notice>
      )}

      {connectionLost && active && (
        <Notice tone="warning" title="Se perdió la conexión con el monitoreo">
          <p>El proceso sigue ejecutándose en el servidor.</p>
          <Button size="sm" variant="secondary" onClick={reconnect}>
            Reconectar
          </Button>
        </Notice>
      )}

      {run ? (
        <div className={styles.status}>
          <div className={styles.row}>
            <span className={styles.runId}>#{run.id}</span>
            <RecalculationBadge status={run.status} />
          </div>

          <ProgressBar
            label={`Progreso del recálculo #${run.id}`}
            value={run.progress}
            tone={progressTone}
          />

          <dl className={styles.metrics}>
            <div>
              <dt>Productos procesados</dt>
              <dd>
                {run.processedProducts} de {run.totalProducts}
              </dd>
            </div>
            <div>
              <dt>Iniciado</dt>
              <dd>{formatDateTime(run.startedAt, timeZone)}</dd>
            </div>
            <div>
              <dt>Duración</dt>
              <dd>
                {run.finishedAt ? formatDuration(run.startedAt, run.finishedAt) : 'En progreso…'}
              </dd>
            </div>
            <div>
              <dt>Iniciado por</dt>
              <dd>{run.startedBy}</dd>
            </div>
          </dl>

          {run.status === 'OK' && (
            <Notice tone="success" title="Recálculo completado">
              <p>{run.message}</p>
            </Notice>
          )}
          {run.status === 'ERROR' && (
            <Notice tone="error" title="El recálculo falló">
              <p>{run.message}</p>
            </Notice>
          )}
        </div>
      ) : (
        <p className={styles.muted}>Todavía no se ha ejecutado ningún recálculo.</p>
      )}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="dialog-title"
        aria-describedby="dialog-description"
      >
        <h2 id="dialog-title">¿Iniciar el recálculo de precios?</h2>
        <p id="dialog-description">
          Se recalcularán los precios de todos los productos activos. El proceso tarda alrededor de
          un minuto y no se podrá lanzar otro mientras esté en curso.
        </p>
        <div className={styles.dialogActions}>
          <Button variant="secondary" onClick={closeConfirmation}>
            Cancelar
          </Button>
          <Button onClick={launch}>Sí, iniciar recálculo</Button>
        </div>
      </dialog>
    </section>
  );
}
