import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import {
  currency,
  percent,
  type Breakdown,
} from '../../../../../libs/contracts/src/shop';

import { ExpenseDonut } from './expense-donut';

const colors = ['#7c3bb5', '#cc356f', '#4c63b6', '#278381'];
type ExpenseCategory = Breakdown['categories'][number]['category'];

@Component({
  selector: 'shop-expense-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExpenseDonut],
  styles: `
    button.chart-button {
      color: var(--accent);
      border-color: var(--line);
      background: white;
    }
    .chart-legend li[aria-current='true'] {
      background: var(--wash);
    }
    .donut-layout {
      display: grid;
      grid-template-columns: minmax(120px, 180px) minmax(0, 1fr);
      gap: 14px;
      align-items: center;
    }
    .donut {
      position: relative;
      aspect-ratio: 1;
    }
    .donut > span {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      text-align: center;
      pointer-events: none;
    }
    .donut small,
    .donut strong {
      display: block;
    }
    .chart-legend {
      list-style: none;
      padding: 0;
      margin: 0;
      font-size: 0.85rem;
    }
    .chart-legend li {
      display: grid;
      grid-template-columns: 10px 1fr auto auto;
      gap: 0.4rem;
      align-items: center;
      border-bottom: 1px solid var(--line);
      padding: 0.35rem 0;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 3px;
    }
    .chart-button {
      justify-self: start;
      padding: 0.25rem 0.4rem;
    }
    @media (max-width: 480px) {
      .donut-layout {
        grid-template-columns: 1fr;
      }
      .donut {
        max-width: 160px;
      }
    }

    @container (max-width: 400px) {
      .donut-layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .donut {
        width: min(150px, 100%);
        justify-self: center;
      }
    }
  `,
  template: `
    <section class="result-card">
      <h3>Where the money went</h3>
      <div class="donut-layout">
        <div class="donut">
          @defer (on immediate) {
            <shop-expense-donut [data]="data()" [colors]="colors" />
          }
          <span>
            <small>Total expenses</small>
            <strong>{{ money(data().total) }}</strong>
          </span>
        </div>
        <ul class="chart-legend">
          @for (
            item of data().categories;
            track item.category;
            let index = $index
          ) {
            <li
              [attr.aria-current]="
                selectedCategory() === item.category ? 'true' : null
              "
            >
              <span class="dot" [style.background]="colors[index]"></span>
              @if (interactive()) {
                <button
                  type="button"
                  class="chart-button"
                  (click)="selectCategory(item.category)"
                >
                  {{ item.category }}
                </button>
              } @else {
                <strong>{{ item.category }}</strong>
              }
              <span>{{ money(item.amount) }}</span><strong>{{
                share(item.share)
              }}</strong>
            </li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class ExpenseChart {
  readonly data = input.required<Breakdown>();
  readonly interactive = input(false);
  readonly categorySelected = output<ExpenseCategory>();
  // A new month starts with no category selected.
  private readonly month = computed(() => this.data().month);
  protected readonly selectedCategory = linkedSignal<
    string,
    ExpenseCategory | null
  >({
    source: this.month,
    computation: () => null,
  });
  protected readonly colors = colors;
  protected readonly money = currency;
  protected readonly share = percent;

  protected selectCategory(category: ExpenseCategory) {
    this.selectedCategory.set(category);
    this.categorySelected.emit(category);
  }
}
