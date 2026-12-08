import { z } from 'zod';
import {
  chatRequest,
  decision,
  renderer,
  reply,
  session,
  traceRecord,
  type Renderer,
} from '../../../libs/contracts/src/shop.js';
import { allowedOrigins, runtime } from './internal.js';
import { encode } from './wire.js';

const id = z.uuid();
const lane = z.object({ status: z.string(), values: z.unknown().optional() });
const checkpoint = z.object({
  values: z.unknown().optional(),
  tasks: z
    .array(
      z.object({
        interrupts: z
          .array(z.object({ id: z.string(), value: z.unknown() }))
          .default([]),
      }),
    )
    .default([]),
});
const runRecord = z.object({ run_id: id, status: z.string() });
const sdkCommand = z.object({
  id: z.int().nonnegative(),
  method: z.enum(['run.start', 'input.respond']),
  params: z.record(z.string(), z.unknown()),
});
const sdkTurn = z.object({ request: chatRequest });
const sdkResponse = z.object({
  interrupt_id: z.string().min(1),
  response: decision,
});
const eventSubscription = z.object({
  channels: z.array(z.string().max(80)).max(24),
  namespaces: z
    .array(z.array(z.string().max(100)).max(8))
    .max(16)
    .optional(),
  depth: z.int().min(0).max(8).optional(),
  since: z.int().nonnegative().optional(),
});
const checkpointValues = z.object({
  messages: z.array(z.unknown()).default([]),
  request: chatRequest.optional(),
  reply: reply.nullable().optional(),
  trace: z.array(traceRecord).default([]),
  pending: z.object({ approvalId: id }).nullable().optional(),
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

function json(value: unknown, status = 200) {
  return Response.json(value, { status });
}

class RuntimeError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function body(response: Response): Promise<unknown> {
  if (!response.ok) {
    const raw = (await response.json().catch(() => ({}))) as {
      detail?: unknown;
      message?: unknown;
    };
    const description = raw.detail ?? raw.message;
    const text =
      typeof description === 'string'
        ? description
        : 'Skein could not complete the request.';
    throw new RuntimeError(response.status, text);
  }
  return response.json();
}

async function threadCheckpoint(threadId: string) {
  const response = await runtime('/threads/' + threadId + '/state');
  const state = checkpoint.parse(
    response.status === 404 ? {} : await body(response),
  );
  const values = checkpointValues.parse(state.values ?? {});
  const interruptId =
    state.tasks
      .flatMap((task) => task.interrupts)
      .find((item) => {
        const pending = z.object({ approvalId: id }).safeParse(item.value);
        return (
          pending.success &&
          pending.data.approvalId === values.pending?.approvalId
        );
      })?.id ?? null;
  return { ...values, interruptId };
}

async function findActiveRun(path: string) {
  for (const status of ['running', 'pending']) {
    const runs = z
      .array(runRecord)
      .parse(
        await body(await runtime(path + '/runs?limit=1&status=' + status)),
      );
    if (runs[0]) return runs[0];
  }
  return null;
}

async function snapshot(
  threadId: string,
  format: Renderer,
  watchedRun?: string,
) {
  const path = '/threads/' + threadId;
  const metadata = lane.parse(await body(await runtime(path)));
  const [state, run] = await Promise.all([
    threadCheckpoint(threadId),
    watchedRun
      ? runtime(path + '/runs/' + watchedRun)
          .then(body)
          .then(runRecord.parse)
      : metadata.status === 'busy'
        ? findActiveRun(path)
        : Promise.resolve(null),
  ]);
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
    const saved = additional_kwargs?.shopReply;
    const active =
      saved?.id === state.reply?.id &&
      metadata.status !== 'interrupted' &&
      metadata.status !== 'busy';
    const attachment = saved?.view ? encode(saved, format, active) : null;
    return text
      ? [
          {
            id: messageId,
            text,
            role: type === 'human' ? 'user' : 'assistant',
            attachment,
          },
        ]
      : [];
  });
  const latest = state.reply ?? null;
  const last = messages.at(-1);
  if (
    last?.role === 'assistant' &&
    !last.attachment &&
    latest?.view &&
    latest.text === last.text
  ) {
    last.attachment = encode(latest, format, metadata.status === 'idle');
  }
  return session.parse({
    id: threadId,
    status: metadata.status,
    runId: run?.run_id ?? null,
    runStatus: run?.status ?? null,
    request: state.request ?? null,
    interruptId: state.interruptId,
    messages,
    reply: encode(state.reply ?? null, format),
    trace: state.trace,
  });
}

async function createRun(threadId: string, data: unknown, key?: string) {
  return json(
    runRecord.parse(
      await body(
        await runtime('/threads/' + threadId + '/runs', 'POST', data, key),
      ),
    ),
    202,
  );
}

async function dispatchSdk(request: Request, pieces: string[]) {
  if (request.method === 'GET' && pieces.length === 1 && pieces[0] === 'info')
    return runtime('/info');

  const [resource, rawId, action, subpath] = pieces;
  if (resource !== 'threads')
    return json({ error: 'Unknown shop route.' }, 404);
  const threadId = id.parse(rawId);
  const path = '/threads/' + threadId;
  if (pieces.length === 3 && action === 'state' && request.method === 'GET')
    return runtime(path + '/state');
  if (pieces.length === 3 && action === 'history' && request.method === 'POST')
    return runtime(path + '/history', 'POST', { limit: 1 });

  if (
    request.method === 'POST' &&
    pieces.length === 4 &&
    action === 'stream' &&
    subpath === 'events'
  ) {
    const subscription = eventSubscription.parse(await request.json());
    return runtime(
      path + '/stream/events',
      'POST',
      subscription,
      undefined,
      request.signal,
    );
  }
  if (request.method !== 'POST' || pieces.length !== 3 || action !== 'commands')
    return json({ error: 'Unknown shop route.' }, 404);

  const command = sdkCommand.parse(await request.json());
  if (command.method === 'run.start') {
    const input = sdkTurn.parse(command.params['input']);
    return runtime(path + '/commands', 'POST', {
      id: command.id,
      method: command.method,
      params: {
        input,
        assistant_id: 'shop',
        if_thread_status: ['idle', 'error'],
        multitask_strategy: 'reject',
      },
    });
  }

  const params = sdkResponse.parse(command.params);
  const state = await threadCheckpoint(threadId);
  if (
    state.pending?.approvalId !== params.response.approvalId ||
    state.interruptId !== params.interrupt_id
  )
    return json({
      type: 'error',
      id: command.id,
      error: 'stale_proposal',
      message: 'That proposal is no longer pending.',
    });
  return runtime(path + '/commands', 'POST', {
    id: command.id,
    method: command.method,
    params: {
      ...params,
      assistant_id: 'shop',
      if_thread_status: ['interrupted'],
      multitask_strategy: 'reject',
    },
  });
}

async function dispatch(request: Request, url: URL) {
  const pieces = url.pathname.slice('/api/shop/'.length).split('/');
  if (pieces[0] === 'sdk') return dispatchSdk(request, pieces.slice(1));
  if (
    pieces[0] === 'sessions' &&
    pieces.length === 1 &&
    request.method === 'POST'
  ) {
    const added = z
      .object({ thread_id: id })
      .parse(await body(await runtime('/threads', 'POST', {})));
    return json({ id: added.thread_id }, 201);
  }
  if (pieces[0] !== 'sessions')
    return json({ error: 'Unknown shop route.' }, 404);
  const threadId = id.parse(pieces[1]);
  if (pieces.length === 2 && request.method === 'GET') {
    return json(
      await snapshot(
        threadId,
        renderer.parse(url.searchParams.get('renderer')),
        id.optional().parse(url.searchParams.get('run') ?? undefined),
      ),
    );
  }
  if (
    pieces[2] === 'turns' &&
    pieces.length === 3 &&
    request.method === 'POST'
  ) {
    const input = chatRequest.parse(await request.json());
    return createRun(threadId, {
      assistant_id: 'shop',
      input: { request: input },
      if_thread_status: ['idle', 'error'],
      multitask_strategy: 'reject',
      stream_mode: ['custom'],
    });
  }
  if (
    pieces[2] === 'decisions' &&
    pieces.length === 3 &&
    request.method === 'POST'
  ) {
    const choice = decision.parse(await request.json());
    const key = choice.approvalId + ':' + choice.decision;
    const state = await threadCheckpoint(threadId);
    // The queued resume only receives a decision. The approved data comes from the checkpoint.
    if (state.pending && state.pending.approvalId !== choice.approvalId) {
      return json({ error: 'That proposal is no longer pending.' }, 409);
    }
    return createRun(
      threadId,
      {
        assistant_id: 'shop',
        input: null,
        command: { resume: choice },
        if_thread_status: ['interrupted'],
        multitask_strategy: 'reject',
        stream_mode: ['custom'],
      },
      key,
    );
  }
  if (
    pieces[2] === 'events' &&
    pieces.length === 4 &&
    request.method === 'GET'
  ) {
    const runId = id.parse(pieces[3]);
    const upstream = await runtime(
      '/threads/' +
        threadId +
        '/runs/' +
        runId +
        '/stream?cancel_on_disconnect=false&stream_mode=custom',
    );
    if (!upstream.ok)
      throw new RuntimeError(
        upstream.status,
        'The live updates are unavailable.',
      );
    return new Response(upstream.body, {
      headers: {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
      },
    });
  }
  return json({ error: 'Unknown shop route.' }, 404);
}

export async function app(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/shop/'))
    return new Response(null, { status: 404 });
  const origin = request.headers.get('origin') ?? '';
  if (!allowedOrigins.has(origin))
    return json({ error: 'Open one of the local Angular apps.' }, 403);
  const cors = {
    'access-control-allow-origin': origin,
    vary: 'Origin',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  let response: Response;
  try {
    response = await dispatch(request, url);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      response = json({ error: 'Invalid shop request.' }, 400);
    else if (error instanceof RuntimeError)
      response = json({ error: error.message }, error.status);
    else {
      console.error('Shop API request failed', error);
      response = json(
        { error: 'The shop service could not complete the request.' },
        500,
      );
    }
  }
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(cors)) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}
