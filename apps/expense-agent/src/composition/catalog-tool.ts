import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import {
  a2uiRenderInput,
  jsonRenderInput,
} from '../../../../libs/contracts/src/composition.js';
import {
  primitiveName,
  primitiveSchemas,
  containerNames,
  identifier,
  type PrimitiveName,
} from '../../../../libs/contracts/src/ui-primitives.js';
export const catalogRequest = z.object({
  components: z
    .array(primitiveName)
    .max(30)
    .describe(
      'Empty to list primitives; selected names to get full property schemas and descriptions.',
    ),
});

/** Discover the vocabulary first, then request only the property schemas needed for this answer. */
export function createCatalogTool(renderer: 'json-render' | 'a2ui') {
  return tool(
    ({ components }) => ({
      renderer,
      documentSchema: z.toJSONSchema(
        renderer === 'json-render' ? jsonRenderInput : a2uiRenderInput,
      ),
      components: components.length
        ? Object.fromEntries(
            components.map((name) => [name, componentSchema(renderer, name)]),
          )
        : Object.fromEntries(
            Object.entries(primitiveSchemas).map(([name, schema]) => [
              name,
              schema.description,
            ]),
          ),
      instructions:
        renderer === 'json-render'
          ? 'Use spec.root and spec.elements. Every element has type, props and children. The server adds action bindings and initial data state.'
          : 'Use layout.components with id root. Put component properties directly on each node. Container children are component ID arrays. The server creates the surface and binds trusted data and editable values using updateDataModel.',
    }),
    {
      name: 'get_ui_catalog',
      description:
        'Discover available UI primitives and the renderer document format. Pass an empty components array for the index, or names for their detailed Zod-derived JSON Schemas. Read the needed schemas before render_ui.',
      schema: catalogRequest,
    },
  );
}

// A2UI properties live directly on nodes, so discovery includes identity and child slots.
// JSON Render keeps those envelope fields in its separate document schema.
function componentSchema(
  renderer: 'json-render' | 'a2ui',
  name: PrimitiveName,
) {
  const props = primitiveSchemas[name];
  return z.toJSONSchema(
    renderer === 'json-render'
      ? props
      : props.extend({
          id: identifier,
          component: z.literal(name),
          ...(containerNames.includes(name)
            ? {
                children: z
                  .array(identifier)
                  .max(50)
                  .describe(
                    'IDs of the nodes displayed inside this container. Connect every child here.',
                  ),
              }
            : {}),
        }),
  );
}
