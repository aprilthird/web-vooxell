'use client';

import { useEffect } from 'react';
import { Button } from '@vooxell/ui-kit';
import { Notice } from '@/components/Notice';

/** App error boundary: e.g. when SQL Server is not available. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
      <h1>Algo salió mal</h1>
      <Notice tone="error" role="alert" title="No fue posible cargar la información">
        <p>
          Verifica que la base de datos esté levantada (<code>docker compose up -d</code>) e intenta
          nuevamente.
        </p>
        {error.digest && <p>Referencia: {error.digest}</p>}
      </Notice>
      <div>
        <Button onClick={reset}>Reintentar</Button>
      </div>
    </div>
  );
}
