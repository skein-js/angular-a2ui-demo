import { expect, test } from 'vitest';
import { startCompositionTurn } from '../../src/composition/start';
import type { ShopState } from '../../src/workflow/state';

test.each(['json-render', 'a2ui'] as const)(
  '%s retains report evidence for chart follow-ups',
  async (renderer) => {
    const trace = [
      {
        id: 'data_0',
        tool: 'sales_trend',
        request: {},
        result: {
          title: 'Sales',
          rows: [{ period: '2026-11-04', revenue: 16380 }],
        },
      },
    ];
    const state: ShopState = {
      request: { renderer, turn: { kind: 'text', text: 'Show me in a chart' } },
      messages: [],
      trace,
      reply: null,
      pending: null,
      approved: false,
      retryApproval: false,
      rounds: 3,
      uiRepairs: 1,
      finished: true,
    };
    const next = await startCompositionTurn(state, renderer);
    expect(next.trace).toEqual(trace);
    expect(next.uiRepairs).toBe(0);
    expect(next.finished).toBe(false);
  },
);
