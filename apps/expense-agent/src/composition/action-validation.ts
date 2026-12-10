import { z } from 'zod';
import {
  readToolName,
  type UiAction,
} from '../../../../libs/contracts/src/composition.js';
import { proposal } from '../../../../libs/contracts/src/shop.js';
import type { FormFieldDefinition } from '../../../../libs/contracts/src/ui-primitives.js';
import { readTools } from '../tools.js';

/** Check wiring before display, using the same schemas that protect the operation itself. */
export function validateAction(
  action: UiAction,
  fields: FormFieldDefinition[],
) {
  const parameters = actionParameters(action);
  const editable = new Set(fields.map((field) => field.name));
  for (const name of [...Object.keys(action.params), ...editable]) {
    if (!Object.hasOwn(parameters, name))
      throw new Error(action.name + ' has no parameter named ' + name + '.');
  }
  for (const field of fields) {
    const parameter = parameters[field.name];
    const schema = z.toJSONSchema(
      parameter instanceof z.ZodNullable ? parameter.unwrap() : parameter,
    );
    const expected = controlValueType(field);
    if (
      schema.type !== expected &&
      !(schema.type === 'integer' && expected === 'number')
    )
      throw new Error(
        field.name +
          ' needs a control that supplies ' +
          schema.type +
          ' values.',
      );
  }
  const fixed: Record<string, unknown> = {
    ...(action.kind === 'proposal' ? { expenseId: null } : {}),
    ...action.params,
  };
  for (const [name, property] of Object.entries(parameters)) {
    // Editable values may start blank; form submission validates them later.
    if (editable.has(name)) continue;
    const parsed = z.safeParse(property, fixed[name]);
    if (!parsed.success)
      throw new Error(
        action.name +
          ' needs a valid ' +
          name +
          ' parameter or editable field.',
      );
  }
}

function controlValueType(field: FormFieldDefinition) {
  if (field.control === 'NumberInput' || field.control === 'Slider')
    return 'number';
  if (field.control === 'Checkbox' || field.control === 'Switch')
    return 'boolean';
  return field.control === 'MultiSelect' ? 'array' : 'string';
}

function actionParameters(action: UiAction): z.ZodRawShape {
  if (action.kind === 'proposal') {
    const selected = proposal.options.find(
      (option) => option.shape.kind.value === action.name,
    );
    if (!selected) throw new Error('Unknown proposal operation.');
    return Object.fromEntries(
      Object.entries(selected.shape).filter(([name]) => name !== 'kind'),
    );
  }
  readToolName.parse(action.name);
  const schema = readTools.find((entry) => entry.name === action.name)?.schema;
  if (!(schema instanceof z.ZodObject))
    throw new Error('Unknown shop read tool.');
  return schema.shape;
}
