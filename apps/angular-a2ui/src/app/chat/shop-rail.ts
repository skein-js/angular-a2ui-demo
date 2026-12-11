import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  currency,
  percent,
  type Breakdown,
} from '../../../../../libs/contracts/src/shop';

import { shopShortcuts } from './shop-shortcuts';

@Component({
  selector: 'shop-rail',
  host: { class: 'grid gap-4' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-[14px] border border-line bg-white p-[0.95rem] [&_p]:mt-[0.45rem] [&_p]:text-[0.88rem] [&_p]:text-muted"
      aria-label="Shop snapshot"
    >
      <h2>Shop snapshot</h2>
      @if (snapshot(); as result) {
        <dl
          class="mt-[0.7rem] grid gap-[0.65rem] [&>div]:border-t [&>div]:border-line [&>div]:pt-[0.65rem] [&_dt]:text-[0.8rem] [&_dt]:text-muted [&_dd]:m-0 [&_dd]:text-[1.22rem] [&_dd]:font-[750] [&_small]:text-[0.78rem] [&_small]:text-accent"
        >
          <div>
            <dt>
              {{ result.month === '2026-11' ? 'November' : 'October' }} expenses
            </dt>
            <dd>{{ money(result.total) }}</dd>
          </div>
          @if (result.categories[0]; as largest) {
            <div>
              <dt>Largest category</dt>
              <dd>
                {{ largest.category }} <small>{{ share(largest.share) }}</small>
              </dd>
            </div>
          }
        </dl>
      } @else {
        <p>Ask about spending to see the figures here.</p>
      }
    </section>
    <section
      class="rounded-[14px] border border-line bg-white p-[0.95rem] [&_p]:mt-[0.45rem] [&_p]:text-[0.88rem] [&_p]:text-muted"
      aria-label="Quick actions"
    >
      <h2>Quick actions</h2>
      @if (waiting()) {
        <p>
          <a href="#pending-review">Review the pending change</a> to continue
          this chat.
        </p>
      }
      <div class="mt-[0.65rem] grid gap-[0.45rem] [&_button]:text-left">
        @for (shortcut of shortcuts; track shortcut.label) {
          <button
            class="flex items-center gap-2.5 border-line bg-white text-accent"
            type="button"
            [disabled]="disabled()"
            (click)="chosen.emit(shortcut.prompt)"
          >
            <span aria-hidden="true">{{ shortcut.icon }}</span>
            {{ shortcut.label }}
          </button>
        }
      </div>
    </section>
  `,
})
export class ShopRail {
  readonly snapshot = input<Breakdown | null>(null);
  readonly waiting = input(false);
  readonly disabled = input(false);
  readonly chosen = output<string>();
  protected readonly shortcuts = shopShortcuts;
  protected readonly money = currency;
  protected readonly share = percent;
}
