import { isAIMessage, ToolMessage } from '@langchain/core/messages';
import { getWriter } from '@langchain/langgraph';
import { z } from 'zod';
import { createReply, replyMessage, finishReply } from '../workflow/replies.js';
import type { ShopState } from '../workflow/state.js';
import { datasetsFromTrace, expenseSnapshot } from './datasets.js';
import { validateComposition } from './validation.js';
import { proposeShopChange, readShopTool } from './operations.js';
import { createCatalogTool, catalogRequest } from './catalog-tool.js';

/** Read tools gather evidence. render_ui validates presentation. propose_change prepares an interrupt. */
export async function runCompositionTools(
  state: ShopState,
  renderer: 'json-render' | 'a2ui',
): Promise<Partial<ShopState>> {
  const answer = state.messages.at(-1);
  if (!answer || !isAIMessage(answer))
    throw new Error('Expected an assistant tool call.');
  const calls = answer.tool_calls ?? [];
  const trace = [...state.trace];
  const messages: ToolMessage[] = [];
  let result: Partial<ShopState> = {};
  for (const call of calls) {
    getWriter()?.({ status: 'Running ' + call.name, tool: call.name });
    let output: unknown;
    try {
      if (call.name === 'get_ui_catalog') {
        output = await createCatalogTool(renderer).invoke(
          catalogRequest.parse(call.args),
        );
      } else if (call.name === 'render_ui' || call.name === 'propose_change') {
        if (calls.length !== 1)
          throw new Error(
            'Call ' + call.name + ' alone, after the read tools.',
          );
        if (call.name === 'render_ui') {
          const document = z
            .object({ document: z.unknown() })
            .parse(call.args).document;
          // Some providers decode a JSON argument into an object despite its string schema.
          // Both transports pass through the same document validation; neither is executed.
          if ((JSON.stringify(document)?.length ?? 0) > 120000)
            throw new Error(
              'The composition is too large. Use fewer components.',
            );
          const rendered = validateComposition(
            typeof document === 'string' ? JSON.parse(document) : document,
            renderer,
            trace,
          );
          const response = {
            ...createReply(rendered.text, expenseSnapshot(trace)),
            ui: rendered.ui,
          };
          result = {
            reply: response,
            messages: [replyMessage(response)],
            finished: true,
          };
          output = 'Composition delivered.';
        } else {
          result = await proposeShopChange({ expenseId: null, ...call.args });
          output = 'Waiting for approval.';
        }
      } else {
        output = await readShopTool(call.name, call.args);
        trace.push({
          id: 'data_' + trace.length,
          tool: call.name,
          request: call.args,
          result: output,
        });
        output = { result: output, datasets: datasetsFromTrace(trace) };
      }
    } catch (error) {
      output = {
        error: error instanceof Error ? error.message : 'The operation failed.',
      };
      if (call.name === 'render_ui') {
        if (state.uiRepairs >= 1)
          result = finishReply(
            'I couldn’t build a valid display. Please ask for a simpler report or form.',
          );
        else result = { uiRepairs: 1 };
      } else
        trace.push({ tool: call.name, request: call.args, result: output });
    }
    messages.push(
      new ToolMessage({
        tool_call_id: call.id ?? call.name,
        name: call.name,
        content: JSON.stringify(output),
      }),
    );
  }
  return {
    ...result,
    trace,
    messages: [...messages, ...(result.messages ?? [])],
  };
}
