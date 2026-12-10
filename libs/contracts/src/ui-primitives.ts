import { z } from 'zod';

export const identifier = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
  .max(80)
  .describe(
    'Stable identifier: a letter followed by letters, digits or underscores.',
  );
const label = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .describe('Short, accessible label shown to the shop owner.');
const text = z
  .string()
  .max(2000)
  .describe('Plain text; HTML and executable content are not supported.');
export const fieldValue = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
]);
export type FieldValue = z.infer<typeof fieldValue>;
export const displayFormat = z.enum(['text', 'number', 'currency', 'percent']);
export const dataset = z.object({
  title: z.string(),
  rows: z.array(
    z.record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.null()]),
    ),
  ),
});
export type Dataset = z.infer<typeof dataset>;

const layout = z.strictObject({
  gap: z.enum(['small', 'medium', 'large']).default('medium'),
});
const titled = z.strictObject({ title: label });
const message = z.strictObject({
  text,
  tone: z.enum(['neutral', 'success', 'warning', 'error']).default('neutral'),
});
export const fieldProps = z.strictObject({
  name: identifier.describe(
    'Editable argument name for the saved action, such as quantity, month or sku.',
  ),
  label,
  required: z.boolean().default(false),
  initial: fieldValue.optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  // Record selectors use actual tool rows. Literal options are for enums such as month.
  options: z
    .array(z.object({ label, value: z.string() }))
    .max(50)
    .optional(),
  source: identifier
    .describe(
      'Exact dataset source ID returned by a successful shop tool, such as data_0.',
    )
    .optional(),
  labelField: identifier
    .optional()
    .describe('Tool-result column displayed as the option label.'),
  valueField: identifier
    .optional()
    .describe('Tool-result column containing the submitted record ID.'),
});
export type FieldProps = z.infer<typeof fieldProps>;
export const fieldKinds = [
  'TextInput',
  'NumberInput',
  'TextArea',
  'Select',
  'MultiSelect',
  'RadioGroup',
  'Checkbox',
  'Switch',
  'DatePicker',
  'Slider',
] as const;
export type FieldKind = (typeof fieldKinds)[number];
export const formField = fieldProps.extend({ control: z.enum(fieldKinds) });
export type FormFieldDefinition = z.infer<typeof formField>;

export const chartProps = z.strictObject({
  title: label,
  source: identifier.describe(
    'Exact dataset source ID returned by a successful shop tool, such as data_0.',
  ),
  kind: z
    .enum(['bar', 'line', 'area', 'pie', 'doughnut', 'scatter'])
    .describe(
      'Chart type. Honor the requested type when the data supports it.',
    ),
  x: identifier.describe(
    'Dataset column for category labels, ISO dates, or numeric scatter x coordinates.',
  ),
  series: z
    .array(
      z.object({
        field: identifier,
        label,
        format: displayFormat.default('number'),
      }),
    )
    .min(1)
    .max(6),
  horizontal: z.boolean().default(false),
  stacked: z.boolean().default(false),
});
export type ChartProps = z.infer<typeof chartProps>;

/** The catalog is the model's vocabulary; none of these entries is a complete shop screen. */
export const primitiveSchemas = {
  Row: layout.describe('Wrap children horizontally.'),
  Column: layout.describe('Stack children vertically.'),
  Grid: layout
    .extend({ columns: z.int().min(1).max(3).default(2) })
    .describe('Responsive columns; stacks on narrow screens.'),
  Card: titled.describe('Titled group of related content.'),
  Tabs: z
    .strictObject({ labels: z.array(label).min(1).max(8) })
    .describe('One labelled tab for each child.'),
  Accordion: titled.describe('Collapsible titled group.'),
  Heading: z.strictObject({ text: label }).describe('Section heading.'),
  Text: z.strictObject({ text }).describe('Plain explanatory text.'),
  Divider: z.strictObject({}).describe('Separate related sections.'),
  Badge: message.describe('Short status label.'),
  Alert: message.describe('Important status or recovery guidance.'),
  List: z
    .strictObject({
      source: identifier.describe(
        'Exact dataset source ID returned by a successful shop tool, such as data_0.',
      ),
      field: identifier,
      title: label,
    })
    .describe('One tool-result field per list item.'),
  Statistic: z
    .strictObject({
      source: identifier.describe(
        'Exact dataset source ID returned by a successful shop tool, such as data_0.',
      ),
      field: identifier,
      label,
      row: z.int().nonnegative().default(0),
      format: displayFormat.default('number'),
    })
    .describe('One exact value from a tool result.'),
  Table: z
    .strictObject({
      source: identifier.describe(
        'Exact dataset source ID returned by a successful shop tool, such as data_0.',
      ),
      title: label,
    })
    .describe('Rows from a tool result.'),
  Chart: chartProps.describe(
    'Plot numeric fields from a tool result. Bar for comparison, line/area for time, pie/doughnut for parts, scatter for numeric pairs.',
  ),
  Button: z
    .strictObject({ actionId: identifier })
    .describe('Run a saved action with its fixed parameters.'),
  Form: z
    .strictObject({ actionId: identifier })
    .describe(
      'Group editable field children and submit one saved action; the form supplies its submit button.',
    ),
  TextInput: fieldProps.describe('Single-line text.'),
  NumberInput: fieldProps.describe('Numeric input.'),
  TextArea: fieldProps.describe('Longer notes.'),
  Select: fieldProps.describe('Choose one option.'),
  MultiSelect: fieldProps.describe('Choose several options.'),
  RadioGroup: fieldProps.describe('Choose one visible option.'),
  Checkbox: fieldProps.describe('Boolean choice.'),
  Switch: fieldProps.describe('Boolean switch.'),
  DatePicker: fieldProps.describe('ISO calendar date.'),
  Slider: fieldProps.describe(
    'Numeric range with explicit minimum and maximum.',
  ),
};
export type PrimitiveName = keyof typeof primitiveSchemas;
export const primitiveName = z.enum(
  Object.keys(primitiveSchemas) as [PrimitiveName, ...PrimitiveName[]],
);
export const containerNames: readonly PrimitiveName[] = [
  'Row',
  'Column',
  'Grid',
  'Card',
  'Tabs',
  'Accordion',
  'Form',
];
