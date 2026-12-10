import { z } from 'zod';
import { graphId, type GraphId } from '../../contracts/src/composition';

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

/** The SDK owns delivery; this adapter adds the shop's explicit admission rules. */
export function prepareCommand(
  body: string,
  assistantId: GraphId = 'shop',
): string {
  const runOptions = {
    assistant_id: graphId.parse(assistantId),
    multitask_strategy: 'reject',
  };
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

export function createShopFetch(assistantId: GraphId): typeof fetch {
  return (input, options) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.endsWith('/commands') || typeof options?.body !== 'string')
      return fetch(input, options);
    return fetch(input, {
      ...options,
      body: prepareCommand(options.body, assistantId),
    });
  };
}

export const shopFetch = createShopFetch('shop');

/** Deep links stay with the graph that owns their checkpoints and generated protocol. */
export class ThreadRendererMismatch extends Error {
  readonly url: string;
  constructor(graph: GraphId, threadId: string) {
    super(
      'This conversation belongs to another example. Open it in its original app.',
    );
    const ports = { shop: 4200, 'shop-json-render': 4201, 'shop-a2ui': 4202 };
    this.url =
      'http://127.0.0.1:' +
      ports[graph] +
      '/?thread=' +
      z.uuid().parse(threadId);
  }
}
export function assertThreadGraph(
  value: unknown,
  expected: GraphId,
  threadId: string,
) {
  const actual = graphId.parse(value ?? 'shop');
  if (actual !== expected) throw new ThreadRendererMismatch(actual, threadId);
}
