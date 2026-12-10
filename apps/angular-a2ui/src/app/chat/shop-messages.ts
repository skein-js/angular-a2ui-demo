import { NgTemplateOutlet } from '@angular/common';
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
  imports: [NgTemplateOutlet, ApprovalReview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid min-h-56 max-h-[min(65dvh,630px)] content-start gap-3 overflow-auto p-4 workspace:min-h-0 workspace:max-h-none workspace:flex-1 max-[850px]:min-h-[150px]',
    role: 'log',
    'aria-label': 'Conversation',
  },
  template: `
    @for (message of messages(); track message.id ?? $index) {
      <article
        class="max-w-[94%] rounded-[11px] bg-bubble px-[0.85rem] py-[0.6rem] wrap-anywhere data-[role=user]:justify-self-end data-[role=user]:bg-wash [&:has(.inline-result)]:w-full [&:has(.inline-result)]:max-w-full [&_strong]:text-[0.75rem] [&_strong]:text-bubble-ink [&_p]:whitespace-pre-wrap"
        [attr.data-role]="message.role"
      >
        <strong>{{ message.role === 'user' ? 'Asha' : 'Assistant' }}</strong>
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
  `,
})
export class ShopMessages {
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
      const container = this.host.nativeElement;
      container.scrollTop = container.scrollHeight;
    });
  }
}
