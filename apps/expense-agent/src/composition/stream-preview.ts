import type { AIMessageChunk } from '@langchain/core/messages';
import { parsePartialJson } from '@langchain/core/output_parsers';
import { z } from 'zod';
import type {
  Reply,
  TraceRecord,
} from '../../../../libs/contracts/src/shop.js';
import { createReply } from '../workflow/replies.js';
import { partialLayout } from './partial-layout.js';
import { validateComposition } from './validation.js';

type CompositionRenderer = 'json-render' | 'a2ui';
const renderArguments = z.object({ document: z.unknown() });
const explanation = z.object({ text: z.string().max(1200) });

/** Decode only render_ui; other tools may contain arguments that are not public responses. */
function readRenderDocument(answer: AIMessageChunk): unknown {
  const completedCall = answer.tool_calls?.find(
    (call) => call.name === 'render_ui',
  );
  const partialCall = answer.tool_call_chunks?.find(
    (call) => call.name === 'render_ui',
  );
  const args =
    completedCall?.args ?? parsePartialJson(partialCall?.args ?? '{}');
  const parsed = renderArguments.safeParse(args);
  if (!parsed.success) return undefined;
  // Gemini transports the document as a JSON string inside the tool's JSON arguments.
  return typeof parsed.data.document === 'string'
    ? parsePartialJson(parsed.data.document)
    : parsed.data.document;
}

function validatePreview(
  document: unknown,
  renderer: CompositionRenderer,
  trace: TraceRecord[],
) {
  try {
    return validateComposition(document, renderer, trace);
  } catch {
    // Missing siblings are expected during streaming. Project a connected tree and
    // reapply every final validation rule, including dataset and action ownership.
    return validateComposition(
      partialLayout(document, renderer),
      renderer,
      trace,
    );
  }
}

/** Public text and validated visuals only. A temporary parsing gap preserves the last good preview. */
export function streamPreview(
  answer: AIMessageChunk,
  renderer: CompositionRenderer,
  trace: TraceRecord[],
  previous: Reply | null = null,
): Reply | null {
  let document: unknown;
  try {
    document = readRenderDocument(answer);
  } catch {
    // A chunk can end in the middle of a JSON escape; the next chunk completes it.
    return previous;
  }
  if (document !== undefined) {
    try {
      const rendered = validatePreview(document, renderer, trace);
      return {
        ...createReply(rendered.text),
        ui: rendered.ui,
        interactive: false,
      };
    } catch {
      const text = explanation.safeParse(document);
      if (!text.success) return previous;
      // Do not unmount an already visible chart while the next component is incomplete.
      return previous
        ? { ...previous, text: text.data.text }
        : createReply(text.data.text);
    }
  }
  const hasToolCalls =
    answer.tool_call_chunks?.length || answer.tool_calls?.length;
  return !hasToolCalls && answer.text ? createReply(answer.text) : previous;
}
