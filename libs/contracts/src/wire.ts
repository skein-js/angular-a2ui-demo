import {
  shopCatalogId,
  shopSurfaceId,
  type Renderer,
  type Reply,
} from './shop';

const components = {
  breakdown: 'ExpenseChart',
  table: 'DataTable',
  approval: 'ApprovalSummary',
};

// Keep replies renderer-independent in the checkpoint and encode them for the app that opens the thread.
export function encode(
  reply: Reply | null,
  renderer: Renderer,
  interactive = true,
) {
  if (!reply?.view) return reply;
  const view = reply.view;
  // Only the current chart can ask the graph for a category follow-up.
  const details =
    interactive && view.kind === 'breakdown'
      ? view.data.categories.map((entry) => ({
          replyId: reply.id,
          category: entry.category,
          month: view.data.month,
        }))
      : [];
  const type = components[view.kind];
  if (renderer === 'native') {
    return {
      ...reply,
      wire: {
        component: type,
        inputs:
          view.kind === 'breakdown'
            ? { data: view.data, interactive }
            : { data: view.data },
      },
    };
  }
  if (renderer === 'json-render') {
    return {
      ...reply,
      wire: {
        root: 'root',
        elements: {
          root: {
            type: 'Stack',
            props: {},
            children: [
              'result',
              ...details.map((_, index) => 'category_' + index),
            ],
          },
          result: { type, props: { data: view.data }, children: [] },
          ...Object.fromEntries(
            details.map((detail, index) => [
              'category_' + index,
              {
                type: 'CategoryButton',
                props: { label: 'Show ' + detail.category },
                children: [],
                on: { press: { action: 'open_category', params: detail } },
              },
            ]),
          ),
        },
      },
    };
  }
  const surfaceId = shopSurfaceId(reply.id);
  return {
    ...reply,
    wire: [
      {
        version: '1.0',
        createSurface: { surfaceId, catalogId: shopCatalogId },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId,
          components: [
            { id: 'root', component: 'ShopResult', dataPath: '/result' },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId,
          path: '/result',
          value: { replyId: reply.id, view, interactive },
        },
      },
    ],
  };
}
