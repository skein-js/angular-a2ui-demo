import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { validateComposition } from '../../src/composition/validation';
import {
  compositionWire,
  type JsonSpec,
} from '../../../../libs/contracts/src/composition';
import {
  prepareCommand,
  readThread,
} from '../../../../libs/chat-ui/src/shop-stream';
import { createCatalogTool } from '../../src/composition/catalog-tool';
import { validateFormValues } from '../../../../libs/contracts/src/form-values';
import { chartRows } from '../../../../libs/contracts/src/chart-data';
import { chartProps } from '../../../../libs/contracts/src/ui-primitives';
import type { ThreadState } from '@langchain/langgraph-sdk';

const trace = [
  {
    id: 'data_0',
    tool: 'sales_trend',
    request: {},
    result: {
      title: 'Sales',
      rows: [
        { period: '2026-11-11', revenue: 7410, gross_profit: 2090 },
        { period: '2026-11-04', revenue: 16380, gross_profit: 4620 },
      ],
    },
  },
];
const spec: JsonSpec = {
  root: 'root',
  elements: {
    root: { type: 'Column', props: {}, children: ['chart', 'form'] },
    chart: {
      type: 'Chart',
      props: {
        title: 'Sales',
        source: 'data_0',
        kind: 'line',
        x: 'period',
        series: [{ field: 'revenue', label: 'Revenue', format: 'currency' }],
      },
      children: [],
    },
    form: {
      type: 'Form',
      props: { actionId: 'purchase' },
      children: ['quantity'],
    },
    quantity: {
      type: 'NumberInput',
      props: {
        name: 'quantity',
        label: 'Bags',
        min: 1,
        max: 500,
        initial: 24,
        required: true,
      },
      children: [],
    },
  },
};
const actions = [
  {
    id: 'purchase',
    label: 'Review order',
    kind: 'proposal',
    name: 'purchase',
    params: { sku: 'RICE-2KG', supplierId: 'SUP-EAST' },
  },
];
function document(renderer: 'json-render' | 'a2ui', current = spec) {
  const common = { text: 'Sales and a draft form.', actions };
  return renderer === 'json-render'
    ? { ...common, spec: current }
    : {
        ...common,
        layout: {
          components: Object.entries(current.elements).map(([id, node]) => ({
            id,
            component: node.type,
            ...node.props,
            ...(node.children.length ? { children: node.children } : {}),
          })),
        },
      };
}

test.each(['json-render', 'a2ui'] as const)(
  '%s preserves a multi-part composition and supplies native data/action bindings',
  (renderer) => {
    const { ui } = validateComposition(document(renderer), renderer, trace);
    const wire = compositionWire(ui, randomUUID());
    expect(ui.datasets['data_0'].rows).toEqual(trace[0].result.rows);
    expect(ui.fields['purchase'][0].initial).toBe(24);
    const encoded = JSON.stringify(wire);
    expect(encoded).toContain(
      renderer === 'a2ui'
        ? '"@path":"/forms/purchase/quantity"'
        : '"$bindState":"/forms/purchase/quantity"',
    );
    expect(encoded).toContain('shop_action');
    expect(encoded).toContain('/datasets/data_0');
  },
);

test('rejects broken trees, fabricated data references, nonnumeric chart series and fixed-field overrides', () => {
  const altered = structuredClone(spec);
  altered.elements['root'].children.push('root');
  expect(() =>
    validateComposition(document('json-render', altered), 'json-render', trace),
  ).toThrow('tree');
  const wrongSource = structuredClone(spec);
  wrongSource.elements['chart'].props['source'] = 'invented';
  expect(() =>
    validateComposition(
      document('json-render', wrongSource),
      'json-render',
      trace,
    ),
  ).toThrow('Unknown data');
  const wrongSeries = structuredClone(spec);
  wrongSeries.elements['chart'].props['series'] = [
    { field: 'period', label: 'Date' },
  ];
  expect(() =>
    validateComposition(
      document('json-render', wrongSeries),
      'json-render',
      trace,
    ),
  ).toThrow('numeric');
  const override = structuredClone(spec);
  override.elements['quantity'].props['name'] = 'sku';
  expect(() =>
    validateComposition(
      document('json-render', override),
      'json-render',
      trace,
    ),
  ).toThrow('fixed parameters');
});

test('server repeats form validation and rejects unexpected fields', () => {
  const { ui } = validateComposition(
    document('json-render'),
    'json-render',
    trace,
  );
  expect(validateFormValues(ui.fields['purchase'], { quantity: 32 })).toEqual({
    quantity: 32,
  });
  expect(() =>
    validateFormValues(ui.fields['purchase'], { quantity: 0 }),
  ).toThrow('at least 1');
  expect(() =>
    validateFormValues(ui.fields['purchase'], { quantity: 32, price: 1 }),
  ).toThrow('Unexpected');
});

test('catalog discovery returns Zod descriptions and selected schemas without a system-prompt catalog', async () => {
  const tool = createCatalogTool('json-render');
  const index = await tool.invoke({ components: [] });
  expect(JSON.stringify(index)).toContain('Plot numeric fields');
  const details = await tool.invoke({ components: ['Chart'] });
  expect(Object.keys(details.components)).toEqual(['Chart']);
  expect(JSON.stringify(details)).toContain('Exact dataset source ID');
  const a2ui = await createCatalogTool('a2ui').invoke({
    components: ['Card', 'Form'],
  });
  expect(JSON.stringify(a2ui.components)).toContain('children');
  expect(JSON.stringify(a2ui.components)).toContain('Connect every child');
});

test('restores UI-only replies and disables actions on history entries', () => {
  const { ui } = validateComposition(
    document('json-render'),
    'json-render',
    trace,
  );
  const saved = { id: randomUUID(), text: 'Sales', view: null, ui };
  const latest = { id: randomUUID(), text: 'Done', view: null };
  const checkpoint = {
    values: {
      reply: latest,
      messages: [
        {
          type: 'ai',
          content: saved.text,
          additional_kwargs: { shopReply: saved },
        },
      ],
    },
    tasks: [],
  } as unknown as ThreadState;
  const result = readThread(checkpoint, 'json-render', randomUUID(), 'idle');
  expect(result.messages[0].attachment?.ui).toEqual(ui);
  expect(result.messages[0].attachment?.interactive).toBe(false);
});

test.each(['shop', 'shop-json-render', 'shop-a2ui'] as const)(
  'transport retains %s for both start and approval commands',
  (assistantId) => {
    for (const method of ['run.start', 'input.respond']) {
      const result = JSON.parse(
        prepareCommand(
          JSON.stringify({ id: 1, method, params: {} }),
          assistantId,
        ),
      );
      expect(result.params.assistant_id).toBe(assistantId);
      expect(result.params.if_thread_status).toEqual(
        method === 'run.start' ? ['idle', 'error'] : ['interrupted'],
      );
    }
  },
);

test('time-series sorting preserves the exact tool values without mutating the dataset', () => {
  const options = chartProps.parse(spec.elements['chart'].props);
  expect(
    chartRows(trace[0].result, options).map((row) => row['revenue']),
  ).toEqual([16380, 7410]);
  expect(trace[0].result.rows[0].period).toBe('2026-11-11');
});
