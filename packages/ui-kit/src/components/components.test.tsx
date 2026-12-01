import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button/Button';
import { DataTable, type DataTableColumn } from './DataTable/DataTable';
import { ProgressBar } from './ProgressBar/ProgressBar';
import { StatusBadge } from './StatusBadge/StatusBadge';

describe('Button', () => {
  it('es type="button" por defecto y responde al clic', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('en estado loading queda deshabilitado y con aria-busy', () => {
    render(<Button loading>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});

describe('StatusBadge', () => {
  it('muestra el texto del estado (el color no es la única señal)', () => {
    render(<StatusBadge label="En curso" tone="info" pulse />);
    expect(screen.getByText('En curso')).toBeInTheDocument();
  });
});

describe('DataTable', () => {
  interface Fila {
    id: number;
    nombre: string;
    monto: number;
  }
  const columnas: DataTableColumn<Fila>[] = [
    { id: 'nombre', header: 'Nombre', accessor: 'nombre', isRowHeader: true },
    { id: 'monto', header: 'Monto', cell: (f) => `$${f.monto}`, align: 'end' },
  ];

  it('renderiza encabezados, filas y caption accesible', () => {
    render(
      <DataTable
        caption="Ventas"
        columns={columnas}
        rows={[
          { id: 1, nombre: 'Uno', monto: 10 },
          { id: 2, nombre: 'Dos', monto: 20 },
        ]}
        getRowKey={(f) => f.id}
      />,
    );
    expect(screen.getByRole('table', { name: 'Ventas' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Monto' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Dos' })).toBeInTheDocument();
    expect(screen.getByText('$20')).toBeInTheDocument();
  });

  it('muestra el mensaje de vacío', () => {
    render(
      <DataTable
        caption="Ventas"
        columns={columnas}
        rows={[]}
        getRowKey={(f) => f.id}
        emptyMessage="Sin datos"
      />,
    );
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
  });
});

describe('ProgressBar', () => {
  it('expone el progreso con role=progressbar y lo acota a 0..100', () => {
    render(<ProgressBar label="Progreso" value={140} />);
    const bar = screen.getByRole('progressbar', { name: 'Progreso' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });
});
