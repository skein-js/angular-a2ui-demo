import { expect, test } from 'vitest';
import { validateComposition } from '../../src/composition/validation';
import { validateAction } from '../../src/composition/action-validation';

function form(
  renderer: 'json-render' | 'a2ui',
  field = 'quantity',
  params: Record<string, string | number> = {
    sku: 'RICE-2KG',
    supplierId: 'SUP-EAST',
  },
  control = 'NumberInput',
  initial?: unknown,
) {
  const nodes = [
    {
      id: 'root',
      type: 'Form',
      props: { actionId: 'buy' },
      children: ['input'],
    },
    {
      id: 'input',
      type: control,
      props: {
        name: field,
        label: 'Bags',
        ...(initial === undefined ? {} : { initial }),
      },
      children: [],
    },
  ];
  return {
    text: 'Order rice.',
    actions: [
      {
        id: 'buy',
        kind: 'proposal',
        name: 'purchase',
        label: 'Review order',
        params,
      },
    ],
    ...(renderer === 'json-render'
      ? {
          spec: {
            root: 'root',
            elements: Object.fromEntries(
              nodes.map(({ id, ...node }) => [id, node]),
            ),
          },
        }
      : {
          layout: {
            components: nodes.map(({ id, type, props, children }) => ({
              id,
              component: type,
              ...props,
              children,
            })),
          },
        }),
  };
}

test.each(['json-render', 'a2ui'] as const)(
  '%s rejects unusable actions before displaying them and permits an initially empty form',
  (renderer) => {
    expect(() =>
      validateComposition(form(renderer, 'amount'), renderer, []),
    ).toThrow('amount');
    const missing = form(renderer, 'quantity', { sku: 'RICE-2KG' });
    expect(() => validateComposition(missing, renderer, [])).toThrow(
      'supplierId',
    );
    const invalid = form(renderer);
    invalid.actions[0].params.supplierId = '';
    expect(() => validateComposition(invalid, renderer, [])).toThrow(
      'supplierId',
    );
    expect(() =>
      validateComposition(
        form(renderer, 'quantity', undefined, 'TextInput'),
        renderer,
        [],
      ),
    ).toThrow('control');
    expect(() =>
      validateComposition(
        form(renderer, 'quantity', undefined, 'NumberInput', 'many'),
        renderer,
        [],
      ),
    ).toThrow('number');
    // Values can start blank or below the accepted range; submission owns their validation.
    expect(() =>
      validateComposition(form(renderer), renderer, []),
    ).not.toThrow();
  },
);

test('query buttons require complete valid tool arguments and review proposals allow an omitted expense', () => {
  const query = {
    id: 'sales',
    kind: 'query' as const,
    name: 'sales_trend',
    label: 'Sales',
  };
  expect(() =>
    validateAction({ ...query, params: { month: '2026-11' } }, []),
  ).toThrow('interval');
  expect(() =>
    validateAction(
      { ...query, params: { month: '2026-11', interval: 'week' } },
      [],
    ),
  ).toThrow('interval');
  expect(() =>
    validateAction(
      { ...query, params: { month: '2026-11', interval: 'day' } },
      [],
    ),
  ).not.toThrow();
  expect(() =>
    validateAction(
      {
        id: 'review',
        kind: 'proposal',
        name: 'review',
        label: 'Review',
        params: { title: 'Review rent', notes: 'Check this month’s rent.' },
      },
      [],
    ),
  ).not.toThrow();
});
