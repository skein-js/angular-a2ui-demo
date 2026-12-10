import { uiActionRequest } from '../../../../../libs/contracts/src/composition';
import { JsonPipe } from '@angular/common';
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
import { ShopMessages, type ResultContext } from './shop-messages';
import { ShopRail } from './shop-rail';
import { ShopThreads } from './shop-threads';
import { ThreadHistory } from './thread-history';
import { ThreadLocation } from './thread-location';
import { ChatConnection } from './chat-connection';
import { ChatSession } from './chat-session';

// The shell owns user input and layout. ChatSession owns the asynchronous conversation lifecycle.
@Component({
  selector: 'shop-chat',
  imports: [JsonPipe, ShopMessages, ShopRail, ShopThreads],
  providers: [ThreadHistory, ThreadLocation, ChatConnection, ChatSession],
  host: { '(window:popstate)': 'restoreThreadFromUrl()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="grid min-h-dvh grid-cols-[clamp(168px,16vw,240px)_minmax(0,1fr)] workspace:h-dvh max-[640px]:grid-cols-1 max-[640px]:content-start"
    >
      <shop-threads
        [threads]="chat.history.entries()"
        [activeId]="chat.activeThreadId()"
        [busy]="chat.busy()"
        [loading]="chat.history.loading()"
        [unavailable]="chat.history.unavailable()"
        [hasMore]="chat.history.hasMore()"
        (newChat)="newChat()"
        (selected)="openThread($event)"
        (retry)="chat.loadThreads()"
        (loadMore)="chat.loadThreads(true)"
      />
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
              [messages]="chat.state()?.messages ?? []"
              [renderer]="resultRenderer()"
              [outgoing]="chat.outgoing()"
              [busy]="chat.busy()"
              [pendingReplyId]="chat.approval()?.id ?? null"
              [retryApproval]="chat.state()?.retryApproval ?? false"
              (category)="requestCategory($event)"
              (decided)="decide($event)"
            />
            <form
              class="flex flex-wrap gap-[0.55rem] px-4 pb-4 pt-4"
              (submit)="submit($event)"
            >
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
                [disabled]="chat.blocked()"
              />
              <button
                type="submit"
                [disabled]="chat.blocked() || !draft().trim()"
              >
                Send
              </button>
            </form>
            <p
              class="px-4 text-[0.88rem] text-muted not-empty:pb-4"
              role="status"
            >
              {{ chat.status() }}
            </p>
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
            <div
              class="rounded-[14px] border border-line bg-white p-[0.95rem] [&_p]:mt-[0.45rem] [&_p]:text-[0.88rem] [&_p]:text-muted tools"
            >
              <button
                class="border-line bg-white text-accent"
                type="button"
                [attr.aria-expanded]="inspector()"
                (click)="inspector.update((open) => !open)"
              >
                {{ inspector() ? 'Hide messages' : 'Inspect messages' }}
              </button>
              @if (inspector()) {
                <section
                  class="mt-[0.8rem] -mx-[0.3rem] -mb-[0.3rem] border-t border-line bg-white px-[0.3rem] pt-[0.65rem] [&_h3]:mb-[0.35rem] [&_h3]:text-[0.85rem]"
                  aria-label="Message inspector"
                >
                  <h3>Latest request</h3>
                  <pre tabindex="0">{{ chat.request() | json }}</pre>
                  <h3>Tool calls</h3>
                  <pre tabindex="0">{{ chat.state()?.trace | json }}</pre>
                  <h3>Renderer reply</h3>
                  <pre tabindex="0">{{
                    chat.state()?.reply?.wire ?? chat.state()?.reply?.text
                      | json
                  }}</pre>
                </section>
              }
            </div>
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
  protected readonly inspector = signal(false);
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

  protected submit(event: Event): void {
    event.preventDefault();
    void this.ask(this.draft());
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
