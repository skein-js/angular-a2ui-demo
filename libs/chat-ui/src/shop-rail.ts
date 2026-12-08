import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { currency, percent, type Breakdown } from '../../contracts/src/shop';

const shortcuts = [
  ['November expenses', 'Where did the shop’s money go in November?'],
  ['Low stock', 'Which products need replenishing?'],
  ['Compare rice suppliers', 'Compare supplier offers for 2 kg rice.'],
  [
    'Draft rice order',
    'Create a purchase order for 24 bags of 2 kg rice from East Market Wholesale.',
  ],
] as const;

@Component({
  selector: 'shop-rail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rail-card" aria-label="Shop snapshot">
      <h2>Shop snapshot</h2>
      @if (snapshot(); as result) {
        <dl class="metrics">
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
    <section class="rail-card" aria-label="Quick actions">
      <h2>Quick actions</h2>
      @if (waiting()) {
        <p>
          <a href="#pending-review">Review the pending change</a> to continue
          this chat.
        </p>
      }
      <div class="shortcuts">
        @for (shortcut of shortcuts; track shortcut[0]) {
          <button
            class="secondary"
            type="button"
            [disabled]="disabled()"
            (click)="chosen.emit(shortcut[1])"
          >
            {{ shortcut[0] }}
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
  protected readonly shortcuts = shortcuts;
  protected readonly money = currency;
  protected readonly share = percent;
}
