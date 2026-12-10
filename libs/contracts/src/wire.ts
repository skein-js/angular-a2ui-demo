import {
  shopCatalogId,
  shopSurfaceId,
  type Renderer,
  type Reply,
  type ShopView,
} from './shop';

const components = {
  breakdown: 'ExpenseChart',
  table: 'DataTable',
  approval: 'ApprovalSummary',
};

/** Save domain replies once; choose a wire format when an app opens the conversation. */
export function encode(
  reply: Reply | null,
  renderer: Renderer,
  interactive = true,
): Reply | null {
  if (!reply?.view) return reply;
  const { id, view } = reply;
  switch (renderer) {
    case 'native':
      return { ...reply, wire: nativePayload(view, interactive) };
    case 'json-render':
      return { ...reply, wire: jsonRenderPayload(id, view, interactive) };
    case 'a2ui':
      return { ...reply, wire: a2uiPayload(id, view, interactive) };
  }
}

// Native Angular needs a component name and the inputs that its local catalog accepts.
function nativePayload(view: ShopView, interactive: boolean) {
  return {
    component: components[view.kind],
    inputs:
      view.kind === 'breakdown'
        ? { data: view.data, interactive }
        : { data: view.data },
  };
}

function categoryButtons(
  replyId: string,
  view: ShopView,
  interactive: boolean,
) {
  // Old charts stay visible, but cannot request a new drilldown.
  if (!interactive || view.kind !== 'breakdown') return [];
  return view.data.categories.map(({ category }, index) => ({
    id: 'category_' + index,
    element: {
      type: 'CategoryButton',
      props: { label: 'Show ' + category },
      children: [],
      on: {
        press: {
          action: 'open_category',
          params: { replyId, category, month: view.data.month },
        },
      },
    },
  }));
}

// JSON Render describes an element tree and binds each button's press event to an action.
function jsonRenderPayload(
  replyId: string,
  view: ShopView,
  interactive: boolean,
) {
  const buttons = categoryButtons(replyId, view, interactive);
  return {
    root: 'root',
    elements: {
      root: {
        type: 'Stack',
        props: {},
        children: ['result', ...buttons.map(({ id }) => id)],
      },
      result: {
        type: components[view.kind],
        props: { data: view.data },
        children: [],
      },
      ...Object.fromEntries(buttons.map(({ id, element }) => [id, element])),
    },
  };
}

// A2UI separates surface creation, component structure and data. Message order matters.
function a2uiPayload(replyId: string, view: ShopView, interactive: boolean) {
  const surfaceId = shopSurfaceId(replyId);
  return [
    { version: '1.0', createSurface: { surfaceId, catalogId: shopCatalogId } },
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
        value: { replyId, view, interactive },
      },
    },
  ];
}
