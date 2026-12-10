import type { ChartProps, Dataset } from './ui-primitives';

export function formatValue(
  value: unknown,
  format: 'text' | 'number' | 'currency' | 'percent' = 'text',
): string {
  if (value === null || value === undefined) return '—';
  if (typeof value !== 'number' || format === 'text') return String(value);
  if (format === 'currency')
    return (
      'KSh ' +
      new Intl.NumberFormat('en-KE', { maximumFractionDigits: 2 }).format(value)
    );
  return new Intl.NumberFormat(
    'en-KE',
    format === 'percent'
      ? { style: 'percent', maximumFractionDigits: 1 }
      : { maximumFractionDigits: 2 },
  ).format(value);
}

/** Preserve tool values. Only order dated observations and select the requested columns. */
export function chartRows(data: Dataset, props: ChartProps) {
  const rows = [...data.rows];
  if (
    ['line', 'area'].includes(props.kind) &&
    rows.every((row) => /^\d{4}-\d{2}/.test(String(row[props.x])))
  ) {
    rows.sort((a, b) => String(a[props.x]).localeCompare(String(b[props.x])));
  }
  return rows;
}
