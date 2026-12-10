import { z } from 'zod';

// Stable import surface for the app-local chat services.
export { readThread, type ShopThread } from './thread-state';
export {
  canRetryOperation,
  hasObservedOperation,
  waitForThread,
  type ChatOperation,
} from './thread-runs';
export const skeinUrl = 'http://127.0.0.1:2024';

const commandEnvelope = z.object({
  id: z.int().nonnegative(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()),
});
const runOptions = { assistant_id: 'shop', multitask_strategy: 'reject' };

/** The SDK owns delivery; this adapter adds the shop's explicit admission rules. */
export function prepareCommand(body: string): string {
  const command = commandEnvelope.parse(JSON.parse(body));
  const { id, method, params } = command;
  switch (method) {
    case 'run.start':
      return JSON.stringify({
        id,
        method,
        params: {
          ...runOptions,
          if_thread_status: ['idle', 'error'],
          input: params['input'],
        },
      });
    case 'input.respond':
      return JSON.stringify({
        id,
        method,
        params: {
          ...runOptions,
          if_thread_status: ['interrupted'],
          interrupt_id: params['interrupt_id'],
          response: params['response'],
        },
      });
    default:
      return JSON.stringify(command);
  }
}

export const shopFetch: typeof fetch = (input, options) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.endsWith('/commands') || typeof options?.body !== 'string')
    return fetch(input, options);
  return fetch(input, { ...options, body: prepareCommand(options.body) });
};
