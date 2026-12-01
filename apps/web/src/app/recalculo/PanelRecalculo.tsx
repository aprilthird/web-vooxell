'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button, IconRefresh, ProgressBar } from '@vooxell/ui-kit';
import { Aviso } from '@/components/Aviso';
import { BadgeRecalculo } from '@/components/Badges';
import { ejecucionActiva, type EjecucionRecalculo } from '@/lib/dominio';
import { formatearDuracion, formatearFechaHora } from '@/lib/formato';
import styles from './recalculo.module.scss';

interface PanelRecalculoProps {
  /** Ejecución activa al cargar la página (o la última, si no hay activa). */
  inicial: EjecucionRecalculo | null;
  zonaHoraria: string;
}

/**
 * Texto para la región aria-live. Sólo cambia en hitos (cambio de estado o cada
 * 25% de avance), para informar sin saturar al lector de pantalla con un anuncio
 * por segundo. Se deriva en el render: no hace falta un efecto.
 */
export function textoAnuncio(ejecucion: EjecucionRecalculo | null): string {
  if (!ejecucion) return '';
  switch (ejecucion.estado) {
    case 'PENDIENTE':
      return `Recálculo número ${ejecucion.id} iniciado. Preparando el proceso.`;
    case 'EN_CURSO':
      return `Recálculo en curso: ${Math.floor(ejecucion.progreso / 25) * 25}% completado.`;
    case 'OK':
      return `Recálculo finalizado correctamente. ${ejecucion.mensaje ?? ''}`;
    case 'ERROR':
      return `El recálculo terminó con error. ${ejecucion.mensaje ?? ''}`;
  }
}

export function PanelRecalculo({ inicial, zonaHoraria }: PanelRecalculoProps) {
  const router = useRouter();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const [ejecucion, setEjecucion] = useState<EjecucionRecalculo | null>(inicial);
  const [idMonitoreado, setIdMonitoreado] = useState<number | null>(
    inicial && ejecucionActiva(inicial.estado) ? inicial.id : null,
  );
  const [intentoConexion, setIntentoConexion] = useState(0);
  const [conexionPerdida, setConexionPerdida] = useState(false);
  const [lanzando, setLanzando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activa = ejecucion !== null && ejecucionActiva(ejecucion.estado);
  const ocupado = activa || lanzando;

  // Monitoreo en tiempo casi real con Server-Sent Events (EventSource).
  useEffect(() => {
    if (idMonitoreado === null) return;
    const fuente = new EventSource(`/api/recalculo/${idMonitoreado}/eventos`);
    const actualizar = (evento: MessageEvent<string>) => {
      setEjecucion(JSON.parse(evento.data) as EjecucionRecalculo);
      setConexionPerdida(false);
    };
    fuente.addEventListener('progreso', actualizar);
    fuente.addEventListener('fin', (evento) => {
      actualizar(evento);
      fuente.close(); // si no se cierra, EventSource reconectaría automáticamente
      setIdMonitoreado(null);
      router.refresh(); // refresca el listado de ejecuciones (Server Component)
    });
    fuente.addEventListener('fallo', (evento) => {
      const { mensaje } = JSON.parse(evento.data) as { mensaje: string };
      setError(mensaje);
      fuente.close();
      setConexionPerdida(true);
    });
    fuente.onerror = () => {
      // CONNECTING = el navegador reintenta solo; CLOSED = se rindió.
      if (fuente.readyState === EventSource.CLOSED) setConexionPerdida(true);
    };
    return () => fuente.close();
  }, [idMonitoreado, intentoConexion, router]);

  const abrirConfirmacion = () => {
    setError(null);
    dialogoRef.current?.showModal(); // modal nativo: foco atrapado y Esc para cerrar
  };

  const cerrarConfirmacion = () => dialogoRef.current?.close();

  const lanzar = async () => {
    cerrarConfirmacion();
    setLanzando(true);
    setError(null);
    try {
      const respuesta = await fetch('/api/recalculo', { method: 'POST' });

      if (respuesta.status === 202) {
        // 202 Accepted: la ejecución quedó registrada; el avance llega por SSE.
        const creada = (await respuesta.json()) as EjecucionRecalculo;
        setEjecucion(creada);
        setIdMonitoreado(creada.id);
      } else {
        const cuerpo = (await respuesta.json()) as {
          mensaje?: string;
          activa?: EjecucionRecalculo | null;
        };
        setError(cuerpo.mensaje ?? 'No fue posible iniciar el recálculo.');
        if (respuesta.status === 409 && cuerpo.activa) {
          // Otra persona ya lo había lanzado: se monitorea esa ejecución.
          setEjecucion(cuerpo.activa);
          setIdMonitoreado(cuerpo.activa.id);
        }
      }
    } catch {
      setError('No fue posible iniciar el recálculo. Revisa tu conexión e intenta nuevamente.');
    } finally {
      setLanzando(false);
    }
  };

  const reconectar = () => {
    setError(null);
    setConexionPerdida(false);
    if (ejecucion) setIdMonitoreado(ejecucion.id);
    setIntentoConexion((n) => n + 1);
  };

  const tonoProgreso =
    ejecucion?.estado === 'ERROR' ? 'danger' : ejecucion?.estado === 'OK' ? 'success' : 'info';

  return (
    <section className={styles.panel} aria-labelledby="titulo-panel">
      <div className={styles.cabecera}>
        <div>
          <h2 id="titulo-panel" className={styles.subtitulo}>
            Ejecución {activa ? 'en curso' : 'más reciente'}
          </h2>
          <p className={styles.tenue}>
            Recalcula los precios de todos los productos activos aplicando las promociones vigentes.
          </p>
        </div>
        <div className={styles.lanzar}>
          <Button
            onClick={abrirConfirmacion}
            disabled={ocupado}
            loading={lanzando}
            iconStart={<IconRefresh />}
            aria-describedby={activa ? 'motivo-deshabilitado' : undefined}
          >
            Recalcular precios
          </Button>
          {activa && (
            <p id="motivo-deshabilitado" className={styles.tenue}>
              Hay un recálculo en curso. Podrás lanzar otro cuando termine.
            </p>
          )}
        </div>
      </div>

      {/* Región viva: anuncia hitos del proceso a lectores de pantalla */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {textoAnuncio(ejecucion)}
      </p>

      {error && (
        <Aviso tono="error" role="alert">
          <p>{error}</p>
        </Aviso>
      )}

      {conexionPerdida && activa && (
        <Aviso tono="advertencia" titulo="Se perdió la conexión con el monitoreo">
          <p>El proceso sigue ejecutándose en el servidor.</p>
          <Button size="sm" variant="secondary" onClick={reconectar}>
            Reconectar
          </Button>
        </Aviso>
      )}

      {ejecucion ? (
        <div className={styles.estado}>
          <div className={styles.fila}>
            <span className={styles.idEjecucion}>#{ejecucion.id}</span>
            <BadgeRecalculo estado={ejecucion.estado} />
          </div>

          <ProgressBar
            label={`Progreso del recálculo #${ejecucion.id}`}
            value={ejecucion.progreso}
            tone={tonoProgreso}
          />

          <dl className={styles.metricas}>
            <div>
              <dt>Productos procesados</dt>
              <dd>
                {ejecucion.productosProcesados} de {ejecucion.productosTotal}
              </dd>
            </div>
            <div>
              <dt>Iniciado</dt>
              <dd>{formatearFechaHora(ejecucion.inicio, zonaHoraria)}</dd>
            </div>
            <div>
              <dt>Duración</dt>
              <dd>
                {ejecucion.fin
                  ? formatearDuracion(ejecucion.inicio, ejecucion.fin)
                  : 'En progreso…'}
              </dd>
            </div>
            <div>
              <dt>Iniciado por</dt>
              <dd>{ejecucion.iniciadoPor}</dd>
            </div>
          </dl>

          {ejecucion.estado === 'OK' && (
            <Aviso tono="exito" titulo="Recálculo completado">
              <p>{ejecucion.mensaje}</p>
            </Aviso>
          )}
          {ejecucion.estado === 'ERROR' && (
            <Aviso tono="error" titulo="El recálculo falló">
              <p>{ejecucion.mensaje}</p>
            </Aviso>
          )}
        </div>
      ) : (
        <p className={styles.tenue}>Todavía no se ha ejecutado ningún recálculo.</p>
      )}

      <dialog
        ref={dialogoRef}
        className={styles.dialogo}
        aria-labelledby="dialogo-titulo"
        aria-describedby="dialogo-descripcion"
      >
        <h2 id="dialogo-titulo">¿Iniciar el recálculo de precios?</h2>
        <p id="dialogo-descripcion">
          Se recalcularán los precios de todos los productos activos. El proceso tarda alrededor de
          un minuto y no se podrá lanzar otro mientras esté en curso.
        </p>
        <div className={styles.accionesDialogo}>
          <Button variant="secondary" onClick={cerrarConfirmacion}>
            Cancelar
          </Button>
          <Button onClick={lanzar}>Sí, iniciar recálculo</Button>
        </div>
      </dialog>
    </section>
  );
}
