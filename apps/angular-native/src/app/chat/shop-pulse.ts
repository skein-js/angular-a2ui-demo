import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A live glance at the current request; details stay opt-in. */
@Component({
  selector: 'shop-pulse',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (busy()) {
      <details class="group rounded-xl border border-line bg-wash/60 text-sm">
        <summary
          class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:outline-accent rounded-xl"
        >
          <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span
              class="absolute inline-flex h-full w-full rounded-full bg-accent opacity-40 motion-safe:animate-ping"
            ></span>
            <span
              class="relative inline-flex h-2 w-2 rounded-full bg-accent"
            ></span>
          </span>
          <span class="font-bold text-accent shrink-0">Shop Pulse</span>
          <span class="min-w-0 flex-1 truncate text-muted" role="status">{{
            status() || 'Starting your request…'
          }}</span>
          <svg
            class="h-4 w-4 shrink-0 text-accent transition-transform group-open:rotate-180"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <ol
          class="mx-4 mb-3 max-h-32 overflow-auto border-t border-line pt-2 space-y-2 text-muted"
          aria-label="Current request activity"
        >
          @for (event of events(); track $index) {
            <li class="flex gap-3">
              <span class="text-accent" aria-hidden="true">·</span>{{ event }}
            </li>
          }
        </ol>
      </details>
    }
  `,
})
export class ShopPulse {
  readonly busy = input(false);
  readonly status = input('');
  readonly events = input<readonly string[]>([]);
}
