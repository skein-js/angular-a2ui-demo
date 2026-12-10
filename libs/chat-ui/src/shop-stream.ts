import type { ThreadState } from '@langchain/langgraph-sdk';
import { z } from 'zod';
import {
  approval,
  chatRequest,
  reply,
  traceRecord,
  type Renderer,
} from '../../contracts/src/shop';
import { encode } from '../../contracts/src/wire';

export const skeinUrl = 'http://127.0.0.1:2024';

// Keep turns and decisions on the official SDK transport, with explicit admission rules.
export const shopFetch: typeof fetch = (input, options) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.endsWith('/commands') || typeof options?.body !== 'string')
    return fetch(input, options);

  const { id, method, params } = JSON.parse(options.body);
  const run = { assistant_id: 'shop', multitask_strategy: 'reject' };
  const payload =
    method === 'run.start'
      ? { ...run, if_thread_status: ['idle', 'error'], input: params.input }
      : method === 'input.respond'
        ? {
            ...run,
            if_thread_status: ['interrupted'],
            interrupt_id: params.interrupt_id,
            response: params.response,
          }
        : params;
  return fetch(input, {
    ...options,
    body: JSON.stringify({ id, method, params: payload }),
  });
};

const checkpointValues = z.object({
  messages: z.array(z.unknown()).default([]),
  request: chatRequest.optional(),
  reply: reply.nullable().optional(),
  retryApproval: z.boolean().default(false),
  trace: z.array(traceRecord).default([]),
});
const message = z.object({
  id: z.string().optional(),
  type: z.enum(['human', 'ai']),
  content: z.union([
    z.string(),
    z.array(z.object({ type: z.string(), text: z.string().optional() })),
  ]),
  tool_calls: z.array(z.unknown()).optional(),
  additional_kwargs: z.object({ shopReply: reply.optional() }).optional(),
});

export function readThread(
  checkpoint: ThreadState,
  format: Renderer,
  id: string,
  status: string,
) {
  const state = checkpointValues.parse(checkpoint.values ?? {});
  // Render human messages and final assistant replies from the checkpoint.
  const messages = state.messages.flatMap((raw) => {
    const parsed = message.safeParse(raw);
    if (!parsed.success || parsed.data.tool_calls?.length) return [];
    const { id: messageId, content, type, additional_kwargs } = parsed.data;
    const text =
      typeof content === 'string'
        ? content
        : content
            .filter((block) => block.type === 'text')
            .map((block) => block.text ?? '')
            .join('');
    if (!text) return [];
    const saved = additional_kwargs?.shopReply;
    const active = saved?.id === state.reply?.id && status === 'idle';
    return [
      {
        id: messageId,
        text,
        role: type === 'human' ? 'user' : 'assistant',
        attachment: saved?.view ? encode(saved, format, active) : null,
      },
    ];
  });
  const latest = state.reply ?? null;
  const approvalId =
    latest?.view?.kind === 'approval' ? latest.view.data.approvalId : null;
  // Find the interrupt belonging to the proposal displayed in this thread.
  const interruptId =
    checkpoint.tasks
      .flatMap((task) => task.interrupts)
      .find((item) => {
        const pending = approval.safeParse(item.value);
        return pending.success && pending.data.approvalId === approvalId;
      })?.id ?? null;
  return {
    id,
    status,
    request: state.request ?? null,
    interruptId,
    retryApproval: state.retryApproval,
    messages,
    reply: encode(latest, format),
    trace: state.trace,
  };
}

export type ShopThread = ReturnType<typeof readThread>;
