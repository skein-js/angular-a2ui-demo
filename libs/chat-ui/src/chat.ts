import { NgTemplateOutlet, JsonPipe } from '@angular/common';
import { injectChannelEffect, injectStream } from '@langchain/angular';
import {
  ChangeDetectionStrategy,
  ElementRef,
  afterRenderEffect,
  viewChild,
  Component,
  DestroyRef,
  TemplateRef,
  computed,
  contentChild,
  inject,
  input,
  signal,
  type OnInit,
} from '@angular/core';
import { z } from 'zod';
import {
  categoryAction,
  chatRequest,
  decision,
  type Renderer,
  type Reply,
} from '../../contracts/src/shop';

import { ShopRail } from './shop-rail';
import { ShopThreads } from './shop-threads';
import { ThreadHistory } from './thread-history';
import {
  readThread,
  shopFetch,
  skeinUrl,
  type ShopThread,
} from './shop-stream';
const progressEvent = z.object({ payload: z.object({ status: z.string() }) });
const threadIdParam = 'thread';
const threadIdValue = z.uuid();

function parseThreadId(value: unknown) {
  const parsed = threadIdValue.safeParse(value);
  return parsed.success ? parsed.data : null;
}

type ChatRequest = z.infer<typeof chatRequest>;
type Decision = z.infer<typeof decision>;
type Operation =
  { request: ChatRequest; outgoing: string } | { decision: Decision };

interface ResultContext {
  $implicit: Reply;
  category: (detail: unknown) => void;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'The request failed.';
}

@Component({
  selector: 'shop-chat',
  imports: [NgTemplateOutlet, JsonPipe, ShopRail, ShopThreads],
  providers: [ThreadHistory],
  host: { '(window:popstate)': 'restoreThreadFromUrl()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="shop-workspace">
      <shop-threads
        [threads]="history.entries()"
        [activeId]="activeThreadId()"
        [busy]="busy()"
        [loading]="history.loading()"
        [unavailable]="history.unavailable()"
        [hasMore]="history.hasMore()"
        (newChat)="newChat()"
        (selected)="openThread($event)"
        (retry)="loadThreads()"
        (loadMore)="loadThreads(true)"
      />
      <div class="workspace-body">
        <header class="top">
          <p class="eyebrow">{{ label() }} · Skein JS</p>
          <h1>Asha’s Shop Companion</h1>
        </header>
        <div class="panes">
          <section class="conversation" aria-label="Shop chat">
            <div class="pane-heading">
              <h2>Shop chat</h2>
              <span>Synthetic Nairobi shop data</span>
            </div>
            <div
              class="messages"
              role="log"
              aria-label="Conversation"
              #messagesPanel
            >
              @for (
                message of state()?.messages ?? [];
                track message.id ?? $index
              ) {
                <article class="bubble" [class.user]="message.role === 'user'">
                  <strong>{{
                    message.role === 'user' ? 'Asha' : 'Assistant'
                  }}</strong>
                  <p>{{ message.text }}</p>
                  @if (message.attachment; as reply) {
                    <div
                      class="inline-result"
                      [attr.id]="
                        currentApproval(reply) ? 'pending-review' : null
                      "
                    >
                      @if (reply.view?.kind === 'approval') {
                        <p class="eyebrow review-label">
                          {{
                            currentApproval(reply)
                              ? 'Awaiting your review'
                              : 'Proposed change'
                          }}
                        </p>
                      }
                      @if (resultRenderer(); as rendererTemplate) {
                        <ng-container
                          [ngTemplateOutlet]="rendererTemplate"
                          [ngTemplateOutletContext]="{
                            $implicit: reply,
                            category: requestCategory,
                          }"
                        />
                      }
                      @if (currentApproval(reply); as pending) {
                        <ng-container
                          [ngTemplateOutlet]="reviewControls"
                          [ngTemplateOutletContext]="{ $implicit: pending }"
                        />
                      }
                    </div>
                  }
                </article>
              } @empty {
                <p class="empty">Ask about spending, stock, or orders.</p>
              }
              @if (outgoing(); as text) {
                <article class="bubble user">
                  <strong>Asha</strong>
                  <p>{{ text }}</p>
                </article>
              }
            </div>
            <form class="composer" (submit)="submit($event)">
              <label class="sr-only" for="prompt"
                >Message the shop assistant</label
              >
              <input
                id="prompt"
                [value]="draft()"
                (input)="draft.set(promptInput.value)"
                #promptInput
                placeholder="Message the shop assistant"
                maxlength="1200"
                [disabled]="blocked()"
              />
              <button type="submit" [disabled]="blocked() || !draft().trim()">
                Send
              </button>
            </form>
            <p class="status" role="status">{{ status() }}</p>
            @if (error(); as problem) {
              <p class="error" role="alert">{{ problem }}</p>
              @if (canRetry()) {
                <button class="secondary" type="button" (click)="retry()">
                  Retry
                </button>
              }
            }
          </section>
          <aside class="rail" aria-label="Shop overview">
            <shop-rail
              [snapshot]="latestChart()"
              [disabled]="blocked()"
              [waiting]="approval() !== null"
              (chosen)="ask($event)"
            />
            <div class="rail-card tools">
              <button
                class="secondary"
                type="button"
                [attr.aria-expanded]="inspector()"
                (click)="inspector.update((open) => !open)"
              >
                {{ inspector() ? 'Hide messages' : 'Inspect messages' }}
              </button>
              @if (inspector()) {
                <section class="inspector" aria-label="Message inspector">
                  <h3>Latest request</h3>
                  <pre tabindex="0">{{ request() | json }}</pre>
                  <h3>Tool calls</h3>
                  <pre tabindex="0">{{ state()?.trace | json }}</pre>
                  <h3>Renderer reply</h3>
                  <pre tabindex="0">{{
                    state()?.reply?.wire ?? state()?.reply?.text | json
                  }}</pre>
                </section>
              }
            </div>
          </aside>
        </div>
      </div>
      <ng-template #reviewControls let-pending>
        <div class="decision-actions">
          <button
            type="button"
            [disabled]="busy()"
            (click)="decide('approve', pending.approvalId)"
          >
            Approve
          </button>
          <button
            class="secondary"
            type="button"
            [disabled]="busy()"
            (click)="revising.update((open) => !open)"
          >
            Request changes
          </button>
          <button
            class="secondary"
            type="button"
            [disabled]="busy()"
            (click)="decide('reject', pending.approvalId)"
          >
            Reject
          </button>
        </div>
        @if (revising()) {
          <form
            class="composer revise"
            (submit)="revise($event, pending.approvalId)"
          >
            <label class="sr-only" for="change-note">What should change?</label>
            <input
              id="change-note"
              maxlength="1200"
              placeholder="What should change?"
              [value]="revision()"
              (input)="revision.set(changeNote.value)"
              #changeNote
            />
            <button type="submit" [disabled]="busy() || !revision().trim()">
              Send changes
            </button>
          </form>
        }
      </ng-template>
      <ng-content />
    </main>
  `,
})
export class ShopChat implements OnInit {
  readonly format = input.required<Renderer>();
  readonly label = input.required<string>();
  protected readonly resultRenderer =
    contentChild<TemplateRef<ResultContext>>('resultRenderer');
  protected readonly state = signal<ShopThread | null>(null);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly draft = signal('');
  protected readonly revision = signal('');
  protected readonly revising = signal(false);
  protected readonly inspector = signal(false);
  protected readonly outgoing = signal('');
  protected readonly request = signal<unknown>(null);
  protected readonly canRetry = signal(false);
  protected readonly history = inject(ThreadHistory);
  private readonly messagesPanel =
    viewChild<ElementRef<HTMLElement>>('messagesPanel');
  private readonly messageCount = computed(
    () => this.state()?.messages.length ?? 0,
  );
  protected readonly latestChart = computed(() => {
    const item = this.state()?.messages.findLast(
      (message) => message.attachment?.view?.kind === 'breakdown',
    );
    const view = item?.attachment?.view;
    return view?.kind === 'breakdown' ? view.data : null;
  });
  protected readonly approval = computed(() => {
    const result = this.state();
    const view = result?.reply?.view;
    return result?.status === 'interrupted' && view?.kind === 'approval'
      ? view.data
      : null;
  });
  protected readonly blocked = computed(
    () => this.busy() || this.approval() !== null,
  );
  private readonly threadId = signal<string | null>(null);
  private readonly stream = injectStream<{ request: ChatRequest }>({
    assistantId: 'shop',
    apiUrl: skeinUrl,
    fetch: shopFetch,
    threadId: this.threadId,
    optimistic: false,
    onThreadId: (id) => {
      this.threadId.set(id);
      localStorage.setItem(this.storageKey, id);
    },
  });
  protected readonly activeThreadId = this.threadId.asReadonly();
  private generation = 0;
  private previous?: Operation;
  private readonly destroy = inject(DestroyRef);

  constructor() {
    injectChannelEffect(this.stream, ['custom'], {
      onEvent: (event) => {
        const value = progressEvent.safeParse(event.params.data);
        if (this.busy() && value.success)
          this.status.set(value.data.payload.status);
      },
    });
    afterRenderEffect(() => {
      this.messageCount();
      this.outgoing();
      const container = this.messagesPanel()?.nativeElement;
      if (container) container.scrollTop = container.scrollHeight;
    });
    this.destroy.onDestroy(() => {
      this.generation += 1;
    });
  }

  protected currentApproval(reply: Reply) {
    const pending = this.approval();
    return reply.view?.kind === 'approval' &&
      pending?.approvalId === reply.view.data.approvalId
      ? pending
      : null;
  }

  ngOnInit() {
    void this.loadThreads();
    const params = new URL(window.location.href).searchParams;
    // A shared link takes precedence over the last chat opened in this renderer.
    const saved = params.has(threadIdParam)
      ? params.get(threadIdParam)
      : localStorage.getItem(this.storageKey);
    void this.changeThread(parseThreadId(saved), true);
  }

  get storageKey() {
    return 'shop-thread-' + this.format();
  }

  protected openThread(id: string) {
    if (!this.busy()) void this.changeThread(id);
  }

  protected restoreThreadFromUrl() {
    if (this.busy()) {
      // Keep navigation tied to the active operation until it finishes.
      this.writeThreadUrl(this.threadId(), true);
      return;
    }
    const param = new URL(window.location.href).searchParams.get(threadIdParam);
    void this.changeThread(parseThreadId(param), true);
  }

  protected newChat() {
    // The SDK creates the thread when Asha sends her first message.
    if (!this.busy()) this.selectThread(null);
  }

  private async changeThread(id: string | null, replace = false) {
    if (id === this.threadId()) {
      this.writeThreadUrl(id, replace);
      return;
    }
    this.selectThread(id, replace);
    if (id && (await this.restore(id)) === null) {
      this.selectThread(null, true);
      void this.loadThreads();
      this.error.set('That conversation is no longer available.');
    }
  }

  private selectThread(id: string | null, replace = false) {
    this.reset();
    this.threadId.set(id);
    if (id) localStorage.setItem(this.storageKey, id);
    this.writeThreadUrl(id, replace);
  }

  private writeThreadUrl(id: string | null, replace = false) {
    const url = new URL(window.location.href);
    if (url.searchParams.get(threadIdParam) === id) return;
    if (id) url.searchParams.set(threadIdParam, id);
    else url.searchParams.delete(threadIdParam);
    if (replace) window.history.replaceState(window.history.state, '', url);
    else window.history.pushState(window.history.state, '', url);
  }

  protected loadThreads(append = false) {
    return this.history.load(this.stream.client.threads, append);
  }

  protected submit(event: Event) {
    event.preventDefault();
    void this.ask(this.draft());
  }

  protected async ask(text: string) {
    if (!text.trim() || this.blocked()) return;
    this.draft.set('');
    await this.start({
      request: {
        renderer: this.format(),
        requestId: crypto.randomUUID(),
        turn: { kind: 'text', text: text.trim() },
      },
      outgoing: text.trim(),
    });
  }

  readonly requestCategory = (value: unknown) => {
    const parsed = categoryAction.safeParse(value);
    if (!parsed.success || this.blocked()) return;
    void this.start({
      request: {
        renderer: this.format(),
        requestId: crypto.randomUUID(),
        turn: { kind: 'category', detail: parsed.data },
      },
      outgoing: 'Show ' + parsed.data.category + ' expenses.',
    });
  };

  protected decide(kind: 'approve' | 'reject', approvalId: string) {
    if (!this.busy())
      void this.start({ decision: { decision: kind, approvalId } });
  }

  protected revise(event: Event, approvalId: string) {
    event.preventDefault();
    if (this.busy() || !this.revision().trim()) return;
    const choice = decision.parse({
      decision: 'revise',
      approvalId,
      note: this.revision().trim(),
    });
    this.revision.set('');
    this.revising.set(false);
    void this.start({ decision: choice });
  }

  protected async retry() {
    if (this.busy()) return;
    const id = this.threadId();
    const previous = this.previous;
    if (id) {
      const result = await this.restore(id);
      if (result === undefined) return;
      if (result === null) {
        if (previous) await this.start(previous);
        return;
      }
      if (!previous || result.status === 'busy') return;
      if (
        'decision' in previous &&
        this.approval()?.approvalId !== previous.decision.approvalId
      )
        return;
      if (
        'request' in previous &&
        result.status !== 'error' &&
        result.request?.requestId === previous.request.requestId
      )
        return;
    }
    if (previous) await this.start(previous);
  }

  private reset() {
    this.generation += 1;
    this.threadId.set(null);
    this.history.clearActive();
    this.previous = undefined;
    localStorage.removeItem(this.storageKey);
    this.state.set(null);
    this.error.set('');
    this.status.set('');
    this.canRetry.set(false);
    this.busy.set(false);
    this.outgoing.set('');
    this.request.set(null);
    this.revising.set(false);
    this.revision.set('');
    this.draft.set('');
  }

  private async load(id: string, token: number) {
    const threads = this.stream.client.threads;
    const [thread, checkpoint] = await Promise.all([
      threads.get(id),
      threads.getState(id),
    ]);
    const result = readThread(checkpoint, this.format(), id, thread.status);
    if (token === this.generation) {
      this.state.set(result);
      const prompt = result.messages.find(({ role }) => role === 'user')?.text;
      const visiblePrompt =
        thread.metadata?.['sidebar_hidden'] === true ? undefined : prompt;
      this.history.setActive(id, thread.updated_at, visiblePrompt);
      if (result.messages.at(-1)?.role === 'user') this.outgoing.set('');
    }
    return result;
  }

  private async restore(id: string): Promise<ShopThread | null | undefined> {
    const token = this.generation;
    this.busy.set(true);
    this.error.set('');
    this.canRetry.set(false);
    try {
      const loaded = await this.settle(await this.load(id, token), token);
      if (token !== this.generation) return;
      this.request.set(loaded.request ?? null);
      this.writeThreadUrl(id, true);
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
      this.canRetry.set(true);
      return undefined;
    } finally {
      if (token === this.generation) {
        this.busy.set(false);
        this.status.set('');
      }
    }
  }

  private async start(operation: Operation) {
    const token = this.generation;
    this.previous = operation;
    this.busy.set(true);
    this.error.set('');
    this.canRetry.set(false);
    this.outgoing.set('request' in operation ? operation.outgoing : '');
    this.status.set('Queueing the request…');
    this.request.set(
      'request' in operation ? operation.request : operation.decision,
    );
    try {
      if ('request' in operation) {
        // Pin every turn, including a card click, to the selected conversation.
        await this.stream.submit(
          { request: operation.request },
          { threadId: this.threadId() },
        );
      } else {
        const interruptId = this.state()?.interruptId;
        if (!interruptId || this.stream.threadId() !== this.threadId())
          throw new Error('Retry to reconnect to the pending approval.');
        await this.stream.respond(operation.decision, { interruptId });
      }
      if (token !== this.generation) return;
      const id = this.threadId();
      if (this.stream.error()) throw this.stream.error();
      if (!id) throw new Error('Could not open a shop chat.');
      this.writeThreadUrl(id);
      const result = await this.settle(
        await this.load(id, token),
        token,
        operation,
      );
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
        this.outgoing.set('');
        this.status.set('');
      }
    }
  }

  private async settle(
    initial: ShopThread,
    token: number,
    operation?: Operation,
  ) {
    let current = initial;
    for (
      let attempt = 0;
      attempt < 100 && token === this.generation;
      attempt += 1
    ) {
      const observed =
        !operation ||
        ('request' in operation
          ? current.request?.requestId === operation.request.requestId
          : current.reply?.view?.kind !== 'approval' ||
            current.reply.view.data.approvalId !==
              operation.decision.approvalId);
      if (current.status === 'error' || (observed && current.status !== 'busy'))
        return current;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (token !== this.generation) return current;
      current = await this.load(initial.id, token);
    }
    if (token !== this.generation) return current;
    throw new Error(
      'This run is taking longer than expected. Retry to reconnect.',
    );
  }
}
