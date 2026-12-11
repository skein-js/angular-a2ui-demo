import { reply, type Reply } from '../../../../../libs/contracts/src/shop';
import { encode } from '../../../../../libs/contracts/src/wire';
import { Injectable, inject, signal } from '@angular/core';
import { injectChannelEffect, injectStream } from '@langchain/angular';
import { z } from 'zod';
import type {
  ChatRequest,
  Renderer,
} from '../../../../../libs/contracts/src/shop';
import {
  readThread,
  assertThreadGraph,
  createShopFetch,
  skeinUrl,
  type ChatOperation,
} from '../../../../../libs/chat-ui/src/shop-stream';
import { ThreadLocation } from './thread-location';

const previewEvent = z.object({
  payload: z.object({ preview: reply.nullable() }),
});
const progressEvent = z.object({ payload: z.object({ status: z.string() }) });

// Owns the SDK connection. ChatSession decides when a result belongs to the active chat.
@Injectable()
export class ChatConnection {
  readonly threadId = signal<string | null>(null);
  readonly progress = signal('');
  readonly preview = signal<Reply | null>(null);
  readonly activity = signal<string[]>([]);
  private readonly location = inject(ThreadLocation);
  private readonly stream = injectStream<{ request: ChatRequest }>({
    assistantId: 'shop-json-render',
    apiUrl: skeinUrl,
    fetch: createShopFetch('shop-json-render'),
    threadId: this.threadId,
    optimistic: false,
    onThreadId: (id) => {
      this.threadId.set(id);
      this.location.remember(id);
    },
  });
  readonly threads = this.stream.client.threads;

  constructor() {
    injectChannelEffect(this.stream, ['custom'], {
      onEvent: (event) => {
        const streamed = previewEvent.safeParse(event.params.data);
        if (streamed.success)
          this.preview.set(
            encode(streamed.data.payload.preview, 'json-render', false),
          );
        const parsed = progressEvent.safeParse(event.params.data);
        if (parsed.success) {
          const status = parsed.data.payload.status;
          this.progress.set(status);
          this.activity.update((events) => [...events, status].slice(-30));
        }
      },
    });
  }

  async load(id: string, format: Renderer) {
    const [thread, checkpoint] = await Promise.all([
      this.threads.get(id),
      this.threads.getState(id),
    ]);
    assertThreadGraph(thread.metadata?.['graph_id'], 'shop-json-render', id);
    return { thread, state: readThread(checkpoint, format, id, thread.status) };
  }

  async send(
    operation: ChatOperation,
    interruptId: string | null | undefined,
  ): Promise<string> {
    this.preview.set(null);
    this.activity.set(['Request sent']);
    if ('request' in operation) {
      // Card clicks and text both stay on the selected conversation.
      await this.stream.submit(
        { request: operation.request },
        { threadId: this.threadId() },
      );
    } else {
      // A proposal's approval ID and Skein's interrupt ID have different jobs.
      if (!interruptId || this.stream.threadId() !== this.threadId())
        throw new Error('Retry to reconnect to the pending approval.');
      await this.stream.respond(operation.decision, { interruptId });
    }
    const error = this.stream.error();
    if (error) throw error;
    const id = this.threadId();
    if (!id) throw new Error('Could not open a shop chat.');
    this.activity.update((events) => [...events, 'Request accepted by server']);
    return id;
  }
}
