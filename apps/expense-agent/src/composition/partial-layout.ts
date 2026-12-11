import { z } from 'zod';
import {
  a2uiNode,
  jsonElement,
} from '../../../../libs/contracts/src/composition.js';
import {
  fieldKinds,
  identifier,
  primitiveSchemas,
} from '../../../../libs/contracts/src/ui-primitives.js';

type PreviewNode = z.infer<typeof jsonElement> & { id: string };
const partialDocument = z.object({
  text: z.string().min(1).max(1200),
  spec: z.unknown().optional(),
  layout: z.unknown().optional(),
});
const partialJsonSpec = z.object({
  root: identifier,
  elements: z.record(identifier, z.unknown()),
});
const partialA2uiLayout = z.object({
  components: z.array(z.unknown()).max(100),
});

function readJsonNodes(raw: unknown) {
  const spec = partialJsonSpec.parse(raw);
  const entries = Object.entries(spec.elements);
  if (entries.length > 100) throw new Error('Too many preview components.');
  const nodes = entries.flatMap(([id, value]): PreviewNode[] => {
    const element = jsonElement.safeParse(value);
    return element.success ? [{ id, ...element.data }] : [];
  });
  return { root: spec.root, nodes };
}

function readA2uiNodes(raw: unknown) {
  const layout = partialA2uiLayout.parse(raw);
  const nodes = layout.components.flatMap((value): PreviewNode[] => {
    const node = a2uiNode.safeParse(value);
    if (!node.success) return [];
    const { id, component, children, ...props } = node.data;
    return [{ id, type: component, props, children: children ?? [] }];
  });
  return { root: 'root', nodes };
}

/** Keep one connected tree, omitting missing or incomplete branches. */
function collectVisibleNodes(
  nodes: PreviewNode[],
  root: string,
): PreviewNode[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  if (nodesById.size !== nodes.length)
    throw new Error('Duplicate preview IDs.');
  const visited = new Set<string>();

  function visit(id: string, depth: number): PreviewNode[] {
    // A global visited set rejects both cycles and shared children before expanding them.
    if (depth > 12 || visited.has(id)) throw new Error('Invalid preview tree.');
    const node = nodesById.get(id);
    if (!node || !primitiveSchemas[node.type].safeParse(node.props).success)
      return [];
    // Forms and their inputs stay together until the complete action contract validates.
    if (
      node.type === 'Form' ||
      node.type === 'Button' ||
      fieldKinds.some((kind) => kind === node.type)
    )
      return [];
    visited.add(id);
    const childBranches = node.children.map((child) => visit(child, depth + 1));
    // Tab labels are positional, so dropping only some panels would mislabel the rest.
    if (node.type === 'Tabs' && childBranches.some((branch) => !branch.length))
      return [];
    const visibleChildren = childBranches.flatMap((branch) =>
      branch[0] ? [branch[0].id] : [],
    );
    return [{ ...node, children: visibleChildren }, ...childBranches.flat()];
  }

  const visible = visit(root, 0);
  if (!visible.length) throw new Error('Waiting for the root component.');
  return visible;
}

/** Project a display-only protocol document. The caller must still apply final validation. */
export function partialLayout(raw: unknown, renderer: 'json-render' | 'a2ui') {
  const document = partialDocument.parse(raw);
  const { root, nodes } =
    renderer === 'json-render'
      ? readJsonNodes(document.spec)
      : readA2uiNodes(document.layout);
  const visibleNodes = collectVisibleNodes(nodes, root);
  if (renderer === 'json-render') {
    return {
      text: document.text,
      actions: [],
      spec: {
        root,
        elements: Object.fromEntries(
          visibleNodes.map(({ id, ...node }) => [id, node]),
        ),
      },
    };
  }
  return {
    text: document.text,
    actions: [],
    layout: {
      components: visibleNodes.map(({ id, type, props, children }) => ({
        id,
        component: type,
        ...props,
        children,
      })),
    },
  };
}
