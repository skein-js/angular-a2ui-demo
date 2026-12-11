import { uiActionRequest } from '../../../../../libs/contracts/src/composition';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  inject,
  input,
  signal,
  type OnInit,
} from '@angular/core';
import {
  categoryAction,
  type Decision,
  type Renderer,
} from '../../../../../libs/contracts/src/shop';
import { ShopComposer } from './shop-composer';
import { ShopMessages, type ResultContext } from './shop-messages';
import { ShopPulse } from './shop-pulse';
import { ShopRail } from './shop-rail';
import { ShopThreads } from './shop-threads';
import { ThreadHistory } from './thread-history';
import { ThreadLocation } from './thread-location';
import { ChatConnection } from './chat-connection';
import { ChatSession } from './chat-session';

// The shell owns user input and layout. ChatSession owns the asynchronous conversation lifecycle.
@Component({
  selector: 'shop-chat',
  imports: [ShopComposer, ShopPulse, ShopMessages, ShopRail, ShopThreads],
  providers: [ThreadHistory, ThreadLocation, ChatConnection, ChatSession],
  host: { '(window:popstate)': 'restoreThreadFromUrl()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="grid min-h-dvh grid-cols-[clamp(220px,20vw,300px)_minmax(0,1fr)] workspace:h-dvh max-[640px]:grid-cols-1 max-[640px]:content-start"
    >
      @defer (on immediate) {
        <shop-threads
          [threads]="chat.history.entries()"
          [managementError]="chat.history.managementError()"
          (renamed)="chat.renameThread($event)"
          (deleted)="chat.deleteThread($event)"
          [activeId]="chat.activeThreadId()"
          [busy]="chat.busy() || chat.history.mutating()"
          [loading]="chat.history.loading()"
          [unavailable]="chat.history.unavailable()"
          [hasMore]="chat.history.hasMore()"
          (newChat)="newChat()"
          (selected)="openThread($event)"
          (retry)="chat.loadThreads()"
          (loadMore)="chat.loadThreads(true)"
        />
      } @placeholder {
        <aside
          class="border-e border-line bg-sidebar p-4 text-sm text-muted"
          aria-label="Chat threads"
        >
          Loading conversations…
        </aside>
      }
      <div
        class="flex min-w-0 flex-col p-[clamp(0.85rem,1.85vw,1.9rem)] workspace:min-h-0"
      >
        <header class="mb-[22px]">
          <p
            class="m-0 text-[0.78rem] font-[750] tracking-[0.04em] text-accent"
          >
            {{ label() }} · Skein JS
          </p>
          <h1>Asha’s Shop Companion</h1>
        </header>
        <div
          class="grid grid-cols-[minmax(0,1fr)_clamp(202px,22vw,320px)] items-start gap-[clamp(12px,1.3vw,20px)] workspace:min-h-0 workspace:flex-1 workspace:items-stretch max-[850px]:grid-cols-1"
        >
          <section
            class="min-w-0 overflow-hidden rounded-[17px] border border-line bg-white workspace:flex workspace:min-h-0 workspace:flex-col"
            aria-label="Shop chat"
          >
            <div
              class="flex min-h-[52px] items-center justify-between gap-3 border-b border-line px-4 py-[0.7rem] [&>span]:text-[0.88rem] [&>span]:text-muted"
            >
              <h2>Shop chat</h2>
              <span>Synthetic Nairobi shop data</span>
            </div>
            <shop-messages
              [preview]="chat.preview()"
              [messages]="chat.state()?.messages ?? []"
              [renderer]="resultRenderer()"
              [outgoing]="chat.outgoing()"
              [busy]="chat.busy()"
              [pendingReplyId]="chat.approval()?.id ?? null"
              [retryApproval]="chat.state()?.retryApproval ?? false"
              (category)="requestCategory($event)"
              (decided)="decide($event)"
            />
            <div class="shrink-0 px-4 pb-4 pt-2 space-y-2">
              <shop-pulse
                [busy]="chat.busy()"
                [status]="chat.status()"
                [events]="chat.activity()"
              />
              @defer (on immediate) {
                <shop-composer
                  [(draft)]="draft"
                  [blocked]="chat.blocked()"
                  [approvalPending]="chat.approval() !== null"
                  (sent)="ask($event)"
                />
              } @placeholder {
                <div class="h-32" aria-label="Loading message composer"></div>
              }

              <p
                class="px-2 text-right text-[0.68rem] tracking-wide text-muted"
              >
                Powered by <span class="font-semibold">skein-js</span>
              </p>
            </div>
            @if (chat.error(); as problem) {
              <p class="px-4 pb-4 text-error" role="alert">{{ problem }}</p>
              @if (chat.rendererLink(); as url) {
                <a [href]="url" class="mx-4 mb-4 text-accent underline"
                  >Open original example</a
                >
              }
              @if (chat.canRetry()) {
                <button
                  class="border-line bg-white text-accent mx-4 mb-4"
                  type="button"
                  (click)="chat.retry()"
                >
                  Retry
                </button>
              }
            }
          </section>
          <aside
            class="grid min-w-0 content-start gap-3 workspace:overflow-auto"
            aria-label="Shop overview"
          >
            <shop-rail
              [snapshot]="chat.latestChart()"
              [disabled]="chat.blocked()"
              [waiting]="chat.approval() !== null"
              (chosen)="ask($event)"
            />
          </aside>
        </div>
      </div>
      <ng-content />
    </main>
  `,
})
export class ShopChat implements OnInit {
  readonly format = input.required<Renderer>();
  readonly label = input.required<string>();
  protected readonly chat = inject(ChatSession);
  protected readonly draft = signal('');
  // Each app supplies its own result template while the chat journey stays the same.
  protected readonly resultRenderer =
    contentChild<TemplateRef<ResultContext>>('resultRenderer');

  ngOnInit(): void {
    this.chat.initialize(this.format());
  }

  protected openThread(id: string): void {
    if (this.chat.openThread(id)) this.draft.set('');
  }

  protected newChat(): void {
    if (this.chat.busy()) return;
    this.draft.set('');
    this.chat.newChat();
  }

  protected restoreThreadFromUrl(): void {
    if (this.chat.restoreFromUrl()) this.draft.set('');
  }

  protected async ask(text: string): Promise<void> {
    const prompt = text.trim();
    if (!prompt || this.chat.blocked()) return;
    this.draft.set('');
    await this.chat.runOperation({
      request: {
        renderer: this.format(),
        requestId: crypto.randomUUID(),
        turn: { kind: 'text', text: prompt },
      },
      outgoing: prompt,
    });
  }

  readonly requestCategory = (value: unknown): void => {
    const action = uiActionRequest.safeParse(value);
    if (action.success) {
      if (this.chat.blocked()) return;
      const label =
        this.chat
          .state()
          ?.reply?.ui?.actions.find(
            (entry) => entry.id === action.data.actionId,
          )?.label ?? 'Submit form';
      void this.chat.runOperation({
        request: {
          renderer: this.format(),
          requestId: crypto.randomUUID(),
          turn: { kind: 'ui-action', detail: action.data },
        },
        outgoing: label,
      });
      return;
    }
    const parsed = categoryAction.safeParse(value);
    if (!parsed.success || this.chat.blocked()) return;
    void this.chat.runOperation({
      request: {
        renderer: this.format(),
        requestId: crypto.randomUUID(),
        turn: { kind: 'category', detail: parsed.data },
      },
      outgoing: 'Show ' + parsed.data.category + ' expenses.',
    });
  };

  protected decide(decision: Decision): void {
    if (
      !this.chat.busy() &&
      this.chat.approval()?.approvalId === decision.approvalId
    )
      void this.chat.runOperation({ decision });
  }
}
