import { Auth, HTTPException } from '@langchain/langgraph-sdk/auth';
import { z } from 'zod';
import { chatRequest, decision } from '../../../libs/contracts/src/shop.js';

const origins = new Set(
  [4200, 4201, 4202].flatMap((port) => [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]),
);
const runOptions = {
  assistant_id: z.literal('shop'),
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
  const threadRoute = /^\/threads\/([^/]+)(.*)$/.exec(path);
  if (!threadRoute || !z.uuid().safeParse(threadRoute[1]).success)
    throw new HTTPException(403, {
      message: 'That route is unavailable in the shop demo.',
    });

  const route = threadRoute[2];
  if (request.method === 'POST' && route === '/commands') {
    const body = await request.json().catch(() => null);
    if (!command.safeParse(body).success)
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
  return { identity: 'shop-owner', permissions: [] };
});
