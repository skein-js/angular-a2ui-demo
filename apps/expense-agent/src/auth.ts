import { Auth, HTTPException } from '@langchain/langgraph-sdk/auth';
import { z } from 'zod';
import {
  graphId,
  graphForRenderer,
} from '../../../libs/contracts/src/composition.js';
import { chatRequest, decision } from '../../../libs/contracts/src/shop.js';

// One synthetic shop is shared by the three loopback apps. The origin check is for this local demo.
const origins = new Set(
  [4200, 4201, 4202].flatMap((port) => [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]),
);
const shopOwner = { identity: 'shop-owner', permissions: [] };
const createShopThread = z.strictObject({
  metadata: z.strictObject({ graph_id: graphId }),
});
// The sidebar can list shop threads with this small projection of each transcript.
const searchShopThreads = z.strictObject({
  metadata: z.strictObject({ graph_id: graphId }),
  limit: z.int().min(1).max(50),
  offset: z.int().nonnegative(),
  sort_by: z.literal('updated_at'),
  sort_order: z.literal('desc'),
  select: z.tuple([z.literal('thread_id'), z.literal('updated_at')]),
  extract: z.strictObject({
    title: z.literal('values.messages[0].kwargs.content'),
    hidden: z.literal('metadata.sidebar_hidden'),
    customTitle: z.literal('metadata.title').optional(),
  }),
});
const runOptions = {
  assistant_id: graphId,
  multitask_strategy: z.literal('reject'),
};
const command = z.discriminatedUnion('method', [
  z.strictObject({
    id: z.int().nonnegative(),
    method: z.literal('run.start'),
    params: z.strictObject({
      ...runOptions,
      if_thread_status: z.tuple([z.literal('idle'), z.literal('error')]),
      input: z.strictObject({ request: chatRequest }),
    }),
  }),
  z.strictObject({
    id: z.int().nonnegative(),
    method: z.literal('input.respond'),
    params: z.strictObject({
      ...runOptions,
      if_thread_status: z.tuple([z.literal('interrupted')]),
      interrupt_id: z.string().min(1),
      response: decision,
    }),
  }),
]);

export const auth = new Auth().authenticate(async (request) => {
  const origin = request.headers.get('origin') ?? '';
  if (!origins.has(origin))
    throw new HTTPException(401, { message: 'Open a local shop demo app.' });

  const path = new URL(request.url).pathname;
  if (request.method === 'POST' && path === '/threads') {
    const body = await request.json().catch(() => null);
    if (!createShopThread.safeParse(body).success)
      throw new HTTPException(400, { message: 'Invalid shop thread.' });
    return shopOwner;
  }
  if (request.method === 'POST' && path === '/threads/search') {
    const body = await request.json().catch(() => null);
    if (!searchShopThreads.safeParse(body).success)
      throw new HTTPException(400, { message: 'Invalid shop thread search.' });
    return shopOwner;
  }
  const threadRoute = /^\/threads\/([^/]+)(.*)$/.exec(path);
  if (!threadRoute || !z.uuid().safeParse(threadRoute[1]).success)
    throw new HTTPException(403, {
      message: 'That route is unavailable in the shop demo.',
    });

  const route = threadRoute[2];
  if (request.method === 'PATCH' && route === '') {
    const body = await request.json().catch(() => null);
    if (
      !z
        .strictObject({
          metadata: z.strictObject({
            title: z.string().trim().min(1).max(120),
            graph_id: graphId,
            sidebar_hidden: z.boolean(),
          }),
        })
        .safeParse(body).success
    )
      throw new HTTPException(400, { message: 'Invalid conversation name.' });
    return shopOwner;
  }
  if (request.method === 'DELETE' && route === '') return shopOwner;
  if (request.method === 'POST' && route === '/commands') {
    const body = await request.json().catch(() => null);
    const parsed = command.safeParse(body);
    if (
      !parsed.success ||
      (parsed.data.method === 'run.start' &&
        graphForRenderer[parsed.data.params.input.request.renderer] !==
          parsed.data.params.assistant_id)
    )
      throw new HTTPException(400, { message: 'Invalid shop command.' });
  } else if (
    !(request.method === 'GET' && (route === '' || route === '/state')) &&
    !(
      request.method === 'POST' &&
      (route === '/history' || route === '/stream/events')
    )
  ) {
    throw new HTTPException(403, {
      message: 'That route is unavailable in the shop demo.',
    });
  }
  return shopOwner;
});
