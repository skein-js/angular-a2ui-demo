import { JsonPipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  type TemplateRef,
} from '@angular/core';
import type { ShopThread } from '../../../../../libs/chat-ui/src/shop-stream';
import type { Decision, Reply } from '../../../../../libs/contracts/src/shop';
import { ApprovalReview } from './approval-review';

export interface ResultContext {
  $implicit: Reply;
  category: (detail: unknown) => void;
  busy: boolean;
}

@Component({
  selector: 'shop-messages',
  imports: [JsonPipe, NgTemplateOutlet, ApprovalReview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid min-h-56 max-h-[min(65dvh,630px)] content-start gap-3 overflow-auto p-4 workspace:min-h-0 workspace:max-h-none workspace:flex-1 max-[850px]:min-h-[150px]',
    role: 'log',
    'aria-label': 'Conversation',
  },
  // One scroll owner keeps wheel, touch and keyboard scrolling consistent.
  styles: `
    .response-inspector[open] {
      display: flex;
      flex-direction: column;
      height: min(85dvh, 800px);
      max-height: calc(100dvh - 2rem);
      overflow: hidden;
    }
    .response-inspector form {
      flex: none;
    }
    .inspector-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-gutter: stable;
    }
    .inspector-body pre {
      max-height: none;
      overflow: visible;
    }
  `,
  template: `
    @for (message of messages(); track message.id ?? $index) {
      <article
        class="max-w-[94%] rounded-[11px] bg-bubble px-[0.85rem] py-[0.6rem] wrap-anywhere data-[role=user]:justify-self-end data-[role=user]:bg-wash [&:has(.inline-result)]:w-full [&:has(.inline-result)]:max-w-full [&_strong]:text-[0.75rem] [&_strong]:text-bubble-ink [&_p]:whitespace-pre-wrap"
        [attr.data-role]="message.role"
      >
        <strong>{{ message.role === 'user' ? 'Asha' : 'Assistant' }}</strong>
        @if (message.role === 'assistant') {
          <button
            type="button"
            class="ml-3 border-line bg-white text-accent text-xs"
            (click)="inspection.showModal()"
            aria-haspopup="dialog"
          >
            ⌕ Inspect
          </button>
          <dialog
            #inspection
            class="response-inspector m-auto w-[min(90vw,850px)] rounded-xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/40"
            aria-label="Inspect assistant response"
          >
            <form
              method="dialog"
              class="flex items-center justify-between gap-4"
            >
              <h2>Inspect response</h2>
              <button type="submit" autofocus>Close</button>
            </form>
            <div
              class="inspector-body"
              tabindex="0"
              role="region"
              aria-label="Response details"
            >
              <h3 class="mt-4">Response</h3>
              <p>{{ message.text }}</p>
              @if (message.attachment; as saved) {
                <h3 class="mt-4">Saved data and actions</h3>
                <pre class="text-xs">{{ saved.ui ?? saved.view | json }}</pre>
                <h3 class="mt-4">Renderer payload</h3>
                <pre class="text-xs">{{ saved.wire | json }}</pre>
              } @else {
                <p class="mt-4 text-muted">This response contains text only.</p>
              }
            </div>
          </dialog>
        }

        <p>{{ message.text }}</p>
        @if (message.attachment; as reply) {
          <div
            class="inline-result @container mt-3 overflow-hidden rounded-xl border border-line bg-white"
            [attr.id]="reply.id === pendingReplyId() ? 'pending-review' : null"
          >
            @if (reply.view?.kind === 'approval') {
              @let pending = reply.id === pendingReplyId();
              <p
                class="m-0 text-[0.78rem] font-[750] tracking-[0.04em] text-accent bg-approval px-4 pt-[0.65rem]"
              >
                {{
                  pending
                    ? retryApproval()
                      ? 'Approved · Retry available'
                      : 'Awaiting your review'
                    : 'Proposed change'
                }}
              </p>
            }
            @if (renderer(); as template) {
              <ng-container
                [ngTemplateOutlet]="template"
                [ngTemplateOutletContext]="{
                  $implicit: reply,
                  category: selectCategory,
                  busy: busy(),
                }"
              />
            }
            @if (
              reply.view?.kind === 'approval' && reply.id === pendingReplyId()
            ) {
              <shop-approval-review
                [approvalId]="reply.view.data.approvalId"
                [retrying]="retryApproval()"
                [busy]="busy()"
                (decided)="decided.emit($event)"
              />
            }
          </div>
        }
      </article>
    } @empty {
      <p class="text-[0.88rem] text-muted">
        Ask about spending, stock, or orders.
      </p>
    }
    @if (outgoing(); as text) {
      <article
        class="max-w-[94%] rounded-[11px] bg-bubble px-[0.85rem] py-[0.6rem] wrap-anywhere data-[role=user]:justify-self-end data-[role=user]:bg-wash [&:has(.inline-result)]:w-full [&:has(.inline-result)]:max-w-full [&_strong]:text-[0.75rem] [&_strong]:text-bubble-ink [&_p]:whitespace-pre-wrap"
        data-role="user"
      >
        <strong>Asha</strong>
        <p>{{ text }}</p>
      </article>
    }
    @if (preview(); as partial) {
      <article
        class="rounded-xl border border-line bg-bubble p-4"
        aria-label="Response streaming"
        aria-busy="true"
      >
        <strong class="text-xs text-accent">Assistant · composing</strong>
        <p class="whitespace-pre-wrap">{{ partial.text }}</p>
        @if (partial.ui && renderer(); as template) {
          <ng-container
            [ngTemplateOutlet]="template"
            [ngTemplateOutletContext]="{
              $implicit: partial,
              category: selectCategory,
              busy: true,
            }"
          />
        }
      </article>
    }
  `,
})
export class ShopMessages {
  readonly preview = input<Reply | null>(null);
  readonly messages = input.required<ShopThread['messages']>();
  readonly renderer = input<TemplateRef<ResultContext>>();
  readonly outgoing = input('');
  readonly pendingReplyId = input<string | null>(null);
  readonly retryApproval = input(false);
  readonly busy = input(false);
  readonly category = output<unknown>();
  readonly decided = output<Decision>();
  protected readonly selectCategory = (detail: unknown) =>
    this.category.emit(detail);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // Scroll after Angular commits the new messages to the DOM.
    afterRenderEffect(() => {
      this.messages();
      this.outgoing();
      this.preview();
      const container = this.host.nativeElement;
      container.scrollTop = container.scrollHeight;
    });
  }
}
