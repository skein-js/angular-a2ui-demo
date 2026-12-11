import { z } from 'zod';

const partialArgument = z.object({
  jsonPath: z.string(),
  stringValue: z.string().optional(),
  numberValue: z.number().optional(),
  boolValue: z.boolean().optional(),
  nullValue: z.null().optional(),
  willContinue: z.boolean().optional(),
});
export const streamedFunctionCall = z.object({
  name: z.string().optional(),
  id: z.string().optional(),
  args: z.record(z.string(), z.json()).optional(),
  partialArgs: z.array(partialArgument).optional(),
  willContinue: z.boolean().optional(),
});
type JsonValue = z.infer<ReturnType<typeof z.json>>;
type PartialArgument = z.infer<typeof partialArgument>;

/** Gemini sends paths to scalar values, not JSON text deltas. Only simple member/index paths are needed. */
function argumentPath(path: string): (string | number)[] {
  const tokens: (string | number)[] = [];
  const member =
    /\.([A-Za-z_][A-Za-z0-9_]*)|\[(\d+)\]|\['([^']+)'\]|\["([^"]+)"\]/gy;
  let offset = 1;
  if (!path.startsWith('$')) throw new Error('Invalid Gemini argument path.');
  while (offset < path.length) {
    member.lastIndex = offset;
    const match = member.exec(path);
    if (!match) throw new Error('Unsupported Gemini argument path: ' + path);
    const key =
      match[2] === undefined
        ? (match[1] ?? match[3] ?? match[4])
        : Number(match[2]);
    if (['__proto__', 'prototype', 'constructor'].includes(String(key)))
      throw new Error('Unsafe Gemini argument path.');
    if (typeof key === 'number' && key > 1000)
      throw new Error('Gemini argument array is too large.');
    tokens.push(key);
    offset = member.lastIndex;
  }
  if (!tokens.length || tokens.length > 16 || typeof tokens[0] !== 'string')
    throw new Error('Invalid Gemini argument path.');
  return tokens;
}

function setValue(
  container: Record<string, JsonValue> | JsonValue[],
  path: (string | number)[],
  value: JsonValue,
  append: boolean,
  initializeOnly = false,
): void {
  const [key, ...rest] = path;
  if (Array.isArray(container)) {
    if (typeof key !== 'number') throw new Error('Expected an array index.');
    if (!rest.length) {
      const previous = container[key];
      if (initializeOnly && previous !== undefined) return;
      container[key] =
        append && typeof previous === 'string' && typeof value === 'string'
          ? previous + value
          : value;
      return;
    }
    container[key] ??= typeof rest[0] === 'number' ? [] : {};
    const child = container[key];
    if (!child || typeof child !== 'object')
      throw new Error('Conflicting Gemini argument paths.');
    setValue(child, rest, value, append, initializeOnly);
    return;
  }
  if (typeof key !== 'string') throw new Error('Expected an argument name.');
  if (!rest.length) {
    const previous = container[key];
    if (initializeOnly && previous !== undefined) return;
    container[key] =
      append && typeof previous === 'string' && typeof value === 'string'
        ? previous + value
        : value;
    return;
  }
  container[key] ??= typeof rest[0] === 'number' ? [] : {};
  const child = container[key];
  if (!child || typeof child !== 'object')
    throw new Error('Conflicting Gemini argument paths.');
  setValue(child, rest, value, append, initializeOnly);
}

/** One accumulator per function call. A continuing string is appended; other values are assigned. */
export class GeminiArguments {
  readonly values: Record<string, JsonValue> = {};
  private readonly continuingStrings = new Set<string>();

  /** A call-level end marker must not override an unfinished argument string. */
  complete(): Record<string, JsonValue> {
    if (this.continuingStrings.size)
      throw new Error(
        'Gemini ended a tool call with incomplete string arguments.',
      );
    return this.values;
  }

  add(fragment: PartialArgument): void {
    const value =
      fragment.stringValue ??
      fragment.numberValue ??
      fragment.boolValue ??
      fragment.nullValue;
    // Vertex closes arrays/objects with a path marker, including empty containers. Keep their existing entries.
    if (
      (fragment.jsonPath.endsWith('[]') || fragment.jsonPath.endsWith('{}')) &&
      value === undefined
    ) {
      const containerPath = fragment.jsonPath.slice(0, -2);
      if (containerPath === '$') return;
      setValue(
        this.values,
        argumentPath(containerPath),
        fragment.jsonPath.endsWith('[]') ? [] : {},
        false,
        true,
      );
      return;
    }
    if (fragment.jsonPath === '$' && value === undefined) return;
    const path = argumentPath(fragment.jsonPath);
    // A path-only fragment closes a streamed string without adding a value.
    if (value !== undefined)
      setValue(
        this.values,
        path,
        value,
        this.continuingStrings.has(fragment.jsonPath),
      );
    if (fragment.willContinue) this.continuingStrings.add(fragment.jsonPath);
    else this.continuingStrings.delete(fragment.jsonPath);
    if (JSON.stringify(this.values).length > 131072)
      throw new Error('Gemini tool arguments are too large.');
  }
}
