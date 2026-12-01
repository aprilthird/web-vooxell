'use client';

import { useEffect } from 'react';
import { Button } from '@vooxell/ui-kit';
import { Aviso } from '@/components/Aviso';

/** Límite de error de la app: p. ej. si SQL Server no está disponible. */
export default function ErrorApp({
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
      <Aviso tono="error" role="alert" titulo="No fue posible cargar la información">
        <p>
          Verifica que la base de datos esté levantada (<code>docker compose up -d</code>) e intenta
          nuevamente.
        </p>
        {error.digest && <p>Referencia: {error.digest}</p>}
      </Aviso>
      <div>
        <Button onClick={reset}>Reintentar</Button>
      </div>
    </div>
  );
}
