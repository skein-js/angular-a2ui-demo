import { z } from 'zod';
import { z as catalogSchema } from 'zod3';
import { Catalog } from '@a2ui/web_core/catalog';
import {
  ActionSchema,
  ChildListSchema,
  DynamicValueSchema,
} from '@a2ui/web_core/v1_0';
import { primitiveCatalogId } from '../../../../../libs/contracts/src/composition';
import {
  primitiveSchemas,
  containerNames,
  fieldKinds,
  type PrimitiveName,
} from '../../../../../libs/contracts/src/ui-primitives';

// A2UI's own catalog loader bridges our Zod 4 JSON Schema to its Zod 3 runtime.
// Keep that compatibility boundary here instead of maintaining a second set of prop definitions.
const definitions = Catalog.fromJson(
  {
    $id: primitiveCatalogId,
    catalogId: primitiveCatalogId,
    protocolVersion: '1.0',
    components: Object.fromEntries(
      Object.entries(primitiveSchemas).map(([name, props]) => [
        name,
        z.toJSONSchema(props),
      ]),
    ),
  },
  '1.0',
);

export function primitiveDefinition(name: PrimitiveName) {
  const base = definitions.components.get(name)?.schema;
  if (!(base instanceof catalogSchema.ZodObject))
    throw new Error('Expected an object schema for ' + name);
  return {
    name,
    schema: catalogSchema
      .object({
        ...base.shape,
        // Official schemas carry the child-reference and binding metadata used by A2UI's resolver.
        ...(containerNames.includes(name)
          ? { children: ChildListSchema.optional() }
          : {}),
        data: DynamicValueSchema.optional(),
        ...(fieldKinds.some((kind) => kind === name)
          ? { value: DynamicValueSchema.optional() }
          : {}),
        ...(name === 'Form' || name === 'Button'
          ? { action: ActionSchema }
          : {}),
      })
      .describe(primitiveSchemas[name].description ?? name),
  };
}
