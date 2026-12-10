import {
  breakdown,
  type TraceRecord,
  type ShopView,
} from '../../../../libs/contracts/src/shop.js';
import {
  dataset,
  type Dataset,
} from '../../../../libs/contracts/src/ui-primitives.js';

/** Stable source names let the model refer to evidence without copying or inventing row values. */
export function datasetsFromTrace(
  trace: TraceRecord[],
): Record<string, Dataset> {
  const datasets: Record<string, Dataset> = {};
  for (const item of trace) {
    if (!item.id) continue;
    const rows = dataset.safeParse(item.result);
    if (rows.success) datasets[item.id] = rows.data;
    const raw = item.result;
    const chart = breakdown.safeParse(
      typeof raw === 'object' && raw !== null && 'data' in raw
        ? raw.data
        : null,
    );
    if (chart.success) {
      datasets[item.id] = { title: 'Expenses', rows: chart.data.categories };
      datasets[item.id + '_summary'] = {
        title: 'Monthly total',
        rows: [{ month: chart.data.month, total: chart.data.total }],
      };
    }
  }
  return datasets;
}

/** Keep the existing shop sidebar in sync with the latest complete expense report. */
export function expenseSnapshot(trace: TraceRecord[]): ShopView | null {
  for (const item of trace.toReversed()) {
    if (item.tool !== 'monthly_expenses') continue;
    const result = item.result;
    const parsed = breakdown.safeParse(
      typeof result === 'object' && result !== null && 'data' in result
        ? result.data
        : null,
    );
    if (parsed.success) return { kind: 'breakdown', data: parsed.data };
  }
  return null;
}
