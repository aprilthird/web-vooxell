import { DataTable, StatusBadge, type DataTableColumn } from '@vooxell/ui-kit';
import { ETIQUETA_OPERACION, type EntradaHistorial } from '@/lib/dominio';
import { formatearFechaHora } from '@/lib/formato';
import { cambiosEntre } from '@/lib/historial';
import styles from '../detalle.module.scss';

interface HistorialCambiosProps {
  historial: EntradaHistorial[];
  zonaHoraria: string;
}

export function HistorialCambios({ historial, zonaHoraria }: HistorialCambiosProps) {
  const columnas: DataTableColumn<EntradaHistorial>[] = [
    {
      id: 'fecha',
      header: 'Fecha',
      isRowHeader: true,
      width: '11rem',
      cell: (entrada) => formatearFechaHora(entrada.fecha, zonaHoraria),
    },
    { id: 'usuario', header: 'Usuario', accessor: 'usuario' },
    {
      id: 'operacion',
      header: 'Operación',
      cell: (entrada) => (
        <StatusBadge
          tone={entrada.operacion === 'INSERT' ? 'success' : 'info'}
          label={ETIQUETA_OPERACION[entrada.operacion]}
        />
      ),
    },
    {
      id: 'cambios',
      header: 'Cambios',
      cell: (entrada) => {
        const cambios = cambiosEntre(entrada.anteriores, entrada.nuevos);
        if (cambios.length === 0)
          return <span className={styles.tenue}>Sin cambios de negocio</span>;
        return (
          <ul className={styles.cambios}>
            {cambios.map((cambio) => (
              <li key={cambio.campo}>
                <strong>{cambio.campo}:</strong>{' '}
                {cambio.antes !== null && (
                  <>
                    <del>
                      <span className="sr-only">antes </span>
                      {cambio.antes}
                    </del>{' '}
                    <span aria-hidden="true">→</span>{' '}
                  </>
                )}
                <ins>
                  {cambio.antes !== null && <span className="sr-only">ahora </span>}
                  {cambio.despues}
                </ins>
              </li>
            ))}
          </ul>
        );
      },
    },
  ];

  return (
    <DataTable
      caption="Historial de cambios de la promoción"
      hideCaption
      columns={columnas}
      rows={historial}
      getRowKey={(entrada) => entrada.id}
      emptyMessage="Esta promoción no tiene cambios registrados."
    />
  );
}
