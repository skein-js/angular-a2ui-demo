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
}

@Component({
  selector: 'shop-messages',
  imports: [NgTemplateOutlet, ApprovalReview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'messages', role: 'log', 'aria-label': 'Conversation' },
  template: `
    @for (message of messages(); track message.id ?? $index) {
      <article class="bubble" [class.user]="message.role === 'user'">
        <strong>{{ message.role === 'user' ? 'Asha' : 'Assistant' }}</strong>
        <p>{{ message.text }}</p>
        @if (message.attachment; as reply) {
          <div
            class="inline-result"
            [attr.id]="reply.id === pendingReplyId() ? 'pending-review' : null"
          >
            @if (reply.view?.kind === 'approval') {
              @let pending = reply.id === pendingReplyId();
              <p class="eyebrow review-label">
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
      <p class="empty">Ask about spending, stock, or orders.</p>
    }
    @if (outgoing(); as text) {
      <article class="bubble user">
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
