import Form from 'next/form';
import Link from 'next/link';
import { Button, buttonClassName, IconFilter } from '@vooxell/ui-kit';
import { environmentConfig } from '@/config/environments';
import {
  PROMOTION_TYPE_LABEL,
  PROMOTION_TYPES,
  VALIDITIES,
  VALIDITY_LABEL,
  type Category,
} from '@/lib/domain';
import { PAGE_SIZES, type UrlFilters } from '@/lib/promotion-filters';
import styles from './promotions.module.scss';

interface PromotionFiltersProps {
  filters: UrlFilters;
  categories: Category[];
}

/**
 * GET form: filters live in the URL (shareable, with browser history and working
 * without JavaScript). Next's <Form> performs client-side navigation.
 * Applied with an explicit button (not on every select change) so the context of
 * keyboard and screen reader users does not move unexpectedly (WCAG 3.2.2).
 */
export function PromotionFilters({ filters, categories }: PromotionFiltersProps) {
  const size = filters.size ?? environmentConfig().defaultPageSize;
  return (
    <Form action="/promotions" className={styles.filters} aria-label="Filtros de promociones">
      <div className={styles.field}>
        <label htmlFor="filter-q">Buscar</label>
        <input
          id="filter-q"
          name="q"
          type="search"
          defaultValue={filters.q ?? ''}
          placeholder="Código o nombre"
          maxLength={100}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-category">Categoría</label>
        <select id="filter-category" name="category" defaultValue={filters.category ?? ''}>
          <option value="">Todas</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-type">Tipo</label>
        <select id="filter-type" name="type" defaultValue={filters.type ?? ''}>
          <option value="">Todos</option>
          {PROMOTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {PROMOTION_TYPE_LABEL[type]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-status">Estado</label>
        <select id="filter-status" name="status" defaultValue={filters.status ?? ''}>
          <option value="">Todos</option>
          <option value="active">Activa</option>
          <option value="inactive">Inactiva</option>
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-validity">Vigencia</label>
        <select id="filter-validity" name="validity" defaultValue={filters.validity ?? ''}>
          <option value="">Todas</option>
          {VALIDITIES.map((validity) => (
            <option key={validity} value={validity}>
              {VALIDITY_LABEL[validity]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filter-size">Por página</label>
        <select id="filter-size" name="size" defaultValue={size}>
          {PAGE_SIZES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.filterActions}>
        <Button type="submit" iconStart={<IconFilter />}>
          Aplicar filtros
        </Button>
        <Link href="/promotions" className={buttonClassName({ variant: 'ghost' })}>
          Limpiar
        </Link>
      </div>
    </Form>
  );
}
