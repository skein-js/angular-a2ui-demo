import { compositionWire } from './composition';
import { type Renderer, type Reply, type ShopView } from './shop';

const components = {
  breakdown: 'ExpenseChart',
  table: 'DataTable',
  approval: 'ApprovalSummary',
};

/** Generated layouts retain their native protocol; application-owned replies need no generated spec. */
export function encode(
  reply: Reply | null,
  renderer: Renderer,
  interactive = true,
): Reply | null {
  if (reply?.ui) {
    if (reply.ui.renderer !== renderer)
      return { ...reply, wire: undefined, interactive: false };
    return { ...reply, wire: compositionWire(reply.ui, reply.id), interactive };
  }
  if (!reply?.view || renderer !== 'native') return reply;
  return { ...reply, wire: nativePayload(reply.view, interactive) };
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
