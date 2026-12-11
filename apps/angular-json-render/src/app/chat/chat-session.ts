import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { Renderer } from '../../../../../libs/contracts/src/shop';
import {
  canRetryOperation,
  ThreadRendererMismatch,
  waitForThread,
  type ChatOperation,
  type ShopThread,
} from '../../../../../libs/chat-ui/src/shop-stream';
import { ThreadHistory } from './thread-history';
import { ThreadLocation } from './thread-location';
import { ChatConnection } from './chat-connection';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'The request failed.';
}

/** Coordinates the active conversation; SDK transport and browser navigation have separate owners. */
@Injectable()
export class ChatSession {
  private readonly connection = inject(ChatConnection);
  private readonly location = inject(ThreadLocation);
  private format: Renderer = 'native';
  // Navigation invalidates in-flight work. Late responses must not replace the new chat.
  private generation = 0;
  private previous?: ChatOperation;
  readonly preview = computed(() =>
    this.busy() ? this.connection.preview() : null,
  );
  readonly activity = this.connection.activity.asReadonly();
  readonly activeThreadId = this.connection.threadId.asReadonly();
  readonly state = signal<ShopThread | null>(null);
  readonly status = computed(() =>
    this.busy() ? this.connection.progress() : '',
  );
  readonly error = signal('');
  readonly rendererLink = signal<string | null>(null);
  readonly busy = signal(false);
  readonly outgoing = signal('');
  readonly request = signal<unknown>(null);
  readonly canRetry = signal(false);
  readonly history = inject(ThreadHistory);
  readonly latestChart = computed(() => {
    const item = this.state()?.messages.findLast(
      (message) => message.attachment?.view?.kind === 'breakdown',
    );
    const view = item?.attachment?.view;
    return view?.kind === 'breakdown' ? view.data : null;
  });
  readonly approval = computed(() => {
    const result = this.state();
    const reply = result?.reply;
    return result?.status === 'interrupted' &&
      result.interruptId &&
      reply?.view?.kind === 'approval'
      ? { id: reply.id, ...reply.view.data }
      : null;
  });
  readonly blocked = computed(
    () =>
      this.busy() || this.approval() !== null || this.rendererLink() !== null,
  );
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.generation += 1;
    });
  }

  initialize(format: Renderer): void {
    this.format = format;
    void this.loadThreads();
    void this.changeThread(this.location.initialize(format), true);
  }

  // Tell the shell whether the conversation changed before it clears unsent input.
  restoreFromUrl(): boolean {
    const id = this.location.fromUrl();
    const changed = id !== this.connection.threadId();
    void this.changeThread(id, true);
    return changed;
  }

  openThread(id: string): boolean {
    if (this.busy() || id === this.connection.threadId()) return false;
    void this.changeThread(id);
    return true;
  }

  renameThread(change: { id: string; title: string }) {
    if (!this.busy())
      void this.history.rename(
        this.connection.threads,
        change.id,
        change.title,
      );
  }
  async deleteThread(id: string) {
    if (this.busy()) return;
    if (await this.history.remove(this.connection.threads, id)) {
      if (id === this.activeThreadId()) this.newChat();
      await this.loadThreads();
    }
  }

  newChat(): void {
    if (!this.busy()) this.selectThread(null);
  }

  loadThreads(append = false): Promise<void> {
    return this.history.load(this.connection.threads, append);
  }

  private async changeThread(
    id: string | null,
    replace = false,
  ): Promise<void> {
    if (id === this.connection.threadId()) {
      this.location.writeUrl(id, replace);
      return;
    }
    this.selectThread(id, replace);
    if (
      id &&
      (await this.restore(id)) === null &&
      id === this.connection.threadId()
    ) {
      this.selectThread(null, true);
      void this.loadThreads();
      this.error.set('That conversation is no longer available.');
    }
  }

  private selectThread(id: string | null, replace = false): void {
    this.reset();
    this.connection.threadId.set(id);
    this.location.remember(id);
    this.location.writeUrl(id, replace);
  }

  private async settle(
    id: string,
    token: number,
    operation?: ChatOperation,
    interruptId?: string | null,
  ): Promise<ShopThread> {
    return waitForThread({
      load: () => this.load(id, token),
      isCurrent: () => token === this.generation,
      operation,
      interruptId,
    });
  }

  /** Reconnect first: a lost response does not prove that the server failed to finish the turn. */
  async retry() {
    if (this.busy()) return;
    const id = this.connection.threadId();
    const previous = this.previous;
    if (id) {
      const result = await this.restore(id);
      if (result === undefined || id !== this.connection.threadId()) return;
      if (result === null) {
        if (previous) await this.runOperation(previous);
        return;
      }
      if (!previous || !canRetryOperation(result, previous)) return;
    }
    if (previous) await this.runOperation(previous);
  }

  private reset() {
    this.generation += 1;
    this.connection.threadId.set(null);
    this.history.clearActive();
    this.previous = undefined;
    this.location.remember(null);
    this.state.set(null);
    this.error.set('');
    this.rendererLink.set(null);
    this.connection.progress.set('');
    this.connection.activity.set([]);
    this.connection.preview.set(null);
    this.canRetry.set(false);
    this.busy.set(false);
    this.outgoing.set('');
    this.request.set(null);
  }

  private async load(id: string, token: number) {
    const { thread, state: result } = await this.connection.load(
      id,
      this.format,
    );
    if (token === this.generation) {
      this.state.set(result);
      const prompt = result.messages.find(({ role }) => role === 'user')?.text;
      const visiblePrompt =
        thread.metadata?.['sidebar_hidden'] === true ? undefined : prompt;
      this.history.setActive(
        id,
        thread.updated_at,
        typeof thread.metadata?.['title'] === 'string'
          ? thread.metadata['title']
          : visiblePrompt,
      );
      if (result.messages.at(-1)?.role === 'user') this.outgoing.set('');
    }
    return result;
  }

  // null means missing; undefined means failed or superseded. Only a missing thread clears selection.
  private async restore(id: string): Promise<ShopThread | null | undefined> {
    const token = this.generation;
    this.connection.progress.set('Restoring conversation…');
    this.connection.preview.set(null);
    this.connection.activity.set(['Restoring conversation']);
    this.busy.set(true);
    this.error.set('');
    this.rendererLink.set(null);
    this.canRetry.set(false);
    try {
      const loaded = await this.settle(id, token);
      if (token !== this.generation) return;
      this.request.set(loaded.request ?? null);
      this.location.writeUrl(id, true);
      return loaded;
    } catch (error) {
      if (token !== this.generation) return;
      if (error instanceof Error && 'status' in error && error.status === 404) {
        // The SDK can assign a thread ID before Skein accepts the first turn.
        this.state.set(null);
        this.request.set(null);
        return null;
      }
      this.error.set(errorText(error));
      this.rendererLink.set(
        error instanceof ThreadRendererMismatch ? error.url : null,
      );
      this.canRetry.set(!(error instanceof ThreadRendererMismatch));
      return undefined;
    } finally {
      if (token === this.generation) {
        this.busy.set(false);
        this.connection.preview.set(null);
        this.connection.progress.set('');
      }
    }
  }

  async runOperation(operation: ChatOperation) {
    const token = this.generation;
    const interruptId = this.state()?.interruptId;
    this.previous = operation;
    this.busy.set(true);
    this.error.set('');
    this.rendererLink.set(null);
    this.canRetry.set(false);
    this.outgoing.set('request' in operation ? operation.outgoing : '');
    this.connection.progress.set('Queueing the request…');
    this.request.set(
      'request' in operation ? operation.request : operation.decision,
    );
    try {
      const id = await this.connection.send(operation, interruptId);
      if (token !== this.generation) return;
      this.location.writeUrl(id);
      const result = await this.settle(id, token, operation, interruptId);
      if (token !== this.generation) return;
      void this.loadThreads();
      if (result.status === 'error')
        throw new Error(
          'The agent run failed. Check the backend log and retry.',
        );
    } catch (error) {
      if (token === this.generation) {
        this.error.set(errorText(error));
        this.canRetry.set(true);
      }
    } finally {
      if (token === this.generation) {
        this.busy.set(false);
        this.connection.preview.set(null);
        this.outgoing.set('');
        this.connection.progress.set('');
      }
    }
  }
}
