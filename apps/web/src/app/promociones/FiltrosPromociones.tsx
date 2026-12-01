import Form from 'next/form';
import Link from 'next/link';
import { Button, buttonClassName, IconFilter } from '@vooxell/ui-kit';
import { configAmbiente } from '@/config/ambientes';
import {
  ETIQUETA_TIPO,
  ETIQUETA_VIGENCIA,
  TIPOS_PROMOCION,
  VIGENCIAS,
  type Categoria,
} from '@/lib/dominio';
import { TAMANOS_PAGINA, type FiltrosUrl } from '@/lib/filtros-promocion';
import styles from './promociones.module.scss';

interface FiltrosPromocionesProps {
  filtros: FiltrosUrl;
  categorias: Categoria[];
}

/**
 * Formulario GET: los filtros viven en la URL (compartibles, con historial del
 * navegador y funcionan sin JavaScript). <Form> de Next hace navegación cliente.
 * Se aplica con un botón explícito (no al cambiar cada select) para no mover el
 * contexto de quien navega con teclado o lector de pantalla (WCAG 3.2.2).
 */
export function FiltrosPromociones({ filtros, categorias }: FiltrosPromocionesProps) {
  const tamano = filtros.tamano ?? configAmbiente().tamanoPaginaPorDefecto;
  return (
    <Form action="/promociones" className={styles.filtros} aria-label="Filtros de promociones">
      <div className={styles.campo}>
        <label htmlFor="filtro-q">Buscar</label>
        <input
          id="filtro-q"
          name="q"
          type="search"
          defaultValue={filtros.q ?? ''}
          placeholder="Código o nombre"
          maxLength={100}
        />
      </div>

      <div className={styles.campo}>
        <label htmlFor="filtro-categoria">Categoría</label>
        <select id="filtro-categoria" name="categoria" defaultValue={filtros.categoria ?? ''}>
          <option value="">Todas</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.campo}>
        <label htmlFor="filtro-tipo">Tipo</label>
        <select id="filtro-tipo" name="tipo" defaultValue={filtros.tipo ?? ''}>
          <option value="">Todos</option>
          {TIPOS_PROMOCION.map((tipo) => (
            <option key={tipo} value={tipo}>
              {ETIQUETA_TIPO[tipo]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.campo}>
        <label htmlFor="filtro-estado">Estado</label>
        <select id="filtro-estado" name="estado" defaultValue={filtros.estado ?? ''}>
          <option value="">Todos</option>
          <option value="activa">Activa</option>
          <option value="inactiva">Inactiva</option>
        </select>
      </div>

      <div className={styles.campo}>
        <label htmlFor="filtro-vigencia">Vigencia</label>
        <select id="filtro-vigencia" name="vigencia" defaultValue={filtros.vigencia ?? ''}>
          <option value="">Todas</option>
          {VIGENCIAS.map((vigencia) => (
            <option key={vigencia} value={vigencia}>
              {ETIQUETA_VIGENCIA[vigencia]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.campo}>
        <label htmlFor="filtro-tamano">Por página</label>
        <select id="filtro-tamano" name="tamano" defaultValue={tamano}>
          {TAMANOS_PAGINA.map((opcion) => (
            <option key={opcion} value={opcion}>
              {opcion}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.accionesFiltro}>
        <Button type="submit" iconStart={<IconFilter />}>
          Aplicar filtros
        </Button>
        <Link href="/promociones" className={buttonClassName({ variant: 'ghost' })}>
          Limpiar
        </Link>
      </div>
    </Form>
  );
}
