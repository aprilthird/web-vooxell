import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button/Button';
import { DataTable, type DataTableColumn } from './DataTable/DataTable';
import { ProgressBar } from './ProgressBar/ProgressBar';
import { StatusBadge } from './StatusBadge/StatusBadge';

describe('Button', () => {
  it('is type="button" by default and handles clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is disabled and aria-busy while loading', () => {
    render(<Button loading>Guardar</Button>);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});

describe('StatusBadge', () => {
  it('shows the status text (color is not the only signal)', () => {
    render(<StatusBadge label="En curso" tone="info" pulse />);
    expect(screen.getByText('En curso')).toBeInTheDocument();
  });
});

describe('DataTable', () => {
  interface Row {
    id: number;
    name: string;
    amount: number;
  }
  const columns: DataTableColumn<Row>[] = [
    { id: 'name', header: 'Nombre', accessor: 'name', isRowHeader: true },
    { id: 'amount', header: 'Monto', cell: (r) => `$${r.amount}`, align: 'end' },
  ];

  it('renders headers, rows and an accessible caption', () => {
    render(
      <DataTable
        caption="Ventas"
        columns={columns}
        rows={[
          { id: 1, name: 'Uno', amount: 10 },
          { id: 2, name: 'Dos', amount: 20 },
        ]}
        getRowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('table', { name: 'Ventas' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Monto' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Dos' })).toBeInTheDocument();
    expect(screen.getByText('$20')).toBeInTheDocument();
  });

  it('shows the empty message', () => {
    render(
      <DataTable
        caption="Ventas"
        columns={columns}
        rows={[]}
        getRowKey={(r) => r.id}
        emptyMessage="Sin datos"
      />,
    );
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
  });
});

describe('ProgressBar', () => {
  it('exposes progress with role=progressbar and clamps it to 0..100', () => {
    render(<ProgressBar label="Progreso" value={140} />);
    const bar = screen.getByRole('progressbar', { name: 'Progreso' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });
});
