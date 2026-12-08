import { NgTemplateOutlet, JsonPipe } from '@angular/common';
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
  decision,
  session,
  type Renderer,
  type Reply,
  type Session,
} from '../../contracts/src/shop';

const api = 'http://127.0.0.1:2024/api/shop/sessions';
const received = z.object({ run_id: z.uuid() });
const pendingStatuses = ['pending', 'running'];
import { ShopRail } from './shop-rail';

interface ResultContext {
  $implicit: Reply;
  category: (detail: unknown) => void;
}

async function send(path: string, data?: unknown) {
  const result = await fetch(
    api + path,
    data === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        },
  );
  const value = await result.json();
  if (!result.ok)
    throw new Error(
      typeof value?.error === 'string'
        ? value.error
        : 'Could not reach the shop assistant.',
    );
  return value as unknown;
}

@Component({
  selector: 'shop-chat',
  imports: [NgTemplateOutlet, JsonPipe, ShopRail],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <header class="top">
        <div>
          <p class="eyebrow">{{ label() }} · Skein JS</p>
          <h1>Asha’s Shop Companion</h1>
        </div>
        <button class="secondary" type="button" (click)="reset()">
          New chat
        </button>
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
            @for (message of state()?.messages ?? []; track $index) {
              <article class="bubble" [class.user]="message.role === 'user'">
                <strong>{{
                  message.role === 'user' ? 'Asha' : 'Assistant'
                }}</strong>
                <p>{{ message.text }}</p>
                @if (message.attachment; as reply) {
                  <div
                    class="inline-result"
                    [attr.id]="currentApproval(reply) ? 'pending-review' : null"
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
  protected readonly state = signal<Session | null>(null);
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
  private stream?: EventSource;
  private generation = 0;
  private previous?: { endpoint: string; data: unknown; outgoing: string };
  private readonly destroy = inject(DestroyRef);

  constructor() {
    afterRenderEffect(() => {
      this.messageCount();
      this.outgoing();
      const container = this.messagesPanel()?.nativeElement;
      if (container) container.scrollTop = container.scrollHeight;
    });
    this.destroy.onDestroy(() => {
      this.generation += 1;
      this.stream?.close();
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
    const saved = localStorage.getItem(this.storageKey);
    if (saved) void this.restore(saved);
  }

  get storageKey() {
    return 'shop-thread-' + this.format();
  }

  protected submit(event: Event) {
    event.preventDefault();
    void this.ask(this.draft());
  }

  protected async ask(text: string) {
    if (!text.trim() || this.blocked()) return;
    this.draft.set('');
    await this.start(
      '/turns',
      { renderer: this.format(), turn: { kind: 'text', text: text.trim() } },
      text.trim(),
    );
  }

  protected readonly requestCategory = (value: unknown) => {
    const parsed = categoryAction.safeParse(value);
    if (!parsed.success || this.blocked()) return;
    void this.start(
      '/turns',
      {
        renderer: this.format(),
        turn: { kind: 'category', detail: parsed.data },
      },
      'Show ' + parsed.data.category + ' expenses.',
    );
  };

  protected decide(kind: 'approve' | 'reject', approvalId: string) {
    if (!this.busy())
      void this.start(
        '/decisions',
        decision.parse({ decision: kind, approvalId }),
      );
  }

  protected revise(event: Event, approvalId: string) {
    event.preventDefault();
    if (this.busy() || !this.revision().trim()) return;
    const input = decision.parse({
      decision: 'revise',
      approvalId,
      note: this.revision().trim(),
    });
    this.revision.set('');
    this.revising.set(false);
    void this.start('/decisions', input);
  }

  protected retry() {
    if (this.previous && !this.busy())
      void this.start(
        this.previous.endpoint,
        this.previous.data,
        this.previous.outgoing,
      );
  }

  protected reset() {
    this.generation += 1;
    this.stream?.close();
    localStorage.removeItem(this.storageKey);
    this.state.set(null);
    this.error.set('');
    this.status.set('');
    this.canRetry.set(false);
    this.busy.set(false);
    this.outgoing.set('');
    this.request.set(null);
    this.revising.set(false);
  }

  private async load(id: string, token: number, runId?: string) {
    const result = session.parse(
      await send(
        '/' +
          id +
          '?renderer=' +
          this.format() +
          (runId ? '&run=' + runId : ''),
      ),
    );
    if (token === this.generation) {
      this.state.set(result);
      if (result.messages.at(-1)?.role === 'user') this.outgoing.set('');
    }
    return result;
  }

  private async restore(id: string) {
    const token = this.generation;
    this.busy.set(true);
    try {
      const loaded = await this.load(id, token);
      if (loaded.runId && pendingStatuses.includes(loaded.runStatus ?? '')) {
        await this.watch(id, loaded.runId, token);
      }
    } catch (error) {
      if (token === this.generation)
        this.error.set(
          error instanceof Error
            ? error.message
            : 'Could not reopen this chat.',
        );
    } finally {
      if (token === this.generation) this.busy.set(false);
    }
  }

  private async start(endpoint: string, data: unknown, outgoing = '') {
    const token = this.generation;
    this.previous = { endpoint, data, outgoing };
    this.busy.set(true);
    this.error.set('');
    this.canRetry.set(false);
    this.outgoing.set(outgoing);
    this.status.set('Queueing the request…');
    this.request.set(data);
    try {
      let id = this.state()?.id ?? localStorage.getItem(this.storageKey);
      if (!id) {
        id = z.object({ id: z.uuid() }).parse(await send('', {})).id;
        if (token !== this.generation) return;
        localStorage.setItem(this.storageKey, id);
      }
      const accepted = received.parse(await send('/' + id + endpoint, data));
      await this.watch(id, accepted.run_id, token);
    } catch (error) {
      if (token === this.generation) {
        this.error.set(
          error instanceof Error ? error.message : 'The request failed.',
        );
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

  private async watch(id: string, runId: string, token: number) {
    if (token !== this.generation) return;
    const stream = new EventSource(api + '/' + id + '/events/' + runId);
    this.stream = stream;
    stream.addEventListener('custom', (event: MessageEvent<string>) => {
      const value = z
        .object({ status: z.string() })
        .safeParse(JSON.parse(event.data));
      if (value.success && token === this.generation)
        this.status.set(value.data.status);
    });
    stream.onerror = () => stream.close();
    try {
      for (
        let attempt = 0;
        attempt < 100 && token === this.generation;
        attempt += 1
      ) {
        const current = await this.load(id, token, runId);
        if (
          current.runId === runId &&
          current.status !== 'busy' &&
          !pendingStatuses.includes(current.runStatus ?? '')
        ) {
          if (
            current.runStatus === 'error' ||
            current.runStatus === 'timeout'
          ) {
            throw new Error(
              'The agent run failed. Check the backend log and retry.',
            );
          }
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (token === this.generation)
        throw new Error(
          'This run is taking longer than expected. Reload the chat to reconnect.',
        );
    } finally {
      stream.close();
    }
  }
}
