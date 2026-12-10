import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import type { Decision } from '../../../../../libs/contracts/src/shop';

@Component({
  selector: 'shop-approval-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="decision-actions">
      <button type="button" [disabled]="busy()" (click)="decide('approve')">
        {{ retrying() ? 'Retry save' : 'Approve' }}
      </button>
      @if (!retrying()) {
        <button
          class="secondary"
          type="button"
          [disabled]="busy()"
          (click)="toggleRevision()"
        >
          Request changes
        </button>
        <button
          class="secondary"
          type="button"
          [disabled]="busy()"
          (click)="decide('reject')"
        >
          Reject
        </button>
      }
    </div>
    @if (revising() && !retrying()) {
      <form class="composer revise" (submit)="revise($event)">
        <label class="sr-only" for="change-note">What should change?</label>
        <input
          id="change-note"
          maxlength="1200"
          placeholder="What should change?"
          [value]="note()"
          [disabled]="busy()"
          (input)="note.set(changeNote.value)"
          #changeNote
        />
        <button type="submit" [disabled]="busy() || !note().trim()">
          Send changes
        </button>
      </form>
    }
  `,
})
export class ApprovalReview {
  readonly approvalId = input.required<string>();
  readonly retrying = input(false);
  readonly busy = input(false);
  readonly decided = output<Decision>();
  protected readonly revising = signal(false);
  protected readonly note = signal('');

  protected toggleRevision() {
    this.revising.update((open) => !open);
  }

  protected decide(decision: 'approve' | 'reject') {
    this.decided.emit({ decision, approvalId: this.approvalId() });
  }

  protected revise(event: Event) {
    event.preventDefault();
    const note = this.note().trim();
    if (!note || this.busy()) return;
    this.decided.emit({
      decision: 'revise',
      approvalId: this.approvalId(),
      note,
    });
    this.note.set('');
    this.revising.set(false);
  }
}
