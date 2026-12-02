import { describe, expect, it } from 'vitest';
import { visiblePages } from '@/components/Pagination';
import { announcementText } from '@/app/recalculation/RecalculationPanel';
import type { PromotionSnapshot, RecalculationRun } from './domain';
import { buildQuery, parseFilters } from './promotion-filters';
import { formatDate, formatDateTime, todayInTimeZone } from './format';
import { changesBetween } from './history';

describe('URL filters', () => {
  it('ignores invalid values instead of breaking the page', () => {
    expect(
      parseFilters({ category: 'abc', type: 'HACK', page: '-3', validity: 'VIGENTE', q: ' ' }),
    ).toEqual({ page: 1, validity: 'VIGENTE' });
  });

  it('builds the query keeping filters and omitting page 1', () => {
    const filters = parseFilters({ type: 'PORCENTAJE', page: '3' });
    expect(buildQuery(filters, { page: 1 })).toBe('?type=PORCENTAJE');
    expect(buildQuery(filters, { page: 4 })).toBe('?type=PORCENTAJE&page=4');
  });
});

describe('visiblePages', () => {
  it('shows edges, neighbours and gaps', () => {
    expect(visiblePages(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10]);
    expect(visiblePages(1, 2)).toEqual([1, 2]);
  });
});

describe('date formatting', () => {
  it('formats calendar dates without time zone shifts', () => {
    expect(formatDate('2026-01-01')).toBe('01-01-2026');
  });

  it('formats date-time deterministically in the given time zone', () => {
    expect(formatDateTime('2026-12-01T23:57:52.361Z', 'America/Santiago')).toBe(
      '01-12-2026 20:57:52',
    );
  });

  it('computes "today" in the configured time zone', () => {
    // 02:00 UTC on January 1st = December 31st in Santiago (UTC-3)
    expect(todayInTimeZone('America/Santiago', new Date('2026-01-01T02:00:00Z'))).toBe(
      '2025-12-31',
    );
  });
});

describe('history', () => {
  const snapshot: PromotionSnapshot = {
    code: 'PROMO-001',
    name: 'Uno',
    categoryId: 1,
    categoryName: 'Electrónica',
    type: 'PORCENTAJE',
    parameters: { percentage: 10 },
    productName: null,
    validFrom: '2026-12-01',
    validTo: '2026-12-31',
    active: true,
  };

  it('lists only the fields that changed', () => {
    const changes = changesBetween(snapshot, {
      ...snapshot,
      parameters: { percentage: 20 },
      active: false,
    });
    expect(changes.map((c) => c.field)).toEqual(['Regla', 'Estado']);
  });

  it('on a creation returns every field without a previous value', () => {
    const changes = changesBetween(null, snapshot);
    expect(changes).toHaveLength(8);
    expect(changes.every((c) => c.before === null)).toBe(true);
  });
});

describe('recalculation aria-live announcements', () => {
  const run: RecalculationRun = {
    id: 7,
    status: 'EN_CURSO',
    progress: 37,
    startedBy: 'demo',
    startedAt: '2026-12-01T10:00:00Z',
    finishedAt: null,
    totalProducts: 48,
    processedProducts: 17,
    message: null,
  };

  it('only changes at 25% milestones to avoid flooding the screen reader', () => {
    expect(announcementText(run)).toBe(announcementText({ ...run, progress: 49 }));
    expect(announcementText(run)).not.toBe(announcementText({ ...run, progress: 50 }));
  });
});
