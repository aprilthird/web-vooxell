import Link from 'next/link';
import { buttonClassName } from '@vooxell/ui-kit';

export default function NoEncontrado() {
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
      <h1>No encontrado</h1>
      <p>El recurso que buscas no existe o fue eliminado.</p>
      <div>
        <Link href="/promociones" className={buttonClassName()}>
          Ir a promociones
        </Link>
      </div>
    </div>
  );
}
