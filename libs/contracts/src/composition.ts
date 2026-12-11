import { z } from 'zod';
import { initialFieldValue } from './form-values';
import {
  dataset,
  fieldValue,
  formField,
  identifier,
  primitiveName,
  fieldKinds,
} from './ui-primitives';

export const graphId = z.enum(['shop', 'shop-json-render', 'shop-a2ui']);
export type GraphId = z.infer<typeof graphId>;
export const graphForRenderer = {
  native: 'shop',
  'json-render': 'shop-json-render',
  a2ui: 'shop-a2ui',
} as const;
export const readToolName = z.enum([
  'monthly_expenses',
  'compare_sales',
  'top_products',
  'find_products',
  'expense_details',
  'budget_comparison',
  'invoices_due',
  'low_stock',
  'supplier_offers',
  'customer_orders',
  'purchase_orders',
  'customers',
  'sales_trend',
]);
export const uiAction = z.strictObject({
  id: identifier,
  label: z.string().min(1).max(120),
  kind: z
    .enum(['query', 'proposal'])
    .describe(
      'query reads shop data; proposal prepares a change for explicit approval.',
    ),
  name: z
    .string()
    .min(1)
    .max(80)
    .describe(
      'Read tool name for query, or purchase/receive/price/reserve/cancel/report/review for proposal.',
    ),
  params: z
    .record(identifier, fieldValue)
    .default({})
    .describe(
      'Fixed operation arguments from tool evidence. Editable fields cannot override these.',
    ),
});
export type UiAction = z.infer<typeof uiAction>;
export const uiActionRequest = z.strictObject({
  replyId: z.uuid(),
  actionId: identifier,
  values: z.record(identifier, fieldValue).default({}),
});
export type UiActionRequest = z.infer<typeof uiActionRequest>;

// The two protocols retain their own wire shape. Only their primitive vocabulary is shared.
export const jsonElement = z.strictObject({
  type: primitiveName,
  props: z.record(z.string(), z.unknown()),
  children: z.array(identifier).max(50),
});
export const jsonSpec = z.strictObject({
  root: identifier,
  elements: z.record(identifier, jsonElement),
});
export const a2uiNode = z
  .object({
    id: identifier,
    component: primitiveName,
    children: z
      .array(identifier)
      .max(50)
      .optional()
      .describe(
        'Container child IDs. Every non-root node must be connected through its parent children array.',
      ),
  })
  .catchall(z.unknown());
export const a2uiLayout = z.strictObject({
  components: z.array(a2uiNode).min(1).max(100),
});
const renderFields = {
  text: z
    .string()
    .min(1)
    .max(1200)
    .describe(
      'Write this property first. A natural 1–3 sentence explanation above the visual: lead with the main finding and its significance, using tool evidence.',
    ),
  actions: z.array(uiAction).max(12).default([]),
};
export const jsonRenderInput = z.strictObject({
  ...renderFields,
  spec: jsonSpec.describe(
    'JSON Render flat element tree, rooted at spec.root.',
  ),
});
export const a2uiRenderInput = z.strictObject({
  ...renderFields,
  layout: a2uiLayout.describe(
    'A2UI component list with a root node named root; properties are directly on each node.',
  ),
});
const savedFields = {
  version: z.literal(1),
  datasets: z.record(identifier, dataset),
  actions: z.array(uiAction),
  fields: z.record(identifier, z.array(formField)),
};
export const composition = z.discriminatedUnion('renderer', [
  z.object({
    ...savedFields,
    renderer: z.literal('json-render'),
    spec: jsonSpec,
  }),
  z.object({ ...savedFields, renderer: z.literal('a2ui'), layout: a2uiLayout }),
]);
export type Composition = z.infer<typeof composition>;
export type JsonSpec = z.infer<typeof jsonSpec>;
export const primitiveCatalogId =
  'https://github.com/skein-js/angular-a2ui-demo/catalogs/primitives/v1';

/** Add protocol bindings after validation. Facts and initial values come from saved server data. */
export function compositionWire(ui: Composition, replyId: string) {
  const forms = Object.fromEntries(
    Object.entries(ui.fields).map(([id, fields]) => [
      id,
      Object.fromEntries(
        fields.map((field) => [field.name, initialFieldValue(field)]),
      ),
    ]),
  );
  const nodes =
    ui.renderer === 'json-render'
      ? Object.entries(ui.spec.elements).map(([id, node]) => ({
          id,
          type: node.type,
          props: node.props,
          children: node.children,
        }))
      : ui.layout.components.map(({ id, component, children, ...props }) => ({
          id,
          type: component,
          props,
          children: z.array(z.string()).parse(children ?? []),
        }));
  const formOwners = new Map<string, string>();
  function visit(id: string, owner?: string) {
    const node = nodes.find((item) => item.id === id);
    if (!node) return;
    const form = node.type === 'Form' ? String(node.props['actionId']) : owner;
    if (form && fieldKinds.some((kind) => kind === node.type))
      formOwners.set(id, form);
    for (const child of node.children) visit(child, form);
  }
  visit(ui.renderer === 'json-render' ? ui.spec.root : 'root');
  if (ui.renderer === 'json-render') {
    return {
      root: ui.spec.root,
      state: { datasets: ui.datasets, forms },
      elements: Object.fromEntries(
        nodes.map((node) => {
          const owner = formOwners.get(node.id);
          const actionId = node.props['actionId'];
          return [
            node.id,
            {
              type: node.type,
              children: node.children,
              props: {
                ...node.props,
                ...(node.props['source']
                  ? { data: { $state: '/datasets/' + node.props['source'] } }
                  : {}),
                ...(owner
                  ? {
                      value: {
                        $bindState:
                          '/forms/' + owner + '/' + node.props['name'],
                      },
                    }
                  : {}),
              },
              ...(actionId
                ? {
                    on: {
                      [node.type === 'Form' ? 'submit' : 'press']: {
                        action: 'shop_action',
                        params: {
                          replyId,
                          actionId,
                          values:
                            node.type === 'Form'
                              ? { $state: '/forms/' + actionId }
                              : {},
                        },
                      },
                    },
                  }
                : {}),
            },
          ];
        }),
      ),
    };
  }
  const surfaceId = 'shop_' + replyId.replaceAll('-', '');
  const components = nodes.map((node) => {
    const owner = formOwners.get(node.id);
    const actionId = node.props['actionId'];
    return {
      id: node.id,
      component: node.type,
      ...node.props,
      ...(node.children.length ? { children: node.children } : {}),
      ...(node.props['source']
        ? { data: { '@path': '/datasets/' + node.props['source'] } }
        : {}),
      ...(owner
        ? { value: { '@path': '/forms/' + owner + '/' + node.props['name'] } }
        : {}),
      ...(actionId
        ? {
            action: {
              event: {
                name: 'shop_action',
                context: {
                  replyId,
                  actionId,
                  values:
                    node.type === 'Form'
                      ? { '@path': '/forms/' + actionId }
                      : {},
                },
              },
            },
          }
        : {}),
    };
  });
  return [
    {
      version: '1.0',
      createSurface: { surfaceId, catalogId: primitiveCatalogId },
    },
    { version: '1.0', updateComponents: { surfaceId, components } },
    {
      version: '1.0',
      updateDataModel: {
        surfaceId,
        path: '/',
        value: { datasets: ui.datasets, forms },
      },
    },
  ];
}
