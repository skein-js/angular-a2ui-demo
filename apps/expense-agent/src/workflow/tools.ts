import {
  isAIMessage,
  ToolMessage,
  type AIMessage,
} from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { getWriter } from '@langchain/langgraph';
import {
  proposal,
  type TraceRecord,
} from '../../../../libs/contracts/src/shop.js';
import { prepareChange, type PendingChange } from '../approval.js';
import { readTools } from '../tools.js';
import { presentResult, lookupUnavailable } from './presentation.js';
import { createReply, replyMessage } from './replies.js';
import type { ShopState } from './state.js';

type ToolCall = NonNullable<AIMessage['tool_calls']>[number];
type Presentation = ReturnType<typeof presentResult>;
type ToolOutcome =
  | { kind: 'read'; result: unknown }
  | { kind: 'display'; result: unknown; presentation: Presentation }
  | { kind: 'approval'; result: unknown; pending: PendingChange };

// Widen the heterogeneous catalog to its common invocation interface once, at the SDK boundary.
const readableTools: readonly StructuredToolInterface[] = readTools;

async function executeTool(
  call: ToolCall,
  trace: TraceRecord[],
  singleCall: boolean,
): Promise<ToolOutcome> {
  getWriter()?.({ status: 'Running ' + call.name, tool: call.name });
  if (call.name === 'show_result')
    return {
      kind: 'display',
      presentation: presentResult(call.args, trace),
      result: 'Result delivered.',
    };
  if (call.name === 'propose_change') {
    if (!singleCall)
      throw new Error('Propose a single change after completing the reads.');
    const details = proposal.parse({ expenseId: null, ...call.args });
    const pending = await prepareChange(details);
    return {
      kind: 'approval',
      pending,
      result: {
        title: pending.title,
        details: pending.details,
        status: 'Waiting for approval',
      },
    };
  }
  const selected = readableTools.find((entry) => entry.name === call.name);
  if (!selected) throw new Error('Unknown shop tool.');
  return { kind: 'read', result: await selected.invoke(call.args) };
}

async function attemptTool(
  call: ToolCall,
  trace: TraceRecord[],
  singleCall: boolean,
): Promise<ToolOutcome> {
  try {
    return await executeTool(call, trace, singleCall);
  } catch (error) {
    const result = {
      error: error instanceof Error ? error.message : 'The shop tool failed.',
    };
    return call.name === 'show_result'
      ? {
          kind: 'display',
          result,
          presentation: { text: lookupUnavailable, view: null },
        }
      : { kind: 'read', result };
  }
}

function recordToolResult(
  call: ToolCall,
  result: unknown,
  trace: TraceRecord[],
): ToolMessage {
  // Keep the inspector and the model's tool message on the same JSON representation.
  const content = JSON.stringify(result);
  const saved: unknown = JSON.parse(content);
  trace.push({ tool: call.name, request: call.args, result: saved });
  return new ToolMessage({
    tool_call_id: call.id ?? call.name,
    name: call.name,
    content,
  });
}

/** Tool results are evidence. Only presentation and approval outcomes create visible replies. */
export async function runTools(state: ShopState): Promise<Partial<ShopState>> {
  const message = state.messages.at(-1);
  if (!message || !isAIMessage(message))
    throw new Error('Expected an assistant tool call.');
  const notes: ToolMessage[] = [];
  const trace = [...state.trace];
  let presentation: Presentation | undefined;
  let pending: PendingChange | null = null;
  const calls = message.tool_calls ?? [];
  for (const call of calls) {
    const outcome = await attemptTool(call, trace, calls.length === 1);
    if (outcome.kind === 'display') presentation = outcome.presentation;
    if (outcome.kind === 'approval') pending = outcome.pending;
    notes.push(recordToolResult(call, outcome.result, trace));
  }
  return completeToolStep(notes, trace, pending, presentation);
}

function completeToolStep(
  notes: ToolMessage[],
  trace: TraceRecord[],
  pending: PendingChange | null,
  presentation?: Presentation,
): Partial<ShopState> {
  if (pending) {
    const response = createReply('Review this change before it is applied.', {
      kind: 'approval',
      data: pending,
    });
    return {
      pending,
      trace,
      messages: [...notes, replyMessage(response)],
      reply: response,
    };
  }
  if (!presentation) return { trace, messages: notes };
  const response = createReply(presentation.text, presentation.view);
  return {
    trace,
    reply: response,
    finished: true,
    messages: [...notes, replyMessage(response)],
  };
}
