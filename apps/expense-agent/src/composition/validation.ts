import { z } from 'zod';
import {
  a2uiRenderInput,
  jsonRenderInput,
  type Composition,
  type UiAction,
} from '../../../../libs/contracts/src/composition.js';
import {
  containerNames,
  fieldKinds,
  formField,
  identifier,
  primitiveSchemas,
  type Dataset,
  type FormFieldDefinition,
  type PrimitiveName,
} from '../../../../libs/contracts/src/ui-primitives.js';
import { type TraceRecord } from '../../../../libs/contracts/src/shop.js';
import { datasetsFromTrace } from './datasets.js';
import { validateAction } from './action-validation.js';
import { fieldError } from '../../../../libs/contracts/src/form-values.js';

interface Node {
  id: string;
  type: PrimitiveName;
  props: Record<string, unknown>;
  children: string[];
}

export function validateComposition(
  raw: unknown,
  renderer: 'json-render' | 'a2ui',
  trace: TraceRecord[],
): { text: string; ui: Composition } {
  const datasets = datasetsFromTrace(trace);
  if (renderer === 'json-render') {
    const input = jsonRenderInput.parse(raw);
    const nodes = Object.entries(input.spec.elements).map(([id, element]) => ({
      id,
      ...element,
    }));
    const fields = validateTree(
      nodes,
      input.spec.root,
      input.actions,
      datasets,
    );
    return {
      text: input.text,
      ui: {
        version: 1,
        renderer,
        spec: input.spec,
        actions: input.actions,
        datasets,
        fields,
      },
    };
  }
  const input = a2uiRenderInput.parse(raw);
  const nodes = input.layout.components.map(
    ({ id, component, children, ...props }) => ({
      id,
      type: component,
      props,
      children: z.array(identifier).parse(children ?? []),
    }),
  );
  const fields = validateTree(nodes, 'root', input.actions, datasets);
  return {
    text: input.text,
    ui: {
      version: 1,
      renderer,
      layout: input.layout,
      actions: input.actions,
      datasets,
      fields,
    },
  };
}

function validateTree(
  nodes: Node[],
  root: string,
  actions: UiAction[],
  datasets: Record<string, Dataset>,
) {
  if (nodes.length > 100) throw new Error('Use at most 100 components.');
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length)
    throw new Error('Component IDs must be unique.');
  const actionMap = new Map(actions.map((action) => [action.id, action]));
  if (actionMap.size !== actions.length)
    throw new Error('Action IDs must be unique.');
  const fields: Record<string, FormFieldDefinition[]> = {};
  const visited = new Set<string>();
  const usedActions = new Set<string>();
  function visit(id: string, depth: number, formId?: string) {
    if (depth > 12 || visited.has(id))
      throw new Error('Use a tree with unique children and depth at most 12.');
    const node = byId.get(id);
    if (!node) throw new Error('Missing component: ' + id);
    visited.add(id);
    const props = primitiveSchemas[node.type].parse(node.props);
    if (node.children.length && !containerNames.includes(node.type))
      throw new Error(node.type + ' cannot have children.');
    if (
      node.type === 'Tabs' &&
      'labels' in props &&
      props.labels.length !== node.children.length
    )
      throw new Error('Tabs needs one label per child.');
    if ('source' in props && props.source)
      validateSource(node.type, props, datasets);
    if (node.type === 'Form' || node.type === 'Button') {
      const { actionId } = primitiveSchemas.Form.parse(props);
      if (!actionMap.has(actionId) || usedActions.has(actionId))
        throw new Error('Each form or button needs its own declared action.');
      usedActions.add(actionId);
      if (node.type === 'Form') {
        if (formId) throw new Error('Forms cannot be nested.');
        formId = actionId;
        fields[formId] = [];
      }
    }
    if (fieldKinds.some((kind) => kind === node.type)) {
      if (!formId) throw new Error('Inputs must be inside a Form.');
      const field = formField.parse({ ...props, control: node.type });
      if (
        fields[formId].some((entry) => entry.name === field.name) ||
        field.name in (actionMap.get(formId)?.params ?? {})
      )
        throw new Error(
          'Editable field names must be unique and cannot override fixed parameters.',
        );
      if (field.source) {
        if (!field.labelField || !field.valueField)
          throw new Error('Record selectors need labelField and valueField.');
        const { labelField, valueField } = field;
        field.options = datasets[field.source].rows.slice(0, 50).map((row) => ({
          label: String(row[labelField]),
          value: String(row[valueField]),
        }));
      }
      if (
        ['Select', 'MultiSelect', 'RadioGroup'].includes(field.control) &&
        !field.options?.length
      )
        throw new Error('Choice controls need options.');
      if (
        field.control === 'Slider' &&
        (field.min === undefined || field.max === undefined)
      )
        throw new Error('Sliders need min and max.');
      if (field.initial !== undefined) {
        const error = fieldError({ ...field, required: false }, field.initial);
        if (error) throw new Error(error);
      }
      fields[formId].push(field);
    }
    for (const child of node.children) visit(child, depth + 1, formId);
  }
  visit(root, 0);
  if (visited.size !== nodes.length)
    throw new Error(
      'Unconnected components: ' +
        nodes
          .filter((node) => !visited.has(node.id))
          .map((node) => node.id)
          .join(', ') +
        '. Add each ID to its parent children array. Forms and Cards also need children.',
    );
  if (usedActions.size !== actions.length)
    throw new Error(
      'Every component and action must belong to the displayed tree.',
    );
  for (const action of actions) validateAction(action, fields[action.id] ?? []);
  return fields;
}

function validateSource(
  type: PrimitiveName,
  props: Record<string, unknown>,
  datasets: Record<string, Dataset>,
) {
  const rows = datasets[String(props['source'])]?.rows;
  if (!rows)
    throw new Error(
      'Unknown data source. Use the source ID returned by a successful tool.',
    );
  const columns = ['field', 'x', 'labelField', 'valueField'].flatMap((key) =>
    typeof props[key] === 'string' ? [String(props[key])] : [],
  );
  if (
    rows.length &&
    columns.some((column) => rows.some((row) => !(column in row)))
  )
    throw new Error('A bound field is missing from the tool result.');
  if (type === 'Chart') {
    const chart = primitiveSchemas.Chart.parse(props);
    if (
      rows.some((row) =>
        chart.series.some(
          ({ field }) =>
            typeof row[field] !== 'number' || !Number.isFinite(row[field]),
        ),
      )
    )
      throw new Error('Chart series must refer to numeric fields.');
    if (
      chart.kind === 'scatter' &&
      rows.some((row) => typeof row[chart.x] !== 'number')
    )
      throw new Error('Scatter charts need a numeric x field.');
    if (
      ['pie', 'doughnut'].includes(chart.kind) &&
      (chart.series.length !== 1 ||
        rows.some((row) => Number(row[chart.series[0].field]) < 0))
    )
      throw new Error('Part-to-whole charts need one nonnegative series.');
  }
}
