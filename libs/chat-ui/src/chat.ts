import { NgTemplateOutlet, JsonPipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { injectChannelEffect, injectStream } from '@langchain/angular';
import { firstValueFrom } from 'rxjs';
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
  session,
  type Renderer,
  type Reply,
  type Session,
} from '../../contracts/src/shop';

import { ShopRail } from './shop-rail';

const shopApi = 'http://127.0.0.1:2024/api/shop';
const pendingStatuses = ['pending', 'running'];
const progressEvent = z.object({ payload: z.object({ status: z.string() }) });
type ChatRequest = z.infer<typeof chatRequest>;
type Decision = z.infer<typeof decision>;
type Operation =
  { request: ChatRequest; outgoing: string } | { decision: Decision };

interface ResultContext {
  $implicit: Reply;
  category: (detail: unknown) => void;
}

function errorText(error: unknown) {
  if (error instanceof HttpErrorResponse) {
    const response = z.object({ error: z.string() }).safeParse(error.error);
    return response.data?.error ?? 'Could not reach the shop assistant.';
  }
  return error instanceof Error ? error.message : 'The request failed.';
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
        <button
          class="secondary"
          type="button"
          [disabled]="busy()"
          (click)="reset()"
        >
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
  private readonly http = inject(HttpClient);
  private readonly threadId = signal<string | null>(null);
  private readonly stream = injectStream<{ request: ChatRequest }>({
    assistantId: 'shop',
    apiUrl: shopApi + '/sdk',
    threadId: this.threadId,
    optimistic: false,
    onThreadId: (id) => {
      this.threadId.set(id);
      localStorage.setItem(this.storageKey, id);
    },
  });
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
    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      this.threadId.set(saved);
      void this.restore(saved);
    }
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
    await this.start({
      request: {
        renderer: this.format(),
        requestId: crypto.randomUUID(),
        turn: { kind: 'text', text: text.trim() },
      },
      outgoing: text.trim(),
    });
  }

  protected readonly requestCategory = (value: unknown) => {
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

  protected reset() {
    this.generation += 1;
    this.threadId.set(null);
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

  private async load(id: string, token: number, runId?: string) {
    const result = session.parse(
      await firstValueFrom(
        this.http.get(shopApi + '/sessions/' + id, {
          params: { renderer: this.format(), ...(runId ? { run: runId } : {}) },
          timeout: 8000,
        }),
      ),
    );
    if (token === this.generation) {
      this.state.set(result);
      if (result.messages.at(-1)?.role === 'user') this.outgoing.set('');
    }
    return result;
  }

  private async restore(id: string): Promise<Session | null | undefined> {
    const token = this.generation;
    this.busy.set(true);
    this.error.set('');
    this.canRetry.set(false);
    try {
      const loaded = await this.settle(await this.load(id, token), token);
      if (token !== this.generation) return;
      this.request.set(loaded.request ?? null);
      return loaded;
    } catch (error) {
      if (token !== this.generation) return;
      if (error instanceof HttpErrorResponse && error.status === 404) {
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
        await this.stream.submit({ request: operation.request });
      } else {
        const interruptId = this.state()?.interruptId;
        if (!interruptId)
          throw new Error('Retry to reconnect to the pending approval.');
        await this.stream.respond(operation.decision, { interruptId });
      }
      if (token !== this.generation) return;
      const id = this.stream.threadId();
      if (this.stream.error()) throw this.stream.error();
      if (!id) throw new Error('Could not open a shop chat.');
      const result = await this.settle(
        await this.load(id, token),
        token,
        operation,
      );
      if (token !== this.generation) return;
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

  private async settle(initial: Session, token: number, operation?: Operation) {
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
      if (
        current.status === 'error' ||
        (observed &&
          current.status !== 'busy' &&
          !pendingStatuses.includes(current.runStatus ?? ''))
      )
        return current;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (token !== this.generation) return current;
      current = await this.load(initial.id, token, current.runId ?? undefined);
    }
    if (token !== this.generation) return current;
    throw new Error(
      'This run is taking longer than expected. Retry to reconnect.',
    );
  }
}
