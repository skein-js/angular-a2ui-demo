import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  output,
} from '@angular/core';
import { FormField, disabled, form, maxLength } from '@angular/forms/signals';

/** Owns draft editing and validation; the chat shell submits the requested turn. */
@Component({
  selector: 'shop-composer',
  imports: [FormField],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="rounded-2xl border border-line bg-white p-3 shadow-[0_4px_24px_-12px_rgba(112,51,163,0.35)] transition-shadow focus-within:border-accent focus-within:ring-2 focus-within:ring-wash"
      (submit)="submit($event)"
    >
      <label class="sr-only" for="prompt">Message the shop assistant</label>
      <input
        id="prompt"
        class="block w-full border-0 bg-transparent px-2 py-3 text-base outline-none focus-visible:outline-none"
        [formField]="promptForm"
        placeholder="Ask, explore, or make your next shop move…"
      />
      <div class="flex items-center justify-between gap-3 px-2 pt-2">
        <span class="text-xs text-muted">{{
          approvalPending()
            ? 'Review the pending change to continue'
            : 'Your shop, one conversation away'
        }}</span>
        <button
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl p-0 shadow-sm transition-transform enabled:hover:-translate-y-0.5 disabled:shadow-none"
          type="submit"
          aria-label="Send message"
          title="Send message"
          [disabled]="blocked() || promptForm().invalid() || !draft().trim()"
        >
          <svg
            aria-hidden="true"
            class="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
        </button>
      </div>
    </form>
  `,
})
export class ShopComposer {
  readonly draft = model('');
  readonly blocked = input(false);
  readonly approvalPending = input(false);
  readonly sent = output<string>();
  protected readonly promptForm = form(this.draft, (field) => {
    maxLength(field, 1200);
    disabled(field, () => this.blocked());
  });

  protected submit(event: Event): void {
    event.preventDefault();
    const prompt = this.draft().trim();
    if (!prompt || this.blocked() || this.promptForm().invalid()) return;
    this.sent.emit(prompt);
  }
}
