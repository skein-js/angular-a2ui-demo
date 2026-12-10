import type { FieldValue, FormFieldDefinition } from './ui-primitives';

export function initialFieldValue(field: FormFieldDefinition): FieldValue {
  if (field.initial !== undefined) return field.initial;
  if (field.control === 'Checkbox' || field.control === 'Switch') return false;
  if (field.control === 'NumberInput' || field.control === 'Slider')
    return field.min ?? 0;
  return field.control === 'MultiSelect' ? [] : '';
}

/** The browser shows these errors; the server repeats the same check before using submitted values. */
export function fieldError(
  field: FormFieldDefinition,
  value: FieldValue,
): string | null {
  const { control, label, required, min, max } = field;
  if (
    required &&
    (value === '' || value === false || (Array.isArray(value) && !value.length))
  )
    return label + ' is required.';
  if (control === 'NumberInput' || control === 'Slider') {
    if (typeof value !== 'number' || !Number.isFinite(value))
      return label + ' must be a number.';
    if (min !== undefined && value < min)
      return label + ' must be at least ' + min + '.';
    if (max !== undefined && value > max)
      return label + ' must be at most ' + max + '.';
  } else if (control === 'Checkbox' || control === 'Switch') {
    if (typeof value !== 'boolean')
      return label + ' must be checked or unchecked.';
  } else if (control === 'MultiSelect') {
    if (!Array.isArray(value)) return label + ' must be a list.';
  } else if (typeof value !== 'string') return label + ' must be text.';
  if (
    control === 'DatePicker' &&
    value !== '' &&
    (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value)
  )
    return label + ' must be a valid date.';
  if (field.options && value !== '') {
    const values = Array.isArray(value) ? value : [value];
    if (
      values.some(
        (item) => !field.options?.some((option) => option.value === item),
      )
    )
      return 'Choose a listed option for ' + label + '.';
  }
  return null;
}

export function validateFormValues(
  fields: FormFieldDefinition[],
  values: Record<string, FieldValue>,
) {
  if (
    Object.keys(values).some(
      (name) => !fields.some((field) => field.name === name),
    )
  )
    throw new Error('Unexpected form field.');
  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.name] ?? initialFieldValue(field);
      const error = fieldError(field, value);
      if (error) throw new Error(error);
      return [field.name, value];
    }),
  );
}

/** Keep valid edits on retry without feeding invalid values back into Material controls. */
export function withSubmittedValues(
  fields: FormFieldDefinition[],
  values: Record<string, FieldValue>,
): FormFieldDefinition[] {
  return fields.map((field) => {
    const value = values[field.name];
    return value !== undefined && !fieldError(field, value)
      ? { ...field, initial: value }
      : field;
  });
}
