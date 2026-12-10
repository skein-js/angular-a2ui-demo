import {
  breakdown,
  currency,
  percent,
  table,
  type ShopView,
  type Breakdown,
  type TraceRecord,
} from '../../../../libs/contracts/src/shop.js';
import { presentSchema, readTools } from '../tools.js';
function readChart(value: unknown) {
  return breakdown.safeParse(
    typeof value === 'object' && value !== null && 'data' in value
      ? value.data
      : undefined,
  );
}

export const lookupUnavailable =
  'I couldn’t get the shop data for that answer. Please try again.';

export function lookupFailed(trace: TraceRecord[]) {
  return readTools.some(({ name }) => {
    const result = trace.findLast((row) => row.tool === name)?.result;
    return typeof result === 'object' && result !== null && 'error' in result;
  });
}

export function presentResult(
  value: unknown,
  trace: TraceRecord[],
): { text: string; view: ShopView | null } {
  const choice = presentSchema.parse(value);
  // The card uses evidence from the tool that Gemini named for this reply.
  const evidence = trace.findLast((row) => row.tool === choice.source)?.result;
  if (choice.view === 'text') {
    const available = choice.source
      ? readChart(evidence).success || table.safeParse(evidence).success
      : !lookupFailed(trace);
    if (available) return { text: choice.text, view: null };
  }
  if (choice.view === 'chart') {
    const chart = readChart(evidence);
    if (chart.success) {
      const text = describeBreakdown(chart.data);
      return { text, view: { kind: 'breakdown', data: chart.data } };
    }
  }
  if (choice.view === 'table') {
    const dataset = table.safeParse(evidence);
    if (dataset.success)
      return { text: choice.text, view: { kind: 'table', data: dataset.data } };
  }
  throw new Error(lookupUnavailable);
}

// Monthly totals arrive in descending amount order, so the first row is the largest category.
function describeBreakdown({ total, categories }: Breakdown): string {
  const largest = categories[0];
  if (!largest) return 'There are no expenses for that month.';
  return `The shop spent ${currency(total)}. ${largest.category} was the largest category at ${currency(largest.amount)} (${percent(largest.share)}).`;
}
